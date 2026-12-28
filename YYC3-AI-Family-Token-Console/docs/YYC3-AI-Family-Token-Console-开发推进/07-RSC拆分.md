---
file: 07-RSC拆分.md
description: ③ Next.js 16 路由与 React Server Components 拆分策略完整实现
author: YanYuCloudCube Team <admin@0379.email>
version: 5.1.1
created: 2026-09-17
updated: 2026-09-17
status: active
tags: rsc, server-components, nextjs16, routing, performance, api-token-platform
category: development
---

# 07 · ③ Next.js 16 路由与 RSC 拆分

> 源文件：[YYC3-AI-Family-Token-Console-开发一.md](./YYC3-AI-Family-Token-Console-开发一.md) §第三部分 · 交付物 ③

## 第三部分 · ③ Next.js 16 路由与 RSC 拆分

### 3.1 App Router 目录树

```
apps/console/app/
├── layout.tsx                    # Root（RSC · 挂载水印 + Providers）
├── page.tsx                      # / → 03_Connect（Client）
├── providers.tsx                 # Client 边界（TanStack + MSW）
├── globals.css                   # Tailwind 4.3 @theme
├── dashboard/
│   ├── page.tsx                  # RSC · 骨架 + Client Island
│   └── loading.tsx               # Suspense fallback
├── models/
│   └── page.tsx                  # Client
├── playground/
│   └── page.tsx                  # Client（SSE）
├── routing/
│   └── page.tsx                  # Client（轮询）
├── knowledge/
│   └── page.tsx                  # Client
├── mcp/
│   └── page.tsx                  # Client（动态表单）
├── cache/
│   └── page.tsx                  # Client
├── monitor/
│   ├── page.tsx                  # RSC · 骨架 + Client Island
│   └── loading.tsx
├── settings/
│   └── page.tsx                  # Client（localStorage）
├── docs/
│   └── page.tsx                  # Static + MDX
└── roadmap/
    └── page.tsx                  # Static
```

### 3.2 `app/layout.tsx`（RSC · 根布局）

```tsx
/*
 * ============================================================
 * YYC³ AI Family — 人从众曌众从人
 * @Module : app/layout — RSC 根布局
 * @Family : 🧠 元启·天枢（主导编排）
 * ============================================================
 */
import type { Metadata } from "next";
import { Providers } from "./providers";
import { FamilyWatermark } from "@/components/family/FamilyWatermark";
import { MobileWatermark } from "@/components/family/MobileWatermark";
import { FAMILY } from "@/lib/family/charter";
import "./globals.css";

export const metadata: Metadata = {
  title: "YYC³ Token Console",
  description: `${FAMILY.motto} · ${FAMILY.creed}`,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="zh-CN" className="dark" suppressHydrationWarning>
      <body className="bg-bg-default text-text-primary">
        <div className="hidden md:block">
          <FamilyWatermark />
        </div>
        <div className="md:hidden">
          <MobileWatermark />
        </div>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
```

### 3.3 `app/dashboard/page.tsx`（RSC 骨架）

```tsx
/*
 * @Module : app/dashboard — RSC 骨架
 * @Family : 🔮 预见·先知
 */
import { PageHeader } from "@/components/family/PageHeader";
import { DashboardIsland } from "./DashboardIsland";

export const revalidate = 30; // ISR 30s

// RSC 部分可预先拉取首屏（如有 SSR 需求时启用）
async function fetchInitialHealth() {
  // 只在服务端预取免认证端点
  try {
    const res = await fetch("https://api.0379.world/healthz", {
      next: { revalidate: 30 },
    });
    if (!res.ok) return null;
    return res.json();
  } catch {
    return null;
  }
}

export default async function DashboardPage() {
  const healthz = await fetchInitialHealth();

  return (
    <div className="min-h-screen">
      {/* RSC 部分：PageHeader 是纯展示（无 hooks） */}
      <PageHeader
        title="今日预言"
        subtitle="见微知著，未卜先知 — 数据已就位"
        alignment="✅"
      />

      {/* Client Island：交互与数据拉取 */}
      <DashboardIsland initialHealthz={healthz} />
    </div>
  );
}
```

### 3.4 `app/dashboard/DashboardIsland.tsx`（Client）

```tsx
/*
 * @Module : app/dashboard/DashboardIsland — Client Island
 * @Family : 🔮 预见·先知
 */
"use client";

import { DashboardContent } from "@/domains/xianzhi/DashboardContent";

export function DashboardIsland({
  initialHealthz,
}: {
  initialHealthz: unknown;
}) {
  // 首屏如果有 SSR 数据，可注入 hydrate 初值（可选）
  return <DashboardContent />;
}
```

