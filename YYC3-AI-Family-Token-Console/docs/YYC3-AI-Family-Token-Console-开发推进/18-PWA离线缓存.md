---
file: 18-PWA离线缓存.md
description: ⑰ PWA + 离线缓存完整实现（Service Worker / manifest / 离线策略）
author: YanYuCloudCube Team <admin@0379.email>
version: 5.1.1
created: 2026-09-17
updated: 2026-09-17
status: active
tags: pwa, offline, service-worker, cache, manifest, api-token-platform
category: development
---

# 18 · ⑰ PWA + 离线缓存

> 源文件：[YYC3-AI-Family-Token-Console-开发四.md](./YYC3-AI-Family-Token-Console-开发四.md) §第十七部分 · 交付物 ⑰

## 第十七部分 · ⑰ PWA + 离线缓存

### 17.1 设计目标

```
目标 1: 可安装（Add to Home Screen）
目标 2: App Shell 离线可用
目标 3: 静态资源缓存优先（Cache-first）
目标 4: API 请求网络优先（Network-first）· 离线降级
目标 5: 与 Turbopack 兼容（serwist 方案）
```

**关键技术背景**（2026 年）：

- `next-pwa` 不兼容 Turbopack，需使用 `next build --webpack` 或改用 `serwist`
- `serwist` 是 Next.js 16 + Turbopack 的最佳实践方案

### 17.2 目录结构

```
apps/console/
├── app/
│   ├── sw.ts                       # Service Worker 源
│   ├── offline/
│   │   └── page.tsx                # 离线页面
│   └── manifest.ts                 # PWA Manifest
├── components/
│   └── pwa/
│       ├── ServiceWorkerRegister.tsx
│       └── InstallPrompt.tsx
└── public/
    ├── icons/
    │   ├── icon-192.png
    │   ├── icon-512.png
    │   └── maskable-512.png
    └── offline.html
```

### 17.3 `app/manifest.ts`

```typescript
/*
 * ============================================================
 * YYC³ AI Family — 人从众曌众从人
 * @Module : app/manifest — PWA Manifest
 * @Family-Owner : 🎨 创想·灵韵
 * ============================================================
 */
import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "YYC³ Token Console",
    short_name: "YYC³ Console",
    description: "人从众曌众从人 · 亦师亦友亦伯乐 · 统一模型网关",
    start_url: "/",
    display: "standalone",
    background_color: "#0A0A0F",
    theme_color: "#6C5CE7",
    orientation: "portrait-primary",
    lang: "zh-CN",
    dir: "ltr",
    categories: ["developer", "utilities", "productivity"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/icons/maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      {
        name: "Playground · 🤔 语枢·万物",
        short_name: "Playground",
        url: "/playground",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
      {
        name: "Dashboard · 🔮 预见·先知",
        short_name: "Dashboard",
        url: "/dashboard",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
    ],
  };
}
```

### 17.4 Service Worker（serwist 方案）

```typescript
// apps/console/app/sw.ts
/*
 * ============================================================
 * YYC³ AI Family — 人从众曌众从人
 * @Module : app/sw — Service Worker（serwist）
 * @Family-Owner : 🎨 创想·灵韵
 * @兼容 : Next.js 16 + Turbopack（serwist 方案）
 * ============================================================
 */
import { defaultCache } from "@serwist/next/worker";
import type { PrecacheEntry, SerwistGlobalConfig } from "serwist";
import { Serwist, CacheFirst, NetworkFirst, StaleWhileRevalidate } from "serwist";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  disableDevLogs: true,
  precacheOptions: {
    cleanupOutdatedCaches: true,
    ignoreURLParametersMatching: [/.*/],
  },
  runtimeCaching: [
    // ============================================================
    // API 请求：Network-first（在线优先，离线降级）
    // ============================================================
    {
      matcher: ({ url }) => url.pathname.startsWith("/v1/"),
      handler: new NetworkFirst({
        cacheName: "yyc3-api",
        networkTimeoutSeconds: 10,
        plugins: [],
      }),
    },
    // ============================================================
    // 健康检查：Network-first（短缓存）
    // ============================================================
    {
      matcher: ({ url }) =>
        url.pathname === "/health" || url.pathname === "/healthz",
      handler: new NetworkFirst({
        cacheName: "yyc3-health",
        networkTimeoutSeconds: 5,
      }),
    },
    // ============================================================
    // 徽章图片：Cache-first（长期缓存）
    // ============================================================
    {
      matcher: ({ url }) => url.pathname.startsWith("/badges/"),
      handler: new CacheFirst({
        cacheName: "yyc3-badges",
        plugins: [],
      }),
    },
    // ============================================================
    // 静态资源：StaleWhileRevalidate
    // ============================================================
    ...defaultCache,
  ],
  fallbacks: {
    entries: [
      {
        url: "/offline",
        matcher({ request }) {
          return request.destination === "document";
        },
      },
    ],
  },
});

serwist.addEventListeners();
```

