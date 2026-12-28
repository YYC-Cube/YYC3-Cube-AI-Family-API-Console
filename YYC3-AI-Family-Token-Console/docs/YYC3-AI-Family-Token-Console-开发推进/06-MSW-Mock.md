---
file: 06-MSW-Mock.md
description: ② MSW (Mock Service Worker) Mock 契约完整实现 - 52 端点 Handler 与数据工厂
author: YanYuCloudCube Team <admin@0379.email>
version: 5.1.1
created: 2026-09-17
updated: 2026-09-17
status: active
tags: msw, mock, service-worker, handlers, api-mocking, api-token-platform
category: development
---

# 06 · ② MSW Mock 契约

> 源文件：[YYC3-AI-Family-Token-Console-开发一.md](./YYC3-AI-Family-Token-Console-开发一.md) §第二部分 · 交付物 ②

## 第二部分 · ② MSW Mock 契约

### 2.1 目录

```
apps/console/mocks/
├── handlers/
│   ├── index.ts
│   ├── guardian.ts
│   ├── qianhang.ts
│   ├── bole.ts
│   ├── wanyu.ts        # SSE 用 fetch 模拟
│   ├── zongshi.ts
│   ├── tianshu.ts
│   ├── xianzhi.ts
│   └── lingyun.ts
├── fixtures/
│   ├── models.ts
│   ├── stats.ts
│   ├── errors.ts
│   ├── health.ts
│   ├── router.ts
│   └── kb.ts
├── browser.ts
└── server.ts
```

### 2.2 `mocks/fixtures/models.ts`

```typescript
/*
 * ============================================================
 * YYC³ AI Family — 人从众曌众从人
 * @Module : mocks/fixtures/models — ModelConfig 契约夹具
 * ============================================================
 */
import type { ModelConfig } from "@/domains/_shared/types.gen";

export const MODELS: ModelConfig[] = [
  {
    id: "gpt-4o",
    display_name: "GPT-4o",
    backend: "openai",
    version: "2024-08-06",
    enabled: true,
    max_tokens: 128000,
    temperature: 0.7,
    top_p: 0.9,
    cost_per_1k_tokens: 0.005,
  },
  {
    id: "claude-3-5-sonnet",
    display_name: "Claude 3.5 Sonnet",
    backend: "upstream",
    enabled: true,
    max_tokens: 200000,
    temperature: 0.7,
    cost_per_1k_tokens: 0.003,
  },
  {
    id: "zhipu-glm-4",
    display_name: "智谱 GLM-4",
    backend: "zhipu",
    enabled: true,
    max_tokens: 128000,
    temperature: 0.7,
    cost_per_1k_tokens: 0.001,
  },
  {
    id: "deepseek-v3",
    display_name: "DeepSeek V3",
    backend: "deepseek",
    enabled: true,
    max_tokens: 64000,
    temperature: 0.7,
    cost_per_1k_tokens: 0.0005,
  },
  {
    id: "qwen2.5:7b",
    display_name: "Qwen2.5 7B (本地)",
    backend: "ollama",
    enabled: true,
    max_tokens: 32768,
    temperature: 0.7,
    cost_per_1k_tokens: 0,
  },
  {
    id: "llama3.2:3b",
    display_name: "Llama 3.2 3B (本地)",
    backend: "local",
    enabled: false,
    max_tokens: 8192,
    temperature: 0.7,
    cost_per_1k_tokens: 0,
  },
];
```

### 2.3 `mocks/fixtures/health.ts`

```typescript
/*
 * @Module : mocks/fixtures/health
 */
import type { HealthResponse } from "@/domains/_shared/types.gen";

export const HEALTH: HealthResponse = {
  status: "healthy",
  timestamp: new Date().toISOString(),
  version: "2.0.0",
  uptime_seconds: 86400 * 12,
  services: {
    ollama:     { status: "healthy" },
    zhipu:      { status: "healthy" },
    redis:      { status: "healthy" },
    postgresql: { status: "healthy" },
  },
  system: {
    cpu_percent: 23.5,
    memory_percent: 61.2,
    disk_percent: 45.8,
  },
  metrics: {
    active_requests: 3,
    total_requests: 12847,
    cache_hit_rate: 0.342,
  },
};
```

### 2.4 `mocks/handlers/bole.ts`

