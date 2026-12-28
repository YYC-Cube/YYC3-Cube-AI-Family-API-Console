---
file: 14-Turbopack构建优化.md
description: ⑬ Turbopack 构建优化 + 体积分析完整实现（含 bundle.yml CI 体积门禁）
author: YanYuCloudCube Team <admin@0379.email>
version: 5.1.1
created: 2026-09-17
updated: 2026-09-17
status: active
tags: turbopack, build-optimization, bundle-analysis, performance-budget, api-token-platform
category: development
---

# 14 · ⑬ Turbopack 构建优化 + 体积分析

> 源文件：[YYC3-AI-Family-Token-Console-开发四.md](./YYC3-AI-Family-Token-Console-开发四.md) §第十三部分 · 交付物 ⑬

## 第十三部分 · ⑬ Turbopack 构建优化 + 体积分析

### 13.1 设计目标

```
目标 1: Turbopack 默认启用（Next.js 16.3 磁盘缓存 + 内存淘汰）
目标 2: 首屏 JS ≤ 180KB gzip（桌面）/ ≤ 140KB（移动）
目标 3: 构建时间利用持久化缓存缩短 ≥ 50%
目标 4: 体积分析纳入 CI（PR 阻断超阈值）
目标 5: 家人徽章/水印零体积开销（SVG inline / Canvas）
```

**关键技术背景**（2026 年）：

- Next.js 16.3 Turbopack 默认启用**磁盘缓存 + 内存淘汰**，dev 内存减少最高 90%，CI warm path 构建速度最高 5.5×
- Turbopack 提供实验性 Bundle Analyzer（v16.1+），集成模块图，支持 `pnpm next experimental-analyze`
- 持久化磁盘缓存现已支持 `next build`，默认启用

### 13.2 `next.config.ts`（Turbopack 优化配置）

```typescript
/*
 * ============================================================
 * YYC³ AI Family — 人从众曌众从人
 * @Module : next.config — Turbopack 构建优化
 * @Family-Owner : 🎨 创想·灵韵（缓存与体验域）
 * ============================================================
 */
import type { NextConfig } from "next";
import { familyResponseHeaders } from "./lib/family/headers";

const nextConfig: NextConfig = {
  // ============================================================
  // Turbopack 核心配置（Next.js 16.3+ 默认启用磁盘缓存）
  // ============================================================
  experimental: {
    // 内存淘汰（默认 'auto'，16.3 默认启用）
    turbopackMemoryEviction: "auto",
    // 优化包导入（treeshake 按需）
    optimizePackageImports: [
      "lucide-react",
      "recharts",
      "@tanstack/react-query",
      "date-fns",
      "zod",
    ],
    // React Compiler（实验性 Rust 版）
    reactCompiler: true,
  },

  // ============================================================
  // 响应头（继承 §3.9 安全边界 + 家族标头）
  // ============================================================
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          ...familyResponseHeaders(),
          {
            key: "Content-Security-Policy",
            value: [
              "default-src 'self'",
              "connect-src 'self' https://api.0379.world",
              "script-src 'self' 'unsafe-inline'",
              "style-src 'self' 'unsafe-inline'",
              "img-src 'self' data:",
              "frame-ancestors 'none'",
            ].join("; "),
          },
        ],
      },
    ];
  },

  // ============================================================
  // 编译优化
  // ============================================================
  compiler: {
    removeConsole:
      process.env.NODE_ENV === "production"
        ? { exclude: ["error", "warn"] }
        : false,
  },

  // ============================================================
  // 输出
  // ============================================================
  output: process.env.BUILD_STANDALONE === "true" ? "standalone" : undefined,

  // ============================================================
  // 图片优化
  // ============================================================
  images: {
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 60 * 60 * 24 * 30,
  },
};

export default nextConfig;
```

### 13.3 体积预算配置

```typescript
// apps/console/bundle-budget.ts
/*
 * ============================================================
 * @Module : bundle-budget — 打包体积预算（CI 守门）
 * @Family-Owner : 🎨 创想·灵韵
 * @对应 : v5.1 §3.10 性能预算
 * ============================================================
 */
export interface BundleBudget {
  name: string;
  maxGzip: number;     // KB
  maxRaw: number;      // KB
  pages: string[];     // 适用的页面
}

export const BUNDLE_BUDGETS: BundleBudget[] = [
  {
    name: "首屏（共享）",
    maxGzip: 140,
    maxRaw: 450,
    pages: ["共享 chunk", "_app"],
  },
  {
    name: "Dashboard",
    maxGzip: 180,
    maxRaw: 550,
    pages: ["/dashboard"],
  },
  {
    name: "Playground",
    maxGzip: 200, // SSE 需要额外体积
    maxRaw: 620,
    pages: ["/playground"],
  },
  {
    name: "Model Hub",
    maxGzip: 170,
    maxRaw: 520,
    pages: ["/models"],
  },
  {
    name: "其他页面",
    maxGzip: 160,
    maxRaw: 500,
    pages: ["/routing", "/knowledge", "/mcp", "/cache", "/monitor", "/settings", "/docs", "/roadmap"],
  },
];

export const TOTAL_BUDGET = {
  maxGzip: 200,
  maxRaw: 650,
};
```

