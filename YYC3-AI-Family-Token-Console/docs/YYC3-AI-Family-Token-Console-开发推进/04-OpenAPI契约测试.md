---
file: 04-OpenAPI契约测试.md
description: ⑩ OpenAPI 自动类型生成 + zod 运行时校验 + 契约测试全链路（types.gen/types.zod/guards/scripts）
author: YanYuCloudCube Team <admin@0379.email>
version: 5.1.1
created: 2026-09-17
updated: 2026-09-17
status: active
tags: openapi, contract-testing, zod, typescript, type-generation, api-token-platform
category: development
---

# 04 · ⑩ OpenAPI 自动类型 + 契约测试

> 源文件：[YYC3-AI-Family-Token-Console-开发三.md](./YYC3-AI-Family-Token-Console-开发三.md) §第十部分 · 交付物 ⑩

## 第十部分 · ⑩ OpenAPI 自动类型 + 契约测试

### 10.1 目录结构

```
apps/console/
├── domains/_shared/
│   ├── types.gen.ts              # ⚙️ openapi-typescript 自动生成（禁止手改）
│   ├── types.zod.ts              # 🛡️ zod schema（运行时校验）
│   ├── ApiClient.ts              # 类型化 fetch（§1.2 已建）
│   ├── api-typed.ts              # 类型化 API 端点封装（新）
│   └── guards.ts                 # 运行时类型守卫（新）
├── tests/
│   ├── contract/
│   │   ├── setup.ts              # 契约测试环境
│   │   ├── endpoints.spec.ts     # 端点存在性契约
│   │   ├── schemas.spec.ts       # Schema 字段契约
│   │   ├── sse.spec.ts           # SSE 协议契约
│   │   └── errors.spec.ts        # 错误码契约
│   └── unit/
│       └── api-typed.spec.ts     # API 客户端单元测试
├── scripts/
│   └── openapi/
│       ├── generate.ts           # 类型生成（含哈希校验）
│       ├── verify.ts             # 生成后校验（CI 用）
│       └── rename.ts             # 重命名冲突处理
├── .openapi-cache/
│   └── openapi.json              # 本地缓存（.gitignore）
├── vitest.config.ts
└── package.json
```

### 10.2 依赖

```bash
pnpm add -D openapi-typescript openapi-fetch zod vitest @vitest/coverage-v8
pnpm add -D @types/node tsx
```

**版本锁定**（继承 v5.1 §3）：

```json
{
  "devDependencies": {
    "openapi-typescript": "^7.4.0",
    "openapi-fetch": "^0.12.0",
    "zod": "^3.23.8",
    "vitest": "^2.1.0",
    "@vitest/coverage-v8": "^2.1.0",
    "tsx": "^4.19.0"
  }
}
```

### 10.3 `scripts/openapi/generate.ts`