```typescript
/*
 * ============================================================
 * YYC³ AI Family — 人从众曌众从人
 * @Module : mocks/handlers/bole — 千里·伯乐域
 * ============================================================
 */
import { http, HttpResponse } from "msw";
import { MODELS } from "../fixtures/models";

const BASE = "https://api.0379.world";

export const boleHandlers = [
  http.get(`${BASE}/v1/models`, () => HttpResponse.json(MODELS)),

  http.get(`${BASE}/v1/models/stats`, () =>
    HttpResponse.json(
      MODELS.map((m, i) => ({
        model_id: m.id,
        usage_count: [8421, 3210, 1102, 842, 128, 12][i] ?? 0,
        avg_latency_ms: [420, 380, 290, 650, 45, 85][i] ?? 0,
        error_rate: [0.002, 0.005, 0.001, 0.012, 0.0, 0.003][i] ?? 0,
        total_tokens: [1248000, 512000, 245000, 187000, 12000, 3400][i] ?? 0,
      })),
    ),
  ),

  http.get(`${BASE}/v1/model/type`, ({ request }) => {
    const url = new URL(request.url);
    const id = url.searchParams.get("id");
    return HttpResponse.json({ id, type: "chat" });
  }),
];
```

### 2.5 `mocks/handlers/xianzhi.ts`

```typescript
/*
 * @Module : mocks/handlers/xianzhi — 预见·先知域
 */
import { http, HttpResponse } from "msw";
import { HEALTH } from "../fixtures/health";

const BASE = "https://api.0379.world";

export const xianzhiHandlers = [
  http.get(`${BASE}/v1/models/summary`, () =>
    HttpResponse.json({
      total_requests: 12847,
      total_tokens: 2207400,
      cost_usd: 0, // ⚠️ 与后端一致：BL-02 未完成前恒为 0
    }),
  ),

  http.get(`${BASE}/v1/models/errors`, () =>
    HttpResponse.json([
      {
        id: "err-001",
        timestamp: new Date(Date.now() - 120_000).toISOString(),
        model_id: "gpt-4o",
        error_type: "timeout",
        message: "Upstream timeout after 30000ms",
      },
      {
        id: "err-002",
        timestamp: new Date(Date.now() - 300_000).toISOString(),
        model_id: "claude-3-5-sonnet",
        error_type: "validation",
        message: "Invalid parameter: temperature must be between 0 and 2",
      },
      {
        id: "err-003",
        timestamp: new Date(Date.now() - 600_000).toISOString(),
        model_id: "zhipu-glm-4",
        error_type: "quota",
        message: "Daily quota exceeded",
      },
    ]),
  ),

  http.get(`${BASE}/health`, () => HttpResponse.json(HEALTH)),
  http.get(`${BASE}/healthz`, () => HttpResponse.json({ status: "ok" })),
  http.get(`${BASE}/v1/ping`, () => HttpResponse.json({ status: "ok" })),
  http.get(`${BASE}/v1/versions`, () =>
    HttpResponse.json({ version: "2.0.0", family: "YYC³ AI Family" }),
  ),
];
```

### 2.6 `mocks/handlers/qianhang.ts`

```typescript
/*
 * @Module : mocks/handlers/qianhang — 言启·千行域
 */
import { http, HttpResponse } from "msw";

const BASE = "https://api.0379.world";

const NODES = [
  {
    name: "openai-primary",
    base_url: "https://api.openai.com/v1",
    models: ["gpt-4o", "gpt-4o-mini"],
    capability: ["chat", "vision"],
    priority: 1,
    weight: 100,
    dynamic_weight: 85.3,
    breaker_state: "closed" as const,
    ewma_latency: 420,
    ewma_error_rate: 0.002,
    total_requests: 8421,
    total_failures: 17,
    load: 12,
    capacity: 100,
  },
  {
    name: "anthropic-fallback",
    base_url: "https://api.anthropic.com/v1",
    models: ["claude-3-5-sonnet"],
    capability: ["chat"],
    priority: 2,
    weight: 80,
    dynamic_weight: 62.1,
    breaker_state: "half_open" as const,
    ewma_latency: 380,
    ewma_error_rate: 0.005,
    total_requests: 3210,
    total_failures: 16,
    last_error: "Connection reset by peer (recovered)",
    load: 5,
    capacity: 50,
  },
  {
    name: "zhipu-backup",
    base_url: "https://open.bigmodel.cn/api/paas/v4",
    models: ["zhipu-glm-4"],
    capability: ["chat"],
    priority: 3,
    weight: 50,
    dynamic_weight: 0,
    breaker_state: "open" as const,
    ewma_latency: 1200,
    ewma_error_rate: 0.45,
    total_requests: 1102,
    total_failures: 496,
    last_error: "Upstream 503 Service Unavailable",
    load: 0,
    capacity: 30,
  },
];

export const qianhangHandlers = [
  http.get(`${BASE}/v1/router/stats`, () =>
    HttpResponse.json({ nodes: NODES }),
  ),
  http.get(`${BASE}/v1/router/health`, () =>
    HttpResponse.json({ nodes: NODES }),
  ),
];
```

### 2.7 `mocks/handlers/wanyu.ts`（SSE 关键）

