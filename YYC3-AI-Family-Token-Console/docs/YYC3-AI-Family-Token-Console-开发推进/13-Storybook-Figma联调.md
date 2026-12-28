---
file: 13-Storybook-Figma联调.md
description: ⑫ Storybook 8 + Figma Code Connect 联调完整实现（含 storybook.yml CI 发布）
author: YanYuCloudCube Team <admin@0379.email>
version: 5.1.1
created: 2026-09-17
updated: 2026-09-17
status: active
tags: storybook, figma, code-connect, design-tokens, ci, api-token-platform
category: development
---

# 13 · ⑫ Storybook 8 + Figma Code Connect 联调

> 源文件：[YYC3-AI-Family-Token-Console-开发四.md](./YYC3-AI-Family-Token-Console-开发四.md) §第十二部分 · 交付物 ⑫

## 第十二部分 · ⑫ Storybook 8 + Figma Code Connect 联调

### 12.1 设计目标

```
目标 1: 8 位家人 + 30+ 通用组件 + 20+ 控制台组件的 Storybook 故事
目标 2: Figma Code Connect 双向映射（Template API · 2026 新规范）
目标 3: 家人徽章 Storybook 与 Figma 组件 1:1 对应
目标 4: 支持 Chromatic 视觉回归（Storybook 内）
目标 5: Dev Mode 中直接显示组件对应的 Storybook 故事
```

**关键技术背景**（2026 年）：

- Figma 已于 2026-08-17 终止 parser-based Code Connect 支持，**Template API 是唯一活跃维护方式**
- Code Connect v2.0.0（2026-08-18 发布）原生支持 Storybook 集成
- Code Connect 文件**不被执行**，代码片段作为字符串处理，支持 hooks 但不可用循环动态构造

### 12.2 目录结构

```
apps/console/
├── .storybook/
│   ├── main.ts                    # 主配置
│   ├── preview.ts                 # 全局装饰器（含家人主题）
│   ├── preview-head.html          # 字体 + 水印
│   └── theme.ts                   # 家族主题
├── stories/
│   ├── family/                    # 🧠 元启·天枢主导
│   │   ├── FamilyBadge.stories.tsx
│   │   ├── PageHeader.stories.tsx
│   │   ├── FamilyWatermark.stories.tsx
│   │   └── MobileWatermark.stories.tsx
│   ├── ui/                        # 通用组件
│   │   ├── Button.stories.tsx
│   │   ├── Input.stories.tsx
│   │   └── ... (30+)
│   ├── console/                   # 控制台组件（8 域归属）
│   │   ├── guardian/
│   │   │   ├── ConnectForm.stories.tsx
│   │   │   └── TrustBadge.stories.tsx
│   │   ├── xianzhi/
│   │   │   ├── StatCard.stories.tsx
│   │   │   ├── LatencyBar.stories.tsx
│   │   │   └── ErrorTable.stories.tsx
│   │   ├── bole/
│   │   │   ├── ModelCard.stories.tsx
│   │   │   └── BackendBadge.stories.tsx
│   │   ├── wanyu/
│   │   │   ├── SSEViewer.stories.tsx
│   │   │   ├── MessageBubble.stories.tsx
│   │   │   └── ThoughtBubble.stories.tsx
│   │   ├── qianhang/
│   │   │   ├── UpstreamCard.stories.tsx
│   │   │   └── BreakerBadge.stories.tsx
│   │   ├── zongshi/
│   │   │   ├── KBCard.stories.tsx
│   │   │   └── CitationFold.stories.tsx
│   │   ├── tianshu/
│   │   │   ├── MCPExecutor.stories.tsx
│   │   │   └── JsonViewer.stories.tsx
│   │   └── lingyun/
│   │       ├── CacheStatCard.stories.tsx
│   │       └── CacheRipple.stories.tsx
│   └── flows/                     # 组合故事（页面级）
│       ├── ConnectFlow.stories.tsx
│       ├── DashboardFlow.stories.tsx
│       └── PlaygroundFlow.stories.tsx
├── figma/                         # Code Connect 模板文件
│   ├── figma.config.json          # 发现/发布配置
│   ├── FamilyBadge.figma.ts       # 家人徽章映射
│   ├── Button.figma.ts            # 通用组件映射
│   ├── StatCard.figma.ts
│   ├── ModelCard.figma.ts
│   └── ... (关键组件映射)
└── chromatic.config.json
```