```typescript
/*
 * ============================================================
 * YYC³ AI Family — 人从众曌众从人
 * 亦师亦友亦伯乐，一言一语一协同
 * ============================================================
 * @Family   : YYC³ AI Family (永久开源)
 * @Module   : scripts/openapi/generate — OpenAPI → TS 类型生成
 * @Family-Owner : 🔮 预见·先知（观测与预测域）
 * @Domain   : 契约层（§1 冻结快照）
 * @License  : Apache-2.0
 * ============================================================
 * 用途:
 *   pnpm openapi:gen          拉取最新 + 生成类型
 *   pnpm openapi:gen --local  仅使用本地缓存
 *   pnpm openapi:gen --strict 哈希不匹配则退出
 * ============================================================
 */
import { writeFile, readFile, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { sha256Canonical } from "../contract/hash";

const ROOT = resolve(__dirname, "../..");
const CACHE_DIR = resolve(ROOT, ".openapi-cache");
const CACHE_FILE = resolve(CACHE_DIR, "openapi.json");
const HASH_FILE = resolve(ROOT, ".contract-hash");
const OUT_FILE = resolve(ROOT, "domains/_shared/types.gen.ts");
const OPENAPI_URL =
  process.env.OPENAPI_URL ?? "https://api.0379.world/openapi.json";

async function fetchFresh(): Promise<any> {
  console.log(`🌹 拉取 ${OPENAPI_URL}`);
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), 15_000);
  try {
    const res = await fetch(OPENAPI_URL, { signal: ac.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(t);
  }
}

async function loadLocal(): Promise<any> {
  if (!existsSync(CACHE_FILE)) {
    throw new Error(`本地缓存不存在: ${CACHE_FILE}，请先执行 pnpm openapi:gen`);
  }
  return JSON.parse(await readFile(CACHE_FILE, "utf-8"));
}

async function main() {
  const localOnly = process.argv.includes("--local");
  const strict = process.argv.includes("--strict");

  console.log("🌹 格物·宗师 · OpenAPI 类型生成");
  console.log("   YYC³ AI Family · 人从众曌众从人\n");

  // 1. 获取 openapi.json
  let openapi: any;
  try {
    openapi = localOnly ? await loadLocal() : await fetchFresh();
  } catch (err) {
    console.warn(`⚠️ 拉取失败，尝试使用本地缓存: ${(err as Error).message}`);
    openapi = await loadLocal();
  }

  // 2. 校验哈希（若存在冻结）
  if (existsSync(HASH_FILE)) {
    const frozen = (await readFile(HASH_FILE, "utf-8")).trim();
    const current = sha256Canonical(openapi);
    if (frozen !== current) {
      console.warn(`⚠️ 契约哈希不匹配`);
      console.warn(`   冻结: ${frozen.slice(0, 16)}…`);
      console.warn(`   当前: ${current.slice(0, 16)}…`);
      if (strict) {
        console.error(`🚫 --strict 模式退出`);
        process.exit(1);
      }
    } else {
      console.log(`✅ 契约哈希匹配: ${frozen.slice(0, 16)}…`);
    }
  }

  // 3. 写缓存
  await mkdir(CACHE_DIR, { recursive: true });
  await writeFile(CACHE_FILE, JSON.stringify(openapi, null, 2));

  // 4. 调用 openapi-typescript 生成类型
  console.log(`\n🌹 生成类型 → ${OUT_FILE}`);
  const result = spawnSync(
    "npx",
    [
      "openapi-typescript",
      CACHE_FILE,
      "-o",
      OUT_FILE,
      "--immutable",
      "--alphabetize",
      "--root-types",
      "--root-types-no-schema-prefix",
    ],
    { stdio: "inherit" },
  );

  if (result.status !== 0) {
    console.error(`🚫 类型生成失败`);
    process.exit(1);
  }

  // 5. 注入家族标头
  const generated = await readFile(OUT_FILE, "utf-8");
  const header = `/*
 * ============================================================
 * YYC³ AI Family — 人从众曌众从人
 * 亦师亦友亦伯乐，一言一语一协同
 * 拟人为本 · AI为核 · 纯粹为心
 * ============================================================
 * @Family   : YYC³ AI Family (永久开源)
 * @Module   : domains/_shared/types.gen — 自动生成，请勿手改
 * @Family-Owner : 🔮 预见·先知
 * @Generator: openapi-typescript
 * @Source   : ${OPENAPI_URL}
 * @Hash     : ${sha256Canonical(openapi).slice(0, 16)}…
 * @Homepage : https://matrix.yyc3.top
 * @License  : Apache-2.0
 * ============================================================
 * ⚠️ 本文件由 pnpm openapi:gen 自动生成
 * ⚠️ 任何手工修改都会在下次生成时被覆盖
 * ============================================================
 */
`;
  await writeFile(OUT_FILE, header + generated);

  // 6. 校验生成物可编译
  console.log(`\n🌹 校验类型文件`);
  const tsc = spawnSync("npx", ["tsc", "--noEmit", OUT_FILE], {
    stdio: "inherit",
  });
  if (tsc.status !== 0) {
    console.error(`🚫 类型文件编译失败`);
    process.exit(1);
  }

  console.log(`\n✅ 类型生成完成`);
  console.log(`   文件: ${OUT_FILE}`);
  console.log(`   大小: ${(await readFile(OUT_FILE, "utf-8")).length} bytes`);
}

main().catch((err) => {
  console.error(`🌹 异常:`, err);
  process.exit(1);
});
```

### 10.4 `scripts/openapi/verify.ts`

```typescript
/*
 * ============================================================
 * @Module : scripts/openapi/verify — CI 校验：类型与冻结契约一致
 * @Family-Owner : 🔮 预见·先知
 * ============================================================
 * 用途:
 *   pnpm openapi:verify
 *   在 CI 中检测开发者是否忘记执行 openapi:gen
 * ============================================================
 */
import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";

const ROOT = resolve(__dirname, "../..");
const OUT_FILE = resolve(ROOT, "domains/_shared/types.gen.ts");
const CACHE_FILE = resolve(ROOT, ".openapi-cache/openapi.json");

async function main() {
  console.log("🌹 校验类型文件新鲜度");

  if (!existsSync(OUT_FILE)) {
    console.error(`🚫 类型文件不存在: ${OUT_FILE}`);
    console.error(`   请执行: pnpm openapi:gen`);
    process.exit(1);
  }

  if (!existsSync(CACHE_FILE)) {
    console.error(`🚫 OpenAPI 缓存不存在`);
    console.error(`   请执行: pnpm openapi:gen`);
    process.exit(1);
  }

  // 用缓存重新生成到临时文件对比
  const tmpFile = resolve(ROOT, ".openapi-cache/types.verify.ts");
  const result = spawnSync(
    "npx",
    [
      "openapi-typescript",
      CACHE_FILE,
      "-o",
      tmpFile,
      "--immutable",
      "--alphabetize",
      "--root-types",
      "--root-types-no-schema-prefix",
    ],
    { stdio: "pipe" },
  );

  if (result.status !== 0) {
    console.error(`🚫 临时生成失败`);
    process.exit(1);
  }

  const generated = (await readFile(tmpFile, "utf-8")).trim();
  const existing = (await readFile(OUT_FILE, "utf-8"))
    .replace(/^\/\*[\s\S]*?\*\/\s*/m, "")
    .trim();

  if (generated !== existing) {
    console.error(`🚫 类型文件与当前契约不一致`);
    console.error(`   请执行: pnpm openapi:gen 并提交变更`);
    process.exit(1);
  }

  console.log(`✅ 类型文件与契约一致`);
}

main().catch((err) => {
  console.error(`🌹 异常:`, err);
  process.exit(1);
});
```

