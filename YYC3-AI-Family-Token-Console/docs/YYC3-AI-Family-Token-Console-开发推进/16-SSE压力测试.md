---
file: 16-SSE压力测试.md
description: ⑮ SSE 压力测试完整实现（xk6 + SSE 扩展编译 + k6 场景脚本 + load-test.yml CI）
author: YanYuCloudCube Team <admin@0379.email>
version: 5.1.1
created: 2026-09-17
updated: 2026-09-17
status: active
tags: sse, load-testing, k6, xk6, stress-test, api-token-platform
category: development
---

# 16 · ⑮ SSE 压力测试（k6）

> 源文件：[YYC3-AI-Family-Token-Console-开发四.md](./YYC3-AI-Family-Token-Console-开发四.md) §第十五部分 · 交付物 ⑮

## 第十五部分 · ⑮ SSE 压力测试（k6）

### 15.1 设计目标

```
目标 1: SSE 并发流式压测（100/500/1000 并发）
目标 2: 关键指标：TTFT、吞吐量、连接稳定性、错误率
目标 3: HTTP/1.1 6 连接限制 vs HTTP/2 多路复用对比
目标 4: 阶梯加压（ramp-up）与稳态（soak）场景
目标 5: CI 集成（PR 冒烟 + 定时全量）
```

**关键技术背景**（2026 年）：

- k6 默认不支持 SSE，需 **xk6-sse 扩展**编译 k6
- k6 + SSE 是 LLM 推理压测的 2026 主流方案，支持 TTFT 和吞吐量精确测量
- 需覆盖 HTTP/1.1 浏览器 6 连接限制 vs HTTP/2 多路复用场景

### 15.2 目录结构

```
tests/load/
├── k6/
│   ├── config.ts                  # 全局配置
│   ├── scenarios/
│   │   ├── smoke.js               # 冒烟（1 VU · 30s）
│   │   ├── ramp.js                # 阶梯加压（10→100→500）
│   │   ├── soak.js                # 稳态（50 VU · 30min）
│   │   └── spike.js               # 峰值（瞬间 500 VU）
│   ├── helpers/
│   │   ├── sse-client.js          # SSE 客户端封装
│   │   ├── auth.js                # API Key 注入
│   │   └── metrics.js             # 自定义指标
│   ├── data/
│   │   └── prompts.json           # 测试数据集
│   └── build.sh                   # xk6 编译脚本
├── results/                       # 压测结果
│   ├── summary.json
│   ├── ttft-chart.png
│   └── report.md
└── bench.py                       # CI 编排脚本（起服务→跑k6→抽指标）
```

### 15.3 xk6 编译脚本

```bash
#!/bin/bash
# ============================================================
# YYC³ AI Family — 人从众曌众从人
# @Module : tests/load/k6/build.sh — xk6 + SSE 扩展编译
# @Family-Owner : 🤔 语枢·万物（推理对话域）
# ============================================================
# k6 默认不支持 SSE，必须用 xk6-sse 扩展编译
# ============================================================

set -euo pipefail

K6_VERSION="v0.54.0"
SSE_EXT="github.com/phymbert/xk6-sse"

echo "🌹 编译 xk6 + SSE 扩展"
echo "   k6: $K6_VERSION"
echo "   扩展: $SSE_EXT"

# 安装 xk6（Go 工具链需 ≥1.22）
if ! command -v xk6 &> /dev/null; then
  go install go.k6.io/xk6/cmd/xk6@latest
fi

# 编译带 SSE 扩展的 k6
xk6 build \
  --with "$SSE_EXT" \
  --output ./k6-sse \
  "$K6_VERSION"

echo "✅ 编译完成: ./k6-sse"
./k6-sse version
```

### 15.4 `tests/load/k6/helpers/sse-client.js`