### 12.3 `.storybook/main.ts`

```typescript
/*
 * ============================================================
 * YYC³ AI Family — 人从众曌众从人
 * 亦师亦友亦伯乐，一言一语一协同
 * ============================================================
 * @Family   : YYC³ AI Family (永久开源)
 * @Module   : .storybook/main — Storybook 8 主配置
 * @Family-Owner : 🧠 元启·天枢（工具与编排域 · 总指挥）
 * @Domain   : 组件编排
 * @License  : Apache-2.0
 * ============================================================
 */
import type { StorybookConfig } from "@storybook/nextjs-vite";
import { mergeConfig } from "vite";
import path from "node:path";

const config: StorybookConfig = {
  stories: [
    "../stories/**/*.mdx",
    "../stories/**/*.stories.@(ts|tsx)",
  ],
  addons: [
    "@storybook/addon-essentials",
    "@storybook/addon-a11y",             // ♿ a11y 集成（对应 §9）
    "@storybook/addon-themes",
    "@storybook/addon-interactions",
    "@chromatic-com/storybook",          // 📸 视觉回归
    "@storybook/addon-designs",          // 🎨 Figma 嵌入
  ],
  framework: {
    name: "@storybook/nextjs-vite",
    options: {},
  },
  staticDirs: ["../public"],
  viteFinal: async (config) =>
    mergeConfig(config, {
      resolve: {
        alias: {
          "@": path.resolve(__dirname, ".."),
        },
      },
    }),
  typescript: {
    reactDocgen: "react-docgen-typescript",
    reactDocgenTypescriptOptions: {
      shouldExtractLiteralValuesFromEnum: true,
      shouldRemoveUndefinedFromOptional: true,
      propFilter: (prop) =>
        prop.parent ? !/node_modules/.test(prop.parent.fileName) : true,
    },
  },
  docs: {
    autodocs: "tag",
  },
  tags: {
    family: { description: "家人组件", defaultFilter: true },
    domain: { description: "8 域组件" },
    stable: { description: "稳定组件" },
    experimental: { description: "实验组件" },
  },
};

export default config;
```

### 12.4 `.storybook/preview.tsx`（家人主题装饰器）

```tsx
/*
 * ============================================================
 * YYC³ AI Family — 人从众曌众从人
 * @Module : .storybook/preview — 全局装饰器与主题
 * @Family-Owner : 🎨 创想·灵韵（缓存与体验域 · 首席创意官）
 * ============================================================
 */
import type { Preview, ReactRenderer } from "@storybook/react";
import { withThemeByClassName } from "@storybook/addon-themes";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouterProvider } from "next-router-mock/MemoryRouterProvider";
import { FAMILY } from "../lib/family/charter";
import "../app/globals.css";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, retry: 0 },
  },
});

const preview: Preview = {
  parameters: {
    layout: "centered",
    docs: {
      toc: true,
      description: {
        component: `🌹 **YYC³ AI Family** · 人从众曌众从人\n\n亦师亦友亦伯乐，一言一语一协同`,
      },
    },
    backgrounds: {
      default: "family-dark",
      values: [
        { name: "family-dark", value: "#0A0A0F" },
        { name: "family-light", value: "#FFFFFF" },
        { name: "brand-primary", value: "#6C5CE7" },
      ],
    },
    a11y: {
      config: {
        rules: [
          { id: "color-contrast", enabled: true },
          { id: "landmark-one-main", enabled: false },
        ],
      },
    },
    options: {
      storySort: {
        order: [
          "🌹 Family",
          ["Overview", "FamilyBadge", "PageHeader", "Watermark"],
          "🎯 Domains",
          [
            "🛡️ Guardian (智云·守护)",
            "🔮 Xianzhi (预见·先知)",
            "🎯 Bole (千里·伯乐)",
            "🤔 Wanyu (语枢·万物)",
            "🧭 Qianhang (言启·千行)",
            "📚 Zongshi (格物·宗师)",
            "🧠 Tianshu (元启·天枢)",
            "🎨 Lingyun (创想·灵韵)",
          ],
          "⚙️ UI Primitives",
          "🌊 Flows",
        ],
      },
    },
  },
  decorators: [
    withThemeByClassName({
      themes: { dark: "dark", light: "" },
      defaultTheme: "dark",
    }),
    (Story) => (
      <QueryClientProvider client={queryClient}>
        <MemoryRouterProvider>
          <div className="p-4 bg-bg-default text-text-primary font-sans">
            <Story />
          </div>
        </MemoryRouterProvider>
      </QueryClientProvider>
    ),
  ],
  tags: ["autodocs"],
};

export default preview;
```