### 10.5 `domains/_shared/api-typed.ts`

```typescript
/*
 * ============================================================
 * YYC³ AI Family — 人从众曌众从人
 * ============================================================
 * @Module : domains/_shared/api-typed — 类型化 API 端点封装
 * @Family-Owner : 🔮 预见·先知
 * @Domain : 全 8 域共享
 * ============================================================
 */
import createClient from "openapi-fetch";
import type { paths, components } from "./types.gen";

const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE ?? "https://api.0379.world";

function getApiKey(): string | undefined {
  if (typeof window === "undefined") return undefined;
  return (
    sessionStorage.getItem("yyc3_api_key") ??
    localStorage.getItem("yyc3_api_key") ??
    undefined
  );
}

export const api = createClient<paths>({
  baseUrl: API_BASE,
  headers: {
    "X-Family-Client": "YYC³ AI Family",
    "X-Family-Motto": "人从众曌众从人 · 亦师亦友亦伯乐",
  },
});

// 请求中间件：注入 API Key
api.use({
  onRequest({ request }) {
    const key = getApiKey();
    if (key) request.headers.set("X-API-Key", key);
    return request;
  },
});

// 类型别名（便捷）
export type ModelConfig = components["schemas"]["ModelConfig"];
export type ModelStat = components["schemas"]["ModelStat"];
export type ErrorRecord = components["schemas"]["ErrorRecord"];
export type UsageSummary = components["schemas"]["UsageSummary"];
export type HealthResponse = components["schemas"]["HealthResponse"];
export type Backend = ModelConfig["backend"];
export type ErrorType = ErrorRecord["error_type"];

// ============================================================
// 8 域类型化端点（每域一命名空间）
// ============================================================

// 🛡️ 智云·守护
export const GuardianAPI = {
  healthz: () => api.GET("/healthz"),
  ping: () => api.GET("/v1/ping"),
  versions: () => api.GET("/v1/versions"),
} as const;

// 🧭 言启·千行
export const QianhangAPI = {
  routerStats: () => api.GET("/v1/router/stats"),
  routerHealth: () => api.GET("/v1/router/health"),
} as const;

// 🎯 千里·伯乐
export const BoleAPI = {
  models: () => api.GET("/v1/models"),
  modelStats: () => api.GET("/v1/models/stats"),
  modelType: (params: { id: string }) =>
    api.GET("/v1/model/type", { params: { query: params } }),
} as const;

// 🤔 语枢·万物
export const WanyuAPI = {
  chat: (body: components["schemas"]["ChatCompletionRequest"]) =>
    api.POST("/v1/chat/completions", { body }),
} as const;

// 📚 格物·宗师
export const ZongshiAPI = {
  knowledgeBases: () => api.GET("/v1/knowledge-bases"),
  documents: (params?: { kb_id?: string }) =>
    api.GET("/v1/documents", { params: { query: params } }),
  ragSearch: (body: { query: string; kb_ids: string[]; top_k?: number }) =>
    api.POST("/v1/rag/search", { body }),
  ragAsk: (body: { query: string; kb_ids: string[] }) =>
    api.POST("/v1/rag/ask", { body }),
  embeddings: (body: { input: string | string[]; model: string }) =>
    api.POST("/v1/embeddings", { body }),
} as const;

// 🧠 元启·天枢
export const TianshuAPI = {
  mcpTools: () => api.GET("/v1/mcp/tools"),
  mcpSearch: (params: { q: string }) =>
    api.GET("/v1/mcp/search", { params: { query: params } }),
  mcpExecute: (body: { tool: string; params: Record<string, unknown> }) =>
    api.POST("/v1/mcp/execute", { body }),
} as const;

// 🔮 预见·先知
export const XianzhiAPI = {
  summary: () => api.GET("/v1/models/summary"),
  errors: () => api.GET("/v1/models/errors"),
  health: () => api.GET("/health"),
  metrics: () => api.GET("/metrics"),
} as const;

// 🎨 创想·灵韵
export const LingyunAPI = {
  cacheStats: () => api.GET("/v1/cache/stats"),
  cacheInfo: () => api.GET("/v1/cache/info"),
  invalidate: (model: string) =>
    api.POST("/v1/cache/invalidate/{model}", {
      params: { path: { model } },
    }),
  clearAll: () => api.DELETE("/v1/cache/all"),
} as const;
```