### 13.4 体积分析脚本

```typescript
// scripts/bundle/analyze.ts
/*
 * ============================================================
 * YYC³ AI Family — 人从众曌众从人
 * @Module : scripts/bundle/analyze — Turbopack 体积分析
 * @Family-Owner : 🎨 创想·灵韵
 * @用途 : pnpm bundle:analyze（生成 HTML + JSON 报告）
 * ============================================================
 */
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync } from "node:fs";
import { resolve, join } from "node:path";
import { gzipSync } from "node:zlib";
import { BUNDLE_BUDGETS, TOTAL_BUDGET } from "../apps/console/bundle-budget";

const ROOT = resolve(__dirname, "../..");
const NEXT_DIR = resolve(ROOT, "apps/console/.next");
const OUT_DIR = resolve(ROOT, "reports/bundle");

function getGzipSize(file: string): number {
  const content = readFileSync(file);
  return gzipSync(content).length;
}

function findJSFiles(dir: string): string[] {
  const files: string[] = [];
  const walk = (d: string) => {
    for (const entry of readdirSync(d)) {
      const full = join(d, entry);
      const stat = statSync(full);
      if (stat.isDirectory()) walk(full);
      else if (entry.endsWith(".js") && !entry.endsWith(".map")) {
        files.push(full);
      }
    }
  };
  walk(dir);
  return files;
}

function main() {
  console.log("🌹 创想·灵韵 · 打包体积分析");
  console.log("   人从众曌众从人 · 妙笔生花\n");

  // 1. 运行 Turbopack 官方分析器
  console.log("🌹 运行 Turbopack Bundle Analyzer…");
  const analyze = spawnSync(
    "npx",
    ["next", "experimental-analyze", "--output"],
    { cwd: resolve(ROOT, "apps/console"), stdio: "inherit" },
  );

  if (analyze.status !== 0) {
    console.warn("⚠️ Turbopack 分析器运行失败，回退到手动统计");
  }

  // 2. 手动统计各 chunk
  const staticDir = join(NEXT_DIR, "static");
  const files = findJSFiles(staticDir);

  const chunks: { file: string; raw: number; gzip: number }[] = [];
  let totalRaw = 0;
  let totalGzip = 0;

  for (const f of files) {
    const raw = statSync(f).size;
    const gzip = getGzipSize(f);
    chunks.push({
      file: f.replace(NEXT_DIR, ""),
      raw,
      gzip,
    });
    totalRaw += raw;
    totalGzip += gzip;
  }

  chunks.sort((a, b) => b.gzip - a.gzip);

  // 3. 检查预算
  const totalGzipKB = totalGzip / 1024;
  const totalRawKB = totalRaw / 1024;

  const violations: string[] = [];

  if (totalGzipKB > TOTAL_BUDGET.maxGzip) {
    violations.push(
      `总 gzip ${totalGzipKB.toFixed(1)}KB 超过预算 ${TOTAL_BUDGET.maxGzip}KB`,
    );
  }
  if (totalRawKB > TOTAL_BUDGET.maxRaw) {
    violations.push(
      `总 raw ${totalRawKB.toFixed(1)}KB 超过预算 ${TOTAL_BUDGET.maxRaw}KB`,
    );
  }

  // 4. 生成报告
  mkdirSync(OUT_DIR, { recursive: true });

  const report = {
    timestamp: new Date().toISOString(),
    total: { raw: totalRawKB, gzip: totalGzipKB },
    budget: TOTAL_BUDGET,
    chunks: chunks.slice(0, 30),
    violations,
  };

  writeFileSync(
    resolve(OUT_DIR, "bundle-report.json"),
    JSON.stringify(report, null, 2),
  );

  // 5. Markdown 报告
  const lines: string[] = [];
  lines.push("# 🌹 打包体积报告");
  lines.push("");
  lines.push(`> ${new Date().toISOString()} · 创想·灵韵`);
  lines.push("");
  lines.push("## 总览");
  lines.push("");
  lines.push("| 指标 | 实际 | 预算 | 状态 |");
  lines.push("| --- | :-: | :-: | :-: |");
  lines.push(
    `| gzip 总 | **${totalGzipKB.toFixed(1)}KB** | ${TOTAL_BUDGET.maxGzip}KB | ${totalGzipKB <= TOTAL_BUDGET.maxGzip ? "✅" : "❌"} |`,
  );
  lines.push(
    `| raw 总 | **${totalRawKB.toFixed(1)}KB** | ${TOTAL_BUDGET.maxRaw}KB | ${totalRawKB <= TOTAL_BUDGET.maxRaw ? "✅" : "❌"} |`,
  );
  lines.push("");
  lines.push("## Top 20 Chunk");
  lines.push("");
  lines.push("| Chunk | gzip | raw |");
  lines.push("| --- | :-: | :-: |");
  for (const c of chunks.slice(0, 20)) {
    lines.push(
      `| \`${c.file.slice(-50)}\` | ${(c.gzip / 1024).toFixed(1)}KB | ${(c.raw / 1024).toFixed(1)}KB |`,
    );
  }
  lines.push("");
  if (violations.length) {
    lines.push("## ❌ 预算违规");
    lines.push("");
    for (const v of violations) lines.push(`- ${v}`);
  } else {
    lines.push("## ✅ 全部通过预算");
  }
  lines.push("");
  lines.push("---");
  lines.push("");
  lines.push("> 灵韵一至，妙笔生花 🌹");

  writeFileSync(resolve(OUT_DIR, "bundle-report.md"), lines.join("\n"));

  console.log(`\n📊 报告: ${OUT_DIR}/bundle-report.md`);
  console.log(`   gzip 总: ${totalGzipKB.toFixed(1)}KB / ${TOTAL_BUDGET.maxGzip}KB`);

  if (violations.length) {
    console.error(`\n🚫 ${violations.length} 项违规`);
    process.exit(1);
  }

  console.log(`\n✅ 全部通过`);
}