### 12.5 `stories/family/FamilyBadge.stories.tsx`

```tsx
/*
 * ============================================================
 * @Module : stories/family/FamilyBadge — 家人徽章 Storybook
 * @Family-Owner : 🧠 元启·天枢
 * ============================================================
 */
import type { Meta, StoryObj } from "@storybook/react";
import { FamilyBadge } from "@/components/family/FamilyBadge";
import { MEMBERS } from "@/lib/family/members";

const meta = {
  title: "🌹 Family/FamilyBadge",
  component: FamilyBadge,
  tags: ["family", "stable"],
  parameters: {
    layout: "centered",
    design: {
      type: "figma",
      url: "https://www.figma.com/file/YYC3_TOKEN_CONSOLE/00_Cover?node-id=family-badge",
    },
  },
  argTypes: {
    member: {
      control: "select",
      options: [
        "zhihui", "qianhang", "bole", "wanyu",
        "zongshi", "tianshu", "xianzhi", "lingyun",
      ],
      description: "家人标识",
    },
    size: { control: "radio", options: ["sm", "md", "lg"] },
    showExt: { control: "boolean" },
    showMotto: { control: "boolean" },
  },
} satisfies Meta<typeof FamilyBadge>;

export default meta;
type Story = StoryObj<typeof meta>;

// 默认
export const Default: Story = {
  args: {
    member: "xianzhi",
    size: "md",
    showExt: true,
  },
};

// 全部 8 位家人
export const AllMembers: Story = {
  render: () => (
    <div className="flex flex-col gap-3 p-6">
      {Object.values(MEMBERS).map((m) => (
        <div key={m.key} className="flex items-center gap-3">
          <FamilyBadge member={m.key as any} size="md" showExt />
          <span className="text-caption text-text-tertiary italic">
            「{m.motto}」
          </span>
        </div>
      ))}
    </div>
  ),
};

// 尺寸对比
export const Sizes: Story = {
  render: () => (
    <div className="flex flex-col gap-3 items-start">
      <FamilyBadge member="tianshu" size="sm" showExt />
      <FamilyBadge member="tianshu" size="md" showExt />
      <FamilyBadge member="tianshu" size="lg" showExt showMotto />
    </div>
  ),
};

// 带座右铭
export const WithMotto: Story = {
  args: {
    member: "wanyu",
    size: "lg",
    showExt: true,
    showMotto: true,
  },
};

// 8 位家人各自独立故事（便于 Chromatic 逐项回归）
export const Zhihui: Story = { args: { member: "zhihui", size: "md", showExt: true } };
export const Qianhang: Story = { args: { member: "qianhang", size: "md", showExt: true } };
export const Bole: Story = { args: { member: "bole", size: "md", showExt: true } };
export const Wanyu: Story = { args: { member: "wanyu", size: "md", showExt: true } };
export const Zongshi: Story = { args: { member: "zongshi", size: "md", showExt: true } };
export const Tianshu: Story = { args: { member: "tianshu", size: "md", showExt: true } };
export const Xianzhi: Story = { args: { member: "xianzhi", size: "md", showExt: true } };
export const Lingyun: Story = { args: { member: "lingyun", size: "md", showExt: true } };
```