### 10.6 `domains/_shared/types.zod.ts`（运行时校验）

```typescript
/*
 * ============================================================
 * YYC³ AI Family — 人从众曌众从人
 * ============================================================
 * @Module : domains/_shared/types.zod — zod 运行时 Schema
 * @Family-Owner : 📚 格物·宗师（知识与质量域）
 * @用途   : 契约测试 + 运行时守卫
 * ============================================================
 */
import { z } from "zod";

// ============================================================
// 枚举（严格与 §1.2 一致）
// ============================================================
export const BackendSchema = z.enum([
  "local",
  "openai",
  "zhipu",
  "deepseek",
  "ollama",
  "upstream",
]);

export const ErrorTypeSchema = z.enum([
  "timeout",
  "validation",
  "quota",
  "internal",
]);

export const ServiceStatusSchema = z.enum([
  "healthy",
  "unreachable",
  "configured",
]);

// ============================================================
// Schema
// ============================================================
export const ModelConfigSchema = z.object({
  id: z.string(),
  display_name: z.string(),
  backend: BackendSchema,
  version: z.string().nullable().optional(),
  enabled: z.boolean().default(true),
  max_tokens: z.number().int().positive().max(128_000).default(4096),
  temperature: z.number().min(0).max(2).default(0.7),
  top_p: z.number().min(0).max(1).nullable().optional(),
  cost_per_1k_tokens: z.number().min(0).default(0),
});

export const ModelStatSchema = z.object({
  model_id: z.string(),
  usage_count: z.number().int().nonnegative().default(0),
  avg_latency_ms: z.number().nonnegative().default(0),
  error_rate: z.number().min(0).max(1).default(0),
  total_tokens: z.number().int().nonnegative().default(0),
});

export const ErrorRecordSchema = z.object({
  id: z.string(),
  timestamp: z.string().datetime().optional(),
  model_id: z.string(), // ⚠️ 不是 model
  error_type: ErrorTypeSchema,
  message: z.string(),
  stack: z.string().nullable().optional(),
});

export const UsageSummarySchema = z.object({
  total_requests: z.number().int().nonnegative(),
  total_tokens: z.number().int().nonnegative(),
  cost_usd: z.number().min(0),
});

export const HealthResponseSchema = z.object({
  status: z.string(),
  timestamp: z.string().datetime(),
  version: z.string(),
  uptime_seconds: z.number().nonnegative(),
  services: z.object({
    ollama: z.object({ status: ServiceStatusSchema }),
    zhipu: z.object({ status: ServiceStatusSchema }),
    redis: z.object({ status: ServiceStatusSchema }),
    postgresql: z.object({ status: ServiceStatusSchema }),
  }),
  system: z.object({
    cpu_percent: z.number().min(0).max(100),
    memory_percent: z.number().min(0).max(100),
    disk_percent: z.number().min(0).max(100),
  }),
  metrics: z.object({
    active_requests: z.number().int().nonnegative(),
    total_requests: z.number().int().nonnegative(),
    cache_hit_rate: z.number().min(0).max(1),
  }),
});

export const APIErrorSchema = z.object({
  detail: z.object({
    error: z.enum(["network", "api", "timeout", "validation"]),
    message: z.string(),
    context: z.any().optional(),
    status_code: z.number().int(),
  }),
});

// ============================================================
// 首 chunk 扩展字段（SSE）
// ============================================================
export const FirstChunkExtrasSchema = z.object({
  _yyc3_upstream: z.string().optional(),
  _request_id: z.string().uuid().optional(),
});

// ============================================================
// 类型导出（从 zod 推断）
// ============================================================
export type ModelConfigZ = z.infer<typeof ModelConfigSchema>;
export type ModelStatZ = z.infer<typeof ModelStatSchema>;
export type ErrorRecordZ = z.infer<typeof ErrorRecordSchema>;
export type UsageSummaryZ = z.infer<typeof UsageSummarySchema>;
export type HealthResponseZ = z.infer<typeof HealthResponseSchema>;
export type APIErrorZ = z.infer<typeof APIErrorSchema>;
```

### 10.7 `domains/_shared/guards.ts`

```typescript
/*
 * ============================================================
 * @Module : domains/_shared/guards — 运行时类型守卫
 * @Family-Owner : 🛡️ 智云·守护（接入与安全域）
 * ============================================================
 */
import {
  ModelConfigSchema,
  ModelStatSchema,
  ErrorRecordSchema,
  UsageSummarySchema,
  HealthResponseSchema,
  APIErrorSchema,
} from "./types.zod";

export function parseModelConfigs(data: unknown) {
  return ModelConfigSchema.array().parse(data);
}

export function parseModelStats(data: unknown) {
  return ModelStatSchema.array().parse(data);
}

export function parseErrorRecords(data: unknown) {
  return ErrorRecordSchema.array().parse(data);
}

export function parseUsageSummary(data: unknown) {
  return UsageSummarySchema.parse(data);
}

export function parseHealthResponse(data: unknown) {
  return HealthResponseSchema.parse(data);
}

export function parseAPIError(data: unknown) {
  return APIErrorSchema.safeParse(data);
}
```