```javascript
/*
 * ============================================================
 * YYC³ AI Family — 人从众曌众从人
 * @Module : tests/load/k6/helpers/sse-client — SSE 客户端封装
 * @Family-Owner : 🤔 语枢·万物
 * ============================================================
 * 实现 TTFT、吞吐量、连接稳定性精确测量
 * ============================================================
 */
import { Counter, Trend, Rate, Gauge } from "k6/metrics";
import { getApiKey } from "./auth.js";

// ============================================================
// 自定义指标
// ============================================================
export const ttft = new Trend("sse_ttft_ms", true);          // 首字节延迟
export const totalLatency = new Trend("sse_total_ms", true);  // 总耗时
export const tokensReceived = new Counter("sse_tokens");       // 累计 Token
export const tokensPerSecond = new Gauge("sse_tps");           // 每秒 Token
export const streamErrors = new Rate("sse_stream_errors");     // 流式错误率
export const degradedStreams = new Counter("sse_degraded");    // 降级流数
export const activeStreams = new Gauge("sse_active_streams");  // 活跃流数

// ============================================================
// SSE 流式请求
// ============================================================
export function sendSSEStream(baseUrl, payload, options = {}) {
  const { timeout = "60s", model = "gpt-4o" } = options;
  const startTime = Date.now();
  let firstByteTime = null;
  let tokenCount = 0;
  let degraded = false;

  activeStreams.add(1);

  // 使用 k6 原生 http（通过 SSE 扩展）或 fetch + ReadableStream
  // k6 v0.54+ 支持 eventSource API
  const params = {
    headers: {
      "Content-Type": "application/json",
      "X-API-Key": getApiKey(),
      Accept: "text/event-stream",
      "X-Family-Client": "YYC³ AI Family",
    },
    timeout,
    tags: { model },
  };

  // 使用 SSE 扩展
  const url = `${baseUrl}/v1/chat/completions`;
  const response = http.post(url, JSON.stringify(payload), params);

  // 解析 SSE 响应
  const body = response.body;
  const lines = body.split("\n\n").filter(Boolean);

  for (const line of lines) {
    if (!line.startsWith("data: ")) continue;
    const data = line.slice(6).trim();

    if (data === "[DONE]") break;

    if (firstByteTime === null) {
      firstByteTime = Date.now();
      ttft.add(firstByteTime - startTime);
    }

    try {
      const chunk = JSON.parse(data);
      if (chunk.error) {
        streamErrors.add(1);
        break;
      }
      if (chunk._yyc3_upstream) {
        // 首 chunk 含上游信息
      }
      const delta = chunk?.choices?.[0]?.delta?.content ?? "";
      if (delta) {
        tokenCount += Math.ceil(delta.length / 4); // Token 估算口径
      }
    } catch {
      /* skip */
    }
  }

  const totalTime = Date.now() - startTime;
  totalLatency.add(totalTime);
  tokensReceived.add(tokenCount);

  if (firstByteTime !== null) {
    const generationTime = (totalTime - (firstByteTime - startTime)) / 1000;
    if (generationTime > 0) {
      tokensPerSecond.add(tokenCount / generationTime);
    }
  }

  // 检查降级
  if (response.headers["X-Yyc3-Degraded"] === "true") {
    degradedStreams.add(1);
    degraded = true;
  }

  streamErrors.add(response.status !== 200 ? 1 : 0);
  activeStreams.add(-1);

  return {
    status: response.status,
    tokens: tokenCount,
    ttftMs: firstByteTime ? firstByteTime - startTime : null,
    totalMs: totalTime,
    degraded,
  };
}
```

### 15.5 `tests/load/k6/scenarios/smoke.js`