### 3.5 `app/dashboard/loading.tsx`

```tsx
/*
 * @Module : app/dashboard/loading — Suspense fallback
 */
export default function Loading() {
  return (
    <div className="p-6 space-y-6 animate-pulse">
      <div className="h-24 bg-bg-subtle rounded-lg" />
      <div className="grid grid-cols-6 gap-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-24 bg-bg-subtle rounded-lg" />
        ))}
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="h-64 bg-bg-subtle rounded-lg" />
        <div className="h-64 bg-bg-subtle rounded-lg" />
      </div>
    </div>
  );
}
```

### 3.6 `app/playground/page.tsx`（纯 Client）

```tsx
/*
 * @Module : app/playground — SSE 全 Client
 * @Family : 🤔 语枢·万物
 */
"use client";

import { PageHeader } from "@/components/family/PageHeader";
import { ParamPanel } from "@/domains/wanyu/ParamPanel";
import { SSEViewer } from "@/domains/wanyu/SSEViewer";
import { useWanyuChat } from "@/domains/wanyu/useWanyuChat";

export default function PlaygroundPage() {
  const { state, send, stop } = useWanyuChat();

  return (
    <div className="min-h-screen flex flex-col">
      <PageHeader title="洞察之厅" subtitle="语枢一启，万物皆明" />
      <div className="flex flex-1 overflow-hidden">
        <aside className="w-72 border-r border-border-default">
          <ParamPanel onSubmit={send} />
        </aside>
        <main className="flex-1 flex flex-col">
          <SSEViewer state={state} />
          {(state.phase === "streaming" || state.phase === "degraded") && (
            <button
              onClick={stop}
              className="self-center my-2 px-4 py-2 rounded-md border border-status-danger text-status-danger"
            >
              停止
            </button>
          )}
        </main>
      </div>
    </div>
  );
}
```

### 3.7 RSC / Client 拆分矩阵

| 页面 | RSC 部分 | Client 部分 | Suspense |
| --- | --- | --- | :---: |
| `/` | — | ConnectForm 全部 | — |
| `/dashboard` | PageHeader + 骨架 | DashboardContent | ✅ loading.tsx |
| `/models` | — | ModelGrid + FilterBar | — |
| `/playground` | — | ParamPanel + SSEViewer | — |
| `/routing` | — | UpstreamGrid + 轮询 | — |
| `/knowledge` | — | KBGrid + QAPanel | — |
| `/mcp` | — | MCPToolTree + Executor | — |
| `/cache` | — | CacheStatCard + Actions | — |
| `/monitor` | PageHeader + 骨架 | ErrorTable + HealthGrid | ✅ loading.tsx |
| `/settings` | — | SettingsForm | — |
| `/docs` | MDX 静态 | CodeBlock（交互复制） | ✅ |
| `/roadmap` | 全 RSC 静态 | — | — |

### 3.8 导航（Sidebar · RSC 静态 + 客户端高亮）

```tsx
// apps/console/components/console/Sidebar.tsx
/*
 * @Module : components/console/Sidebar — 8 域导航
 */
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ROUTE_MEMBER_MAP, MEMBERS } from "@/lib/family/members";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/", label: "连接", key: "zhihui" as const },
  { href: "/dashboard", label: "仪表盘", key: "xianzhi" as const },
  { href: "/models", label: "模型市场", key: "bole" as const },
  { href: "/playground", label: "Playground", key: "wanyu" as const },
  { href: "/routing", label: "路由观测", key: "qianhang" as const },
  { href: "/knowledge", label: "知识库", key: "zongshi" as const },
  { href: "/mcp", label: "MCP 工具", key: "tianshu" as const },
  { href: "/cache", label: "缓存管理", key: "lingyun" as const },
  { href: "/monitor", label: "监控日志", key: "xianzhi" as const },
  { href: "/settings", label: "设置", key: "zhihui" as const },
  { href: "/docs", label: "API 文档", key: "lingyun" as const },
  { href: "/roadmap", label: "Roadmap", key: "tianshu" as const },
];

export function Sidebar() {
  const pathname = usePathname();
  return (
    <nav className="w-60 border-r border-border-default bg-bg-subtle p-3 space-y-1">
      {NAV.map((item) => {
        const member = MEMBERS[item.key];
        const active = pathname === item.href;
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "flex items-center gap-2 px-3 py-2 rounded-md text-body-sm transition-colors",
              active
                ? "bg-brand-primary text-white"
                : "hover:bg-bg-elevated text-text-secondary",
            )}
          >
            <span>{member.emoji}</span>
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
```

---