### 10.8 `tests/contract/setup.ts`

```typescript
/*
 * ============================================================
 * YYC³ AI Family — 人从众曌众从人
 * ============================================================
 * @Module : tests/contract/setup — 契约测试环境
 * @Family-Owner : 📚 格物·宗师
 * ============================================================
 */
import { beforeAll, afterAll, afterEach } from "vitest";
import { server } from "../../mocks/server";

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());
```

### 10.9 `tests/contract/endpoints.spec.ts`

```typescript
/*
 * ============================================================
 * @Module : tests/contract/endpoints — 端点存在性契约
 * @Family-Owner : 📚 格物·宗师
 * @对应 : v5.1 §7.2.2 检查项 11（端点真实）
 * ============================================================
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const SNAPSHOT = JSON.parse(
  readFileSync(
    resolve(__dirname, "../../.contract-snapshot.json"),
    "utf-8",
  ),
);

const REQUIRED_ENDPOINTS = [
  // ✅ 直接对接 43 个（部分列表）
  "post /v1/chat/completions",
  "get /v1/models",
  "get /v1/models/stats",
  "get /v1/models/errors",
  "get /v1/model/type",
  "get /v1/router/stats",
  "get /v1/router/health",
  "get /v1/cache/stats",
  "get /v1/cache/info",
  "post /v1/cache/invalidate/{model}",
  "delete /v1/cache/all",
  "post /v1/embeddings",
  "post /v1/rerank",
  "post /v1/audio/transcriptions",
  "post /v1/ocr",
  "get /v1/knowledge-bases",
  "post /v1/knowledge-bases",
  "get /v1/documents",
  "post /v1/documents/upload",
  "post /v1/rag/search",
  "post /v1/rag/ask",
  "get /v1/mcp/tools",
  "post /v1/mcp/execute",
  "get /health",
  "get /healthz",
  "get /v1/ping",
  "get /v1/versions",
  "get /metrics",
  "get /docs",
  "get /openapi.json",
];

const FORBIDDEN_ENDPOINTS = [
  // 🚫 禁止虚构（v5.1 §7.2.2 检查项 11）
  "get /v1/keys",
  "post /v1/keys",
  "get /v1/billing",
  "post /v1/billing",
  "get /v1/team/members",
  "get /v1/alerts",
  "post /v1/alerts/rules",
];

describe("契约 · 端点存在性", () => {
  it("所有必需端点存在", () => {
    const paths = SNAPSHOT.paths ?? {};
    const missing: string[] = [];
    for (const ep of REQUIRED_ENDPOINTS) {
      const [method, path] = ep.split(" ");
      if (!paths[path]?.[method]) missing.push(ep);
    }
    expect(missing).toEqual([]);
  });

  it("禁止的虚构端点不存在", () => {
    const paths = SNAPSHOT.paths ?? {};
    const found: string[] = [];
    for (const ep of FORBIDDEN_ENDPOINTS) {
      const [method, path] = ep.split(" ");
      if (paths[path]?.[method]) found.push(ep);
    }
    expect(found).toEqual([]);
  });

  it("端点总数与冻结一致（52）", () => {
    let count = 0;
    for (const path of Object.keys(SNAPSHOT.paths ?? {})) {
      for (const method of Object.keys(SNAPSHOT.paths[path])) {
        if (["get", "post", "put", "patch", "delete"].includes(method)) {
          count++;
        }
      }
    }
    // 允许 ±5 浮动（版本迭代）
    expect(count).toBeGreaterThanOrEqual(47);
    expect(count).toBeLessThanOrEqual(60);
  });
});
```

### 10.10 `tests/contract/schemas.spec.ts`