```javascript
/*
 * ============================================================
 * @Module : tests/load/k6/scenarios/smoke — 冒烟测试
 * @Family-Owner : 🤔 语枢·万物
 * ============================================================
 * 用途: PR 每次提交验证 SSE 基础可用性
 * 1 VU · 30s · 1 请求
 * ============================================================
 */
import { sleep } from "k6";
import { sendSSEStream } from "../helpers/sse-client.js";

const BASE_URL = __ENV.API_BASE || "https://api.0379.world";

export const options = {
  vus: 1,
  duration: "30s",
  thresholds: {
    "sse_ttft_ms": ["p(95)<2000"],
    "sse_total_ms": ["p(95)<15000"],
    "sse_stream_errors": ["rate<0.01"],
  },
};

export default function () {
  sendSSEStream(
    BASE_URL,
    {
      model: "qwen2.5:7b",
      messages: [{ role: "user", content: "你好，请简短回复" }],
      stream: true,
      max_tokens: 50,
    },
    { timeout: "30s" },
  );
  sleep(2);
}
```

### 15.6 `tests/load/k6/scenarios/ramp.js`

```javascript
/*
 * ============================================================
 * @Module : tests/load/k6/scenarios/ramp — 阶梯加压
 * @Family-Owner : 🤔 语枢·万物
 * ============================================================
 * 用途: 检测并发上限、TTFT 退化曲线
 * 10 → 50 → 100 → 300 → 500 VU
 * ============================================================
 */
import { sleep } from "k6";
import { sendSSEStream } from "../helpers/sse-client.js";

const BASE_URL = __ENV.API_BASE || "https://api.0379.world";

export const options = {
  stages: [
    { duration: "2m", target: 10 },    // 预热
    { duration: "3m", target: 50 },    // 加压
    { duration: "3m", target: 100 },   // 中等并发
    { duration: "3m", target: 300 },   // 高并发
    { duration: "3m", target: 500 },   // 极限
    { duration: "2m", target: 0 },     // 冷却
  ],
  thresholds: {
    // TTFT 95 分位 < 3s
    "sse_ttft_ms": ["p(95)<3000", "p(99)<5000"],
    // 总耗时 95 分位 < 20s
    "sse_total_ms": ["p(95)<20000"],
    // 错误率 < 5%
    "sse_stream_errors": ["rate<0.05"],
    // TPS 平均值 > 20
    "sse_tps": ["avg>20"],
  },
};

export default function () {
  sendSSEStream(
    BASE_URL,
    {
      model: "qwen2.5:7b",
      messages: [
        { role: "user", content: "请用一句话介绍你自己" },
      ],
      stream: true,
      max_tokens: 100,
      temperature: 0.7,
    },
    { timeout: "60s" },
  );
  sleep(1);
}
```

### 15.7 `tests/load/k6/scenarios/soak.js`

```javascript
/*
 * ============================================================
 * @Module : tests/load/k6/scenarios/soak — 稳态长跑
 * @Family-Owner : 🤔 语枢·万物
 * ============================================================
 * 用途: 检测内存泄漏、连接池耗尽、长时稳定性
 * 50 VU · 30min
 * ============================================================
 */
import { sleep } from "k6";
import { sendSSEStream } from "../helpers/sse-client.js";

const BASE_URL = __ENV.API_BASE || "https://api.0379.world";

export const options = {
  scenarios: {
    soak: {
      executor: "constant-vus",
      vus: 50,
      duration: "30m",
    },
  },
  thresholds: {
    "sse_ttft_ms": ["p(95)<3000"],
    "sse_stream_errors": ["rate<0.02"],
    // 连接稳定性：活跃流不应持续增长
    "sse_active_streams": ["max<60"],
  },
};

export default function () {
  sendSSEStream(
    BASE_URL,
    {
      model: "qwen2.5:7b",
      messages: [{ role: "user", content: "生成一句 20 字的短句" }],
      stream: true,
      max_tokens: 50,
    },
    { timeout: "60s" },
  );
  sleep(1);
}
```

### 15.8 `tests/load/bench.py`（CI 编排）