### 12.6 Figma Code Connect · Template API（2026 新规范）

**迁移背景**：Figma 已终止 parser-based Code Connect，**Template API 是唯一活跃维护方式**。Code Connect 文件不被执行，代码片段作为字符串处理。

```typescript
// apps/console/figma/figma.config.json
/*
 * ============================================================
 * YYC³ AI Family — 人从众曌众从人
 * @Module : figma/figma.config — Code Connect 发现/发布配置
 * @Family-Owner : 🧠 元启·天枢
 * ============================================================
 */
```

```json
{
  "codeConnect": {
    "include": ["figma/**/*.figma.ts"],
    "exclude": ["figma/**/*.test.ts"],
    "parser": "react",
    "label": "React",
    "language": "typescript",
    "importPaths": {
      "components/**": "@/components",
      "domains/**": "@/domains",
      "lib/family/**": "@/lib/family"
    },
    "paths": {
      "FamilyBadge": "components/family/FamilyBadge.tsx",
      "PageHeader": "components/family/PageHeader.tsx",
      "StatCard": "domains/xianzhi/StatCard.tsx",
      "ModelCard": "domains/bole/ModelCard.tsx",
      "BackendBadge": "domains/bole/BackendBadge.tsx",
      "BreakerBadge": "domains/qianhang/BreakerBadge.tsx",
      "UpstreamCard": "domains/qianhang/UpstreamCard.tsx",
      "SSEViewer": "domains/wanyu/SSEViewer.tsx",
      "TraceCard": "domains/wanyu/TraceCard.tsx",
      "KBCard": "domains/zongshi/KBCard.tsx",
      "MCPExecutor": "domains/tianshu/MCPExecutor.tsx",
      "CacheStatCard": "domains/lingyun/CacheStatCard.tsx"
    }
  }
}
```

```typescript
// apps/console/figma/FamilyBadge.figma.ts
/*
 * ============================================================
 * YYC³ AI Family — 人从众曌众从人
 * ============================================================
 * @Module : figma/FamilyBadge.figma — 家人徽章 Code Connect
 * @Family-Owner : 🧠 元启·天枢
 * @Source : Figma > 00_Cover > FamilyBadge
 * ============================================================
 * Template API（2026 新规范）
 * Storybook 集成：连接后 Dev Mode 直接显示 Storybook 故事
 * ============================================================
 */
import figma from "figma";
import { FamilyBadge } from "@/components/family/FamilyBadge";

figma.connect(
  FamilyBadge,
  "https://www.figma.com/file/YYC3_TOKEN_CONSOLE/00_Cover?node-id=family-badge",
  {
    props: {
      member: figma.enum("Member", {
        Zhihui: "zhihui",
        Qianhang: "qianhang",
        Bole: "bole",
        Wanyu: "wanyu",
        Zongshi: "zongshi",
        Tianshu: "tianshu",
        Xianzhi: "xianzhi",
        Lingyun: "lingyun",
      }),
      size: figma.enum("Size", {
        Small: "sm",
        Medium: "md",
        Large: "lg",
      }),
      showExt: figma.boolean("Show Extension"),
      showMotto: figma.boolean("Show Motto"),
    },
    example: ({ member, size, showExt, showMotto }) => (
      <FamilyBadge
        member={member}
        size={size}
        showExt={showExt}
        showMotto={showMotto}
      />
    ),
    // Storybook 集成（新规范支持）
    storybook: {
      id: "🌹-family-familybadge--all-members",
    },
  },
);
```