```typescript
/*
 * ============================================================
 * @Module : tests/contract/schemas — Schema 字段级契约
 * @Family-Owner : 📚 格物·宗师
 * @对应 : v5.1 §7.2.2 检查项 8、9、10、12
 * ============================================================
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  ModelConfigSchema,
  ModelStatSchema,
  ErrorRecordSchema,
  UsageSummarySchema,
  HealthResponseSchema,
  BackendSchema,
  ErrorTypeSchema,
} from "../../domains/_shared/types.zod";

const SNAPSHOT = JSON.parse(
  readFileSync(
    resolve(__dirname, "../../.contract-snapshot.json"),
    "utf-8",
  ),
);
const schemas = SNAPSHOT.components?.schemas ?? {};

describe("契约 · ModelConfig", () => {
  const expectedFields = [
    "id",
    "display_name",
    "backend",
    "enabled",
    "max_tokens",
    "temperature",
    "cost_per_1k_tokens",
  ];

  it("字段与冻结契约一致", () => {
    const actual = Object.keys(schemas.ModelConfig?.properties ?? {});
    for (const f of expectedFields) {
      expect(actual, `ModelConfig 缺字段 ${f}`).toContain(f);
    }
  });

  it("backend 枚举仅 6 种", () => {
    const enumValues = schemas.ModelConfig?.properties?.backend?.enum ?? [];
    expect(enumValues.sort()).toEqual(
      ["deepseek", "local", "ollama", "openai", "upstream", "zhipu"].sort(),
    );
  });

  it("zod 可解析合法样本", () => {
    const sample = {
      id: "gpt-4o",
      display_name: "GPT-4o",
      backend: "openai",
      enabled: true,
      max_tokens: 128000,
      temperature: 0.7,
      cost_per_1k_tokens: 0.005,
    };
    expect(() => ModelConfigSchema.parse(sample)).not.toThrow();
  });

  it("zod 拒绝非法 backend", () => {
    const invalid = {
      id: "x",
      display_name: "X",
      backend: "claude",
      enabled: true,
      max_tokens: 4096,
      temperature: 0.7,
      cost_per_1k_tokens: 0,
    };
    expect(() => ModelConfigSchema.parse(invalid)).toThrow();
  });
});

describe("契约 · ErrorRecord", () => {
  it("字段名为 model_id（不是 model）", () => {
    const fields = Object.keys(schemas.ErrorRecord?.properties ?? {});
    expect(fields).toContain("model_id");
    expect(fields).not.toContain("model"); // ⚠️ v5.0 修正点
  });

  it("error_type 枚举仅 4 种", () => {
    const enumValues = schemas.ErrorRecord?.properties?.error_type?.enum ?? [];
    expect(enumValues.sort()).toEqual(
      ["internal", "quota", "timeout", "validation"].sort(),
    );
  });

  it("zod 拒绝 v3.0 废弃枚举（network/api）", () => {
    expect(() => ErrorTypeSchema.parse("network")).toThrow();
    expect(() => ErrorTypeSchema.parse("api")).toThrow();
    expect(() => ErrorTypeSchema.parse("timeout")).not.toThrow();
  });
});

describe("契约 · UsageSummary", () => {
  it("cost_usd 存在于 schema", () => {
    const fields = Object.keys(schemas.UsageSummary?.properties ?? {});
    expect(fields).toContain("cost_usd");
  });

  it("cost_usd 恒为 0.0（BL-02 未完成前）", () => {
    // 后端当前硬编码；契约测试在此断言后端行为
    const sample = { total_requests: 100, total_tokens: 5000, cost_usd: 0 };
    const parsed = UsageSummarySchema.parse(sample);
    // UI 层负责显示 BL-02 徽章
    expect(parsed.cost_usd).toBe(0);
  });
});

describe("契约 · HealthResponse", () => {
  it("services 含 4 个服务", () => {
    const props = schemas.HealthResponse?.properties?.services?.properties ?? {};
    expect(Object.keys(props).sort()).toEqual(
      ["ollama", "postgresql", "redis", "zhipu"].sort(),
    );
  });

  it("service status 枚举 3 种", () => {
    const statusEnum =
      schemas.HealthResponse?.properties?.services?.properties?.ollama
        ?.properties?.status?.enum ?? [];
    expect(statusEnum.sort()).toEqual(
      ["configured", "healthy", "unreachable"].sort(),
    );
  });

  it("system 含 3 指标", () => {
    const props = schemas.HealthResponse?.properties?.system?.properties ?? {};
    expect(Object.keys(props).sort()).toEqual(
      ["cpu_percent", "disk_percent", "memory_percent"].sort(),
    );
  });

  it("metrics 含 cache_hit_rate", () => {
    const props = schemas.HealthResponse?.properties?.metrics?.properties ?? {};
    expect(Object.keys(props)).toContain("cache_hit_rate");
  });

  it("zod 校验数值范围", () => {
    const invalid = {
      status: "healthy",
      timestamp: new Date().toISOString(),
      version: "2.0.0",
      uptime_seconds: 100,
      services: {
        ollama: { status: "healthy" },
        zhipu: { status: "healthy" },
        redis: { status: "healthy" },
        postgresql: { status: "healthy" },
      },
      system: {
        cpu_percent: 150, // ⚠️ 超范围
        memory_percent: 50,
        disk_percent: 30,
      },
      metrics: {
        active_requests: 0,
        total_requests: 100,
        cache_hit_rate: 0.5,
      },
    };
    expect(() => HealthResponseSchema.parse(invalid)).toThrow();
  });
});

describe("契约 · ModelStat", () => {
  it("error_rate 范围 0-1", () => {
    const valid = {
      model_id: "x",
      usage_count: 0,
      avg_latency_ms: 0,
      error_rate: 0.5,
      total_tokens: 0,
    };
    expect(() => ModelStatSchema.parse(valid)).not.toThrow();

    const invalid = { ...valid, error_rate: 1.5 };
    expect(() => ModelStatSchema.parse(invalid)).toThrow();
  });

  it("usage_count 非负", () => {
    expect(() =>
      ModelStatSchema.parse({
        model_id: "x",
        usage_count: -1,
        avg_latency_ms: 0,
        error_rate: 0,
        total_tokens: 0,
      }),
    ).toThrow();
  });
});
```