main();
```

### 13.5 NPM 脚本

```json
{
  "scripts": {
    "bundle:analyze": "tsx scripts/bundle/analyze.ts",
    "bundle:next": "next experimental-analyze",
    "build:analyze": "ANALYZE=true next build"
  }
}
```

### 13.6 Turbopack 优化要点速查

| 优化项 | 配置 | 效果 |
| --- | --- | --- |
| **磁盘缓存** | 默认启用（16.1+） | CI warm path 最高 5.5× 提速 |
| **内存淘汰** | `turbopackMemoryEviction: 'auto'` | dev 内存减少最高 90% |
| **包导入优化** | `optimizePackageImports` | 按需 treeshake |
| **React Compiler** | `reactCompiler: true` | 自动 memo 优化 |
| **Console 移除** | `removeConsole` | 生产环境减小体积 |
| **图片格式** | AVIF/WebP | 减 60-75% 图片体积 |

### 13.7 CI 集成

```yaml
# .github/workflows/bundle.yml
name: 🎨 打包体积守门

on:
  pull_request:
    branches: [main]

jobs:
  bundle-check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
        with: { version: 9 }
      - uses: actions/setup-node@v4
        with: { node-version: 22, cache: pnpm }

      - run: pnpm install --frozen-lockfile

      # Turbopack 磁盘缓存（CI 中启用）
      - name: Restore Turbopack cache
        uses: actions/cache@v4
        with:
          path: apps/console/.next/cache
          key: turbopack-${{ runner.os }}-${{ hashFiles('**/pnpm-lock.yaml') }}
          restore-keys: turbopack-${{ runner.os }}-

      - name: Build with Turbopack
        run: pnpm build

      - name: Analyze bundle
        run: pnpm bundle:analyze

      - name: Upload bundle report
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: bundle-report
          path: reports/bundle/

      - name: Comment on PR
        if: failure() && github.event_name == 'pull_request'
        uses: actions/github-script@v7
        with:
          script: |
            const fs = require('fs');
            let body = '## 🎨 打包体积超预算\n\n';
            try {
              body += fs.readFileSync('reports/bundle/bundle-report.md', 'utf-8');
            } catch { body += '请查看 Artifacts。'; }
            body += '\n\n---\n> 灵韵一至，妙笔生花 🌹';
            github.rest.issues.createComment({
              issue_number: context.issue.number,
              owner: context.repo.owner,
              repo: context.repo.repo,
              body
            });
```

---