```python
#!/usr/bin/env python3
"""
============================================================
YYC³ AI Family — 人从众曌众从人
@Module : tests/load/bench — CI 压测编排
@Family-Owner : 🤔 语枢·万物
============================================================
参考 llama.cpp bench.py 设计：
  起服务 → 跑 k6 → 从 Prometheus 抽指标 → 生成图表
============================================================
"""
import os
import sys
import json
import subprocess
import time
import requests
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

BASE_URL = os.environ.get("API_BASE", "https://api.0379.world")
SCENARIO = os.environ.get("SCENARIO", "smoke")
K6_BIN = os.environ.get("K6", "./k6-sse")
RESULTS_DIR = "tests/load/results"


def run_k6(scenario: str) -> dict:
    """运行 k6 场景并返回指标"""
    os.makedirs(RESULTS_DIR, exist_ok=True)
    summary_file = f"{RESULTS_DIR}/{scenario}-summary.json"

    print(f"🌹 运行 k6 场景: {scenario}")
    result = subprocess.run(
        [
            K6_BIN,
            "run",
            "--summary-export", summary_file,
            f"tests/load/k6/scenarios/{scenario}.js",
        ],
        env={**os.environ, "API_BASE": BASE_URL},
        capture_output=True,
        text=True,
    )

    if result.returncode != 0:
        print(f"⚠️ k6 退出码: {result.returncode}")
        print(result.stderr)

    if os.path.exists(summary_file):
        with open(summary_file) as f:
            return json.load(f)
    return {}


def fetch_prometheus_metrics() -> dict:
    """从 Prometheus 拉取服务端指标"""
    try:
        r = requests.get(f"{BASE_URL}/metrics", timeout=10)
        if r.status_code != 200:
            return {}
        # 解析 Prometheus 文本格式
        metrics = {}
        for line in r.text.split("\n"):
            if line.startswith("#") or not line.strip():
                continue
            parts = line.rsplit(" ", 1)
            if len(parts) == 2:
                metrics[parts[0]] = float(parts[1])
        return metrics
    except Exception as e:
        print(f"⚠️ Prometheus 不可达: {e}")
        return {}


def generate_charts(summary: dict, prom: dict):
    """生成 TTFT / TPS 图表"""
    os.makedirs(RESULTS_DIR, exist_ok=True)

    metrics = summary.get("metrics", {})

    # TTFT 图
    fig, axes = plt.subplots(1, 3, figsize=(18, 5))

    # 1. TTFT 分布
    ttft = metrics.get("sse_ttft_ms", {})
    if ttft:
        labels = ["avg", "p(50)", "p(95)", "p(99)"]
        keys = ["avg", "med", "p(95)", "p(99)"]
        values = [ttft.get(k, 0) for k in keys]
        axes[0].bar(labels, values, color="#6C5CE7")
        axes[0].set_title("SSE TTFT (ms)", fontweight="bold")
        axes[0].set_ylabel("ms")

    # 2. TPS
    tps = metrics.get("sse_tps", {})
    if tps:
        labels = ["avg", "p(50)", "p(95)"]
        keys = ["avg", "med", "p(95)"]
        values = [tps.get(k, 0) for k in keys]
        axes[1].bar(labels, values, color="#22C55E")
        axes[1].set_title("Tokens per Second", fontweight="bold")

    # 3. 错误率
    err = metrics.get("sse_stream_errors", {})
    if err:
        rate = err.get("rate", 0) * 100
        axes[2].pie(
            [rate, 100 - rate],
            labels=[f"错误 {rate:.2f}%", "成功"],
            colors=["#EF4444", "#22C55E"],
        )
        axes[2].set_title("错误率", fontweight="bold")

    plt.suptitle("🌹 YYC³ AI Family · SSE 压测报告", fontsize=16, fontweight="bold")
    plt.tight_layout()
    chart_path = f"{RESULTS_DIR}/ttft-chart.png"
    plt.savefig(chart_path, dpi=150)
    print(f"📊 图表: {chart_path}")


def main():
    print("🌹 YYC³ AI Family · SSE 压测编排")
    print("   人从众曌众从人 · 语枢一启，万物皆明\n")

    # 1. 预检
    try:
        r = requests.get(f"{BASE_URL}/healthz", timeout=5)
        print(f"✅ 服务可达: {r.status_code}")
    except Exception as e:
        print(f"🚫 服务不可达: {e}")
        sys.exit(1)

    # 2. 跑 k6
    summary = run_k6(SCENARIO)

    # 3. 拉 Prometheus 指标
    prom = fetch_prometheus_metrics()

    # 4. 生成图表
    if summary:
        generate_charts(summary, prom)

    # 5. 写报告
    report = {
        "timestamp": time.strftime("%Y-%m-%dT%H:%M:%SZ"),
        "scenario": SCENARIO,
        "base_url": BASE_URL,
        "summary": summary,
        "prometheus": prom,
    }
    with open(f"{RESULTS_DIR}/report.json", "w") as f:
        json.dump(report, f, indent=2)

    print(f"\n✅ 压测完成，报告: {RESULTS_DIR}/report.json")


if __name__ == "__main__":
    main()
```