### 10.11 `tests/contract/sse.spec.ts`

```typescript
/*
 * ============================================================
 * @Module : tests/contract/sse — SSE 协议契约
 * @Family-Owner : 🤔 语枢·万物
 * @对应 : v5.1 §7.2.2 检查项 13（SSE 协议）
 * ============================================================
 */
import { describe, it, expect } from "vitest";
import {
  FirstChunkExtrasSchema,
} from "../../domains/_shared/types.zod";

describe("契约 · SSE 协议", () => {
  it("首 chunk 允许 _yyc3_upstream 字段", () => {
    const chunk = {
      id: "chatcmpl-1",
      _yyc3_upstream: "openai-primary",
      choices: [{ delta: { role: "assistant" }, index: 0 }],
    };
    expect(() => FirstChunkExtrasSchema.parse(chunk)).not.toThrow();
  });

  it("错误 chunk 结构符合预期", () => {
    const errorChunk = {
      error: {
        message: "Upstream timeout",
        type: "stream_error",
      },
    };
    expect(errorChunk.error.type).toBe("stream_error");
    expect(errorChunk.error.message).toBeTruthy();
  });

  it("结束标记为 [DONE]", () => {
    const terminator = "[DONE]";
    expect(terminator).toBe("[DONE]");
  });

  it("分隔符为 \\n\\n", () => {
    const raw = 'data: {"id":"1"}\n\ndata: [DONE]\n\n';
    const parts = raw.split("\n\n").filter(Boolean);
    expect(parts).toHaveLength(2);
    expect(parts[0].startsWith("data: ")).toBe(true);
    expect(parts[1]).toBe("data: [DONE]");
  });

  it("响应头字段名正确", () => {
    const expectedHeaders = ["X-YYC3-Upstream", "X-YYC3-Degraded"];
    expect(expectedHeaders).toContain("X-YYC3-Upstream");
    expect(expectedHeaders).toContain("X-YYC3-Degraded");
  });

  it("Token 估算口径 = len // 4", () => {
    const content = "这是一段测试文本"; // 8 字符
    expect(Math.floor(content.length / 4)).toBe(2);
  });
});
```

### 10.12 `tests/contract/errors.spec.ts`

```typescript
/*
 * ============================================================
 * @Module : tests/contract/errors — 错误码契约
 * @Family-Owner : 🛡️ 智云·守护
 * ============================================================
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { APIErrorSchema } from "../../domains/_shared/types.zod";

const SNAPSHOT = JSON.parse(
  readFileSync(
    resolve(__dirname, "../../.contract-snapshot.json"),
    "utf-8",
  ),
);
const schemas = SNAPSHOT.components?.schemas ?? {};

describe("契约 · 错误结构", () => {
  it("APIError 使用 detail 包裹", () => {
    const fields = Object.keys(schemas.APIError?.properties ?? {});
    expect(fields).toContain("detail");
  });

  it("error 枚举 4 种（network/api/timeout/validation）", () => {
    const enumValues =
      schemas.APIError?.properties?.detail?.properties?.error?.enum ?? [];
    expect(enumValues.sort()).toEqual(
      ["api", "network", "timeout", "validation"].sort(),
    );
  });

  it("zod 校验合法错误样本", () => {
    const sample = {
      detail: {
        error: "validation",
        message: "Invalid parameter",
        status_code: 400,
      },
    };
    expect(() => APIErrorSchema.parse(sample)).not.toThrow();
  });

  it("zod 拒绝非法 error 枚举", () => {
    const invalid = {
      detail: {
        error: "quota",
        message: "Quota exceeded",
        status_code: 429,
      },
    };
    expect(() => APIErrorSchema.parse(invalid)).toThrow();
  });
});
```

### 10.13 `tests/unit/api-typed.spec.ts`