### 17.5 `next.config.ts` PWA 集成

```typescript
// apps/console/next.config.ts（追加 serwist）
import withSerwistInit from "@serwist/next";

const withSerwist = withSerwistInit({
  swSrc: "app/sw.ts",
  swDest: "public/sw.js",
  disable: process.env.NODE_ENV === "development",
  reloadOnOnline: true,
  cacheOnNavigation: true,
});

export default withSerwist(nextConfig);
```

### 17.6 Service Worker 注册

```tsx
// apps/console/components/pwa/ServiceWorkerRegister.tsx
/*
 * @Module : components/pwa/ServiceWorkerRegister — SW 注册
 * @Family-Owner : 🎨 创想·灵韵
 */
"use client";

import { useEffect } from "react";

export function ServiceWorkerRegister() {
  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      "serviceWorker" in navigator &&
      process.env.NODE_ENV === "production"
    ) {
      import("@serwist/window").then(({ Serwist }) => {
        const wb = new Serwist("/sw.js", { scope: "/" });
        wb.register();
      });
    }
  }, []);
  return null;
}
```

### 17.7 离线页面

```tsx
// apps/console/app/offline/page.tsx
/*
 * @Module : app/offline — 离线降级页面
 * @Family-Owner : 🛡️ 智云·守护（守的是人，护的是信）
 */
import { FamilyBadge } from "@/components/family/FamilyBadge";

export default function OfflinePage() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-6 p-8 text-center">
      <FamilyBadge member="zhihui" size="lg" showExt showMotto />
      <h1 className="text-h2 font-semibold">🌹 暂时离线</h1>
      <p className="text-body-md text-text-secondary max-w-md">
        网络暂时不可达。但请放心——
        已缓存的页面仍可浏览，你的数据仍在云枢之中。
      </p>
      <p className="text-caption text-text-tertiary italic">
        「守的是人，护的是信」—— 🛡️ 智云·守护
      </p>
      <button
        onClick={() => window.location.reload()}
        className="px-6 h-11 rounded-md bg-brand-primary text-white"
      >
        重新连接
      </button>
    </div>
  );
}
```

### 17.8 安装提示

```tsx
// apps/console/components/pwa/InstallPrompt.tsx
/*
 * @Module : components/pwa/InstallPrompt — PWA 安装提示
 * @Family-Owner : 🎨 创想·灵韵
 */
"use client";

import { useEffect, useState } from "react";

export function InstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  if (!deferredPrompt || dismissed) return null;

  return (
    <div className="fixed bottom-4 right-4 p-4 rounded-lg bg-bg-elevated border border-border-default shadow-lg max-w-sm">
      <p className="text-body-sm mb-3">
        🌹 将 YYC³ Console 添加到桌面，离线也可查看仪表盘
      </p>
      <div className="flex gap-2">
        <button
          onClick={async () => {
            deferredPrompt.prompt();
            const result = await deferredPrompt.userChoice;
            if (result.outcome === "accepted") setDeferredPrompt(null);
          }}
          className="flex-1 h-9 rounded-md bg-brand-primary text-white text-sm"
        >
          添加
        </button>
        <button
          onClick={() => setDismissed(true)}
          className="h-9 px-3 rounded-md border border-border-default text-sm"
        >
          稍后
        </button>
      </div>
    </div>
  );
}
```

### 17.9 缓存策略矩阵

| 资源类型 | 策略 | 缓存名 | 超时 | 降级 |
| --- | --- | --- | :-: | --- |
| App Shell (HTML/JS/CSS) | Precache | `serwist-precache` | — | 离线页 |
| API `/v1/*` | NetworkFirst | `yyc3-api` | 10s | 缓存响应 |
| 健康检查 `/health` | NetworkFirst | `yyc3-health` | 5s | 缓存响应 |
| 徽章 `/badges/*` | CacheFirst | `yyc3-badges` | — | 永久缓存 |
| 图片/字体 | StaleWhileRevalidate | `serwist-default` | — | 缓存 |
| 水印 Canvas | 不缓存 | — | — | 无 |

### 17.10 交付标准

| 项 | 目标 | 验证 |
| --- | :-: | --- |
| Lighthouse PWA | ≥ 90 | Lighthouse CI |
| 可安装 | ✅ | Chrome DevTools |
| 离线访问 App Shell | ✅ | 断网测试 |
| API 离线降级 | ✅ | 断网显示缓存 |
| 徽章离线可用 | ✅ | 断网加载 |
| iOS Safari 兼容 | ✅ | 真机测试 |
| Android Chrome 兼容 | ✅ | 真机测试 |

---