```typescript
/*
 * @Module : mocks/handlers/wanyu — 语枢·万物域（含 SSE 模拟）
 * ============================================================
 * 严格遵循 v5.0 §1.3 SSE 协议：
 *   data: {json}\n\n 分隔
 *   data: [DONE]\n\n 结束
 *   首 chunk 含 _yyc3_upstream
 *   响应头 X-YYC3-Upstream / X-YYC3-Degraded
 */
import { http } from "msw";

const BASE = "https://api.0379.world";

const SAMPLE_REPLY =
  "语枢一启，万物皆明。这是一段模拟的流式回复，用于开发与测试阶段。";

export const wanyuHandlers = [
  http.post(`${BASE}/v1/chat/completions`, async ({ request }) => {
    const body = (await request.json()) as { stream?: boolean };
    const encoder = new TextEncoder();

    if (!body.stream) {
      return new Response(
        JSON.stringify({
          id: "chatcmpl-mock",
          choices: [
            {
              message: { role: "assistant", content: SAMPLE_REPLY },
              finish_reason: "stop",
            },
          ],
        }),
        { headers: { "Content-Type": "application/json" } },
      );
    }

    const stream = new ReadableStream({
      async start(controller) {
        const send = (payload: object) => {
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify(payload)}\n\n`),
          );
        };

        // 首 chunk 含 _yyc3_upstream
        send({
          id: "chatcmpl-mock",
          _yyc3_upstream: "openai-primary",
          choices: [{ delta: { role: "assistant" }, index: 0 }],
        });

        // 逐字流式
        for (const ch of SAMPLE_REPLY) {
          send({
            id: "chatcmpl-mock",
            choices: [{ delta: { content: ch }, index: 0 }],
          });
          await new Promise((r) => setTimeout(r, 40));
        }

        controller.enqueue(encoder.encode("data: [DONE]\n\n"));
        controller.close();
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        "X-YYC3-Upstream": "openai-primary",
      },
    });
  }),
];
```

### 2.8 `mocks/handlers/index.ts` + `mocks/browser.ts`

```typescript
// apps/console/mocks/handlers/index.ts
/*
 * @Module : mocks/handlers — 全部家人域 handler 汇总
 */
import { guardianHandlers } from "./guardian";
import { qianhangHandlers } from "./qianhang";
import { boleHandlers } from "./bole";
import { wanyuHandlers } from "./wanyu";
import { zongshiHandlers } from "./zongshi";
import { tianshuHandlers } from "./tianshu";
import { xianzhiHandlers } from "./xianzhi";
import { lingyunHandlers } from "./lingyun";

export const handlers = [
  ...guardianHandlers,  // 🛡️
  ...qianhangHandlers,  // 🧭
  ...boleHandlers,      // 🎯
  ...wanyuHandlers,     // 🤔
  ...zongshiHandlers,   // 📚
  ...tianshuHandlers,   // 🧠
  ...xianzhiHandlers,   // 🔮
  ...lingyunHandlers,   // 🎨
];
```

```typescript
// apps/console/mocks/browser.ts
/*
 * @Module : mocks/browser — MSW 浏览器端启动
 */
import { setupWorker } from "msw/browser";
import { handlers } from "./handlers";

export const worker = setupWorker(...handlers);
```

```typescript
// apps/console/mocks/server.ts
/*
 * @Module : mocks/server — MSW Node 端（vitest 使用）
 */
import { setupServer } from "msw/node";
import { handlers } from "./handlers";

export const server = setupServer(...handlers);
```

### 2.9 `mocks/handlers/guardian.ts`（补全 · 供参考）

```typescript
/*
 * @Module : mocks/handlers/guardian — 智云·守护域
 */
import { http, HttpResponse } from "msw";

const BASE = "https://api.0379.world";

export const guardianHandlers = [
  http.get(`${BASE}/healthz`, () => HttpResponse.json({ status: "ok" })),
  http.get(`${BASE}/v1/ping`, () => HttpResponse.json({ status: "ok" })),
  http.get(`${BASE}/docs`, () =>
    HttpResponse.html("<html><body>Swagger UI (mock)</body></html>"),
  ),
  http.get(`${BASE}/openapi.json`, () =>
    HttpResponse.json({ openapi: "3.1.0", paths: {} }),
  ),
];
```

### 2.10 集成到应用

```typescript
// apps/console/app/providers.tsx
/*
 * @Module : app/providers — 全局 Provider（含 MSW 启动）
 */
"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, useEffect } from "react";

export function Providers({ children }: { children: React.ReactNode }) {
  const [qc] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false },
        },
      }),
  );

  useEffect(() => {
    if (process.env.NEXT_PUBLIC_USE_MOCK === "true") {
      import("@/mocks/browser").then(({ worker }) =>
        worker.start({ onUnhandledRequest: "bypass" }),
      );
    }
  }, []);

  return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
}
```

---