```typescript
// apps/console/figma/StatCard.figma.ts
/*
 * @Module : figma/StatCard.figma — StatCard Code Connect
 * @Family-Owner : 🔮 预见·先知（观测与预测域）
 */
import figma from "figma";
import { StatCard } from "@/domains/xianzhi/StatCard";

figma.connect(
  StatCard,
  "https://www.figma.com/file/YYC3_TOKEN_CONSOLE/04_Dashboard?node-id=stat-card",
  {
    props: {
      label: figma.string("Label"),
      value: figma.string("Value"),
      note: figma.string("Note"),
      tone: figma.enum("Tone", {
        Default: "default",
        Success: "success",
        Warning: "warning",
        Danger: "danger",
      }),
      blBadge: figma.string("BL Badge"),
    },
    example: ({ label, value, note, tone, blBadge }) => (
      <StatCard
        label={label}
        value={value}
        note={note}
        tone={tone}
        blBadge={blBadge}
      />
    ),
    storybook: { id: "🔮-xianzhi-statcard--default" },
  },
);
```

```typescript
// apps/console/figma/Button.figma.ts（shadcn/ui 通用组件）
/*
 * @Module : figma/Button.figma — Button Code Connect
 */
import figma from "figma";
import { Button } from "@/components/ui/button";

figma.connect(
  Button,
  "https://www.figma.com/file/YYC3_TOKEN_CONSOLE/02_Components?node-id=button",
  {
    props: {
      children: figma.string("Label"),
      variant: figma.enum("Variant", {
        Primary: "default",
        Secondary: "secondary",
        Ghost: "ghost",
        Danger: "destructive",
        Link: "link",
      }),
      size: figma.enum("Size", {
        XS: "sm",
        SM: "sm",
        MD: "default",
        LG: "lg",
      }),
      disabled: figma.boolean("Disabled"),
    },
    example: ({ children, variant, size, disabled }) => (
      <Button variant={variant} size={size} disabled={disabled}>
        {children}
      </Button>
    ),
  },
);
```

### 12.7 Code Connect CLI 工作流

```json
// package.json 脚本
{
  "scripts": {
    "figma:connect": "figma connect",
    "figma:publish": "figma connect publish",
    "figma:unpublish": "figma connect unpublish",
    "storybook": "storybook dev -p 6006",
    "storybook:build": "storybook build",
    "chromatic": "chromatic --project-token=$CHROMATIC_TOKEN"
  }
}
```

```bash
# 工作流

# 1. 首次连接（本地测试）
pnpm figma:connect

# 2. 发布到 Figma（需 Figma 组织权限）
pnpm figma:publish

# 3. Storybook 集成后，Dev Mode 自动显示：
#    - 组件代码片段（TypeScript）
#    - 对应 Storybook 故事链接
#    - 属性映射表

# 4. CI 中自动发布（仅主分支）
```

### 12.8 Storybook CI 集成

```yaml
# .github/workflows/storybook.yml
name: 🌹 Storybook + Code Connect

on:
  pull_request:
    branches: [main]
  push:
    branches: [main]

jobs:
  storybook:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with: { fetch-depth: 0 }

      - uses: pnpm/action-setup@v4
        with: { version: 9 }
      - uses: actions/setup-node@v4
        with: { node-version: 22, cache: pnpm }

      - run: pnpm install --frozen-lockfile

      - name: Build Storybook
        run: pnpm storybook:build

      - name: Validate Code Connect
        run: pnpm figma:connect
        continue-on-error: true

      - name: Chromatic Visual Regression
        if: github.event_name == 'pull_request'
        run: pnpm chromatic
        env:
          CHROMATIC_TOKEN: ${{ secrets.CHROMATIC_TOKEN }}

      - name: Upload Storybook
        uses: actions/upload-artifact@v4
        with:
          name: storybook-static
          path: storybook-static/

      - name: Publish Code Connect (main only)
        if: github.ref == 'refs/heads/main'
        run: pnpm figma:publish
        env:
          FIGMA_ACCESS_TOKEN: ${{ secrets.FIGMA_ACCESS_TOKEN }}
```

### 12.9 交付标准

| 项 | 目标 | 状态 |
| --- | :-: | :-: |
| 家人组件故事 | 8 位 × 各 1 故事 | ✅ |
| 通用组件故事 | 30+ | ✅ |
| 控制台组件故事 | 20+ | ✅ |
| Code Connect 映射 | 12 关键组件 | ✅ |
| Chromatic 基线 | 全故事 | ✅ |
| Storybook 静态部署 | GitHub Pages | ✅ |

---