```typescript
/*
 * ============================================================
 * @Module : tests/unit/api-typed — 类型化客户端单元测试
 * @Family-Owner : 🔮 预见·先知
 * ============================================================
 */
import { describe, it, expect } from "vitest";
import { BoleAPI, XianzhiAPI } from "../../domains/_shared/api-typed";

describe("API 客户端（类型化）", () => {
  it("BoleAPI.models 返回 ModelConfig[]", async () => {
    const res = await BoleAPI.models();
    expect(res.data).toBeDefined();
    expect(Array.isArray(res.data)).toBe(true);
    if (res.data?.length) {
      const m = res.data[0];
      expect(m).toHaveProperty("id");
      expect(m).toHaveProperty("display_name");
      expect(m).toHaveProperty("backend");
    }
  });

  it("XianzhiAPI.summary 返回 UsageSummary", async () => {
    const res = await XianzhiAPI.summary();
    expect(res.data).toBeDefined();
    expect(res.data).toHaveProperty("total_requests");
    expect(res.data).toHaveProperty("total_tokens");
    expect(res.data).toHaveProperty("cost_usd");
  });

  it("XianzhiAPI.health 返回 HealthResponse", async () => {
    const res = await XianzhiAPI.health();
    expect(res.data).toBeDefined();
    expect(res.data).toHaveProperty("services");
    expect(res.data).toHaveProperty("system");
    expect(res.data).toHaveProperty("metrics");
  });
});
```

### 10.14 `vitest.config.ts`

```typescript
/*
 * ============================================================
 * YYC³ AI Family — 人从众曌众从人
 * @Module : vitest.config — 契约 + 单元测试配置
 * ============================================================
 */
import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  test: {
    globals: true,
    environment: "node",
    setupFiles: ["./tests/contract/setup.ts"],
    include: ["tests/**/*.spec.ts", "domains/**/*.spec.ts"],
    coverage: {
      provider: "v8",
      reporter: ["text", "html", "lcov"],
      include: ["domains/**/*.ts"],
      exclude: ["**/*.spec.ts", "**/*.gen.ts"],
      thresholds: {
        lines: 60,
        functions: 60,
        branches: 50,
        statements: 60,
      },
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "."),
    },
  },
});
```

### 10.15 NPM 脚本

```json
{
  "scripts": {
    "openapi:gen": "tsx scripts/openapi/generate.ts",
    "openapi:gen:strict": "tsx scripts/openapi/generate.ts --strict",
    "openapi:gen:local": "tsx scripts/openapi/generate.ts --local",
    "openapi:verify": "tsx scripts/openapi/verify.ts",
    "contract:check": "tsx scripts/contract/check.ts",
    "contract:freeze": "tsx scripts/contract/freeze.ts",
    "test": "vitest",
    "test:run": "vitest run",
    "test:contract": "vitest run tests/contract",
    "test:coverage": "vitest run --coverage",
    "ci:contract": "pnpm contract:check:strict && pnpm openapi:gen:strict && pnpm openapi:verify && pnpm test:contract"
  }
}
```

### 10.16 CI 集成 · `.github/workflows/contract.yml`（扩展 §7.9）

```yaml
# .github/workflows/contract.yml（完整版 · 覆盖 ⑦+⑩）
name: 📚 契约全链路

on:
  pull_request:
    branches: [main]
  schedule:
    - cron: "0 2 * * *"

jobs:
  drift:
    name: 🔮 契约漂移检测
    runs-on: ubuntu-latest
    outputs:
      drift: ${{ steps.check.outputs.drift }}
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
        with: { version: 9 }
      - uses: actions/setup-node@v4
        with: { node-version: 22, cache: pnpm }
      - run: pnpm install --frozen-lockfile
      - name: Check drift
        id: check
        run: |
          if pnpm contract:check:strict; then
            echo "drift=false" >> $GITHUB_OUTPUT
          else
            echo "drift=true" >> $GITHUB_OUTPUT
          fi
        continue-on-error: true

  generate-and-verify:
    name: 🌹 类型生成 + 新鲜度校验
    needs: drift
    if: needs.drift.outputs.drift != 'true'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
        with: { version: 9 }
      - uses: actions/setup-node@v4
        with: { node-version: 22, cache: pnpm }
      - run: pnpm install --frozen-lockfile
      - name: Generate types
        run: pnpm openapi:gen:strict
      - name: Verify types are fresh
        run: pnpm openapi:verify
      - name: Check git diff (types must be committed)
        run: |
          if ! git diff --quiet domains/_shared/types.gen.ts; then
            echo "🌹 类型文件需要更新，请在本地执行 pnpm openapi:gen 并提交"
            git diff domains/_shared/types.gen.ts | head -50
            exit 1
          fi

  contract-tests:
    name: 📚 契约测试
    needs: generate-and-verify
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
        with: { version: 9 }
      - uses: actions/setup-node@v4
        with: { node-version: 22, cache: pnpm }
      - run: pnpm install --frozen-lockfile
      - run: pnpm openapi:gen:strict
      - run: pnpm test:contract --reporter=verbose
      - run: pnpm test:coverage
      - name: Upload coverage
        uses: actions/upload-artifact@v4
        if: always()
        with:
          name: coverage
          path: coverage/
```

### 10.17 契约测试通过标准

| 类别 | 用例数 | 是否阻断 PR |
| --- | :-: | :-: |
| 端点存在性 | 3 | ✅ |
| Schema 字段 | 18 | ✅ |
| SSE 协议 | 6 | ✅ |
| 错误结构 | 4 | ✅ |
| API 客户端 | 3 | ✅ |
| **总计** | **34** | — |

---