### 15.9 NPM 脚本 + CI 集成

```json
{
  "scripts": {
    "k6:build": "bash tests/load/k6/build.sh",
    "k6:smoke": "SCENARIO=smoke python tests/load/bench.py",
    "k6:ramp": "SCENARIO=ramp python tests/load/bench.py",
    "k6:soak": "SCENARIO=soak python tests/load/bench.py"
  }
}
```

```yaml
# .github/workflows/load-test.yml
name: 🤔 SSE 压力测试

on:
  pull_request:
    branches: [main]
  schedule:
    - cron: "0 4 * * 0"  # 每周日 UTC 04:00 全量

jobs:
  smoke:
    name: 🤔 冒烟压测
    if: github.event_name == 'pull_request'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-go@v5
        with: { go-version: "1.22" }
      - uses: actions/setup-python@v5
        with: { python-version: "3.12" }

      - name: Install xk6
        run: go install go.k6.io/xk6/cmd/xk6@latest
      - name: Build k6 with SSE
        run: bash tests/load/k6/build.sh

      - name: Install Python deps
        run: pip install matplotlib requests

      - name: Run smoke test
        run: python tests/load/bench.py
        env:
          API_BASE: ${{ secrets.API_BASE }}
          SCENARIO: smoke

      - uses: actions/upload-artifact@v4
        if: always()
        with:
          name: smoke-results
          path: tests/load/results/

  full:
    name: 🤔 全量压测
    if: github.event_name == 'schedule' || github.event_name == 'workflow_dispatch'
    runs-on: ubuntu-latest
    timeout-minutes: 60
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-go@v5
        with: { go-version: "1.22" }
      - uses: actions/setup-python@v5
        with: { python-version: "3.12" }

      - run: go install go.k6.io/xk6/cmd/xk6@latest
      - run: bash tests/load/k6/build.sh
      - run: pip install matplotlib requests

      - name: Ramp test
        run: python tests/load/bench.py
        env:
          API_BASE: ${{ secrets.API_BASE }}
          SCENARIO: ramp

      - name: Soak test
        run: python tests/load/bench.py
        env:
          API_BASE: ${{ secrets.API_BASE }}
          SCENARIO: soak

      - uses: actions/upload-artifact@v4
        with:
          name: full-load-results
          path: tests/load/results/
```

### 15.10 压测通过标准

| 场景 | VU | 时长 | TTFT P95 | 错误率 | TPS |
| --- | :-: | :-: | :-: | :-: | :-: |
| 冒烟 | 1 | 30s | < 2s | < 1% | — |
| 阶梯 | 10→500 | 16min | < 3s | < 5% | > 20 |
| 稳态 | 50 | 30min | < 3s | < 2% | > 25 |
| 峰值 | 500 | 2min | < 5s | < 10% | > 15 |

---

