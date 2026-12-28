---
file: 15-Storybook交互演示.md
description: ⑭ 8 域 Storybook 交互演示完整实现（8 位家人组件 Story 全集）
author: YanYuCloudCube Team <admin@0379.email>
version: 5.1.1
created: 2026-09-17
updated: 2026-09-17
status: active
tags: storybook, interactive-demo, family-components, stories, api-token-platform
category: development
---

# 15 · ⑭ 8 域 Storybook 交互演示

> 源文件：[YYC3-AI-Family-Token-Console-开发四.md](./YYC3-AI-Family-Token-Console-开发四.md) §第十四部分 · 交付物 ⑭

## 第十四部分 · ⑭ 8 域 Storybook 交互演示

### 14.1 设计目标

```
目标 1: 8 个家人域各一个「域总览」故事（含交互演示）
目标 2: 每域内 3-5 个组件故事（含真实 MSW 数据）
目标 3: 交互测试（Storybook play 函数）
目标 4: a11y 检查集成（@storybook/addon-a11y）
目标 5: 域总览页面直接可交付为「演示手册」
```

### 14.2 8 域总览故事

```tsx
// apps/console/stories/domains/XianzhiDomain.stories.tsx
/*
 * ============================================================
 * YYC³ AI Family — 人从众曌众从人
 * @Module : stories/domains/XianzhiDomain — 预见·先知域总览
 * @Family-Owner : 🔮 预见·先知（观测与预测域）
 * @座右铭 : 「见微知著，未卜先知」
 * ============================================================
 */
import type { Meta, StoryObj } from "@storybook/react";
import { within, userEvent, expect } from "@storybook/test";
import { FamilyBadge } from "@/components/family/FamilyBadge";
import { StatCard } from "@/domains/xianzhi/StatCard";
import { LatencyBar } from "@/domains/xianzhi/LatencyBar";
import { ErrorRateBadge } from "@/domains/xianzhi/ErrorRateBadge";
import { ErrorTable } from "@/domains/xianzhi/ErrorTable";
import { HealthGrid } from "@/domains/xianzhi/HealthGrid";

const meta = {
  title: "🎯 Domains/🔮 Xianzhi (预见·先知)",
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component: `
## 🔮 预见·先知 · 首席预言家

**域**：观测与预测域 · **电话**：0379-0108

> 「见微知著，未卜先知」

**主页面**：04_Dashboard · 11_Monitor_Logs

**核心端点**：
- \`GET /v1/models/summary\` — 聚合总览
- \`GET /v1/models/errors\` — 错误记录
- \`GET /health\` — 完整健康
- \`GET /metrics\` — Prometheus

**专属组件**：StatCard · LatencyBar · ErrorRateBadge · TrendChart
        `,
      },
    },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj;

// 域总览（完整 Dashboard 演示）
export const DomainOverview: Story = {
  render: () => (
    <div className="p-6 space-y-6">
      {/* 家人身份 */}
      <div className="flex items-center gap-3">
        <FamilyBadge member="xianzhi" size="lg" showExt showMotto />
      </div>

      {/* 6 张 StatCard */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <StatCard label="总请求" value="12,847" note="累计感知到的召唤" />
        <StatCard label="总 Token" value="2,207,400" note="累计交换的思想" />
        <StatCard label="总成本" value="$0.00" note="预言家尚未学会计价" blBadge="BL-02" />
        <StatCard label="平均延迟" value="420ms" note="思考的速度" tone="warning" />
        <StatCard label="错误率" value="0.35%" note="罕见的迷途" tone="success" />
        <StatCard label="缓存命中率" value="34.2%" note="灵感的复现" />
      </div>

      {/* 健康 + 错误 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <HealthGrid
          services={{
            ollama: { status: "healthy" },
            zhipu: { status: "healthy" },
            redis: { status: "healthy" },
            postgresql: { status: "healthy" },
          }}
        />
        <ErrorTable
          errors={[
            {
              id: "e1",
              model_id: "gpt-4o",
              error_type: "timeout",
              message: "Upstream timeout after 30000ms",
            },
            {
              id: "e2",
              model_id: "claude-3-5-sonnet",
              error_type: "validation",
              message: "Invalid parameter: temperature must be between 0 and 2",
            },
            {
              id: "e3",
              model_id: "zhipu-glm-4",
              error_type: "quota",
              message: "Daily quota exceeded",
            },
          ]}
        />
      </div>
    </div>
  ),
};

// 交互测试：StatCard 悬停
export const StatCardHover: Story = {
  render: () => (
    <div className="p-6">
      <StatCard label="总请求" value="12,847" note="悬停我看看" />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const card = canvas.getByText("总请求").closest("div");
    if (card) {
      await userEvent.hover(card);
      await expect(card).toBeVisible();
    }
  },
};

// 空态
export const EmptyErrors: Story = {
  render: () => (
    <div className="p-6">
      <ErrorTable errors={[]} />
    </div>
  ),
};

// 空态 a11y 检查
export const EmptyErrorsA11y: Story = {
  ...EmptyErrors,
  parameters: {
    a11y: { config: { rules: [{ id: "color-contrast", enabled: true }] } },
  },
};
```

### 14.3 8 域总览故事骨架（其余 7 域）

```tsx
// apps/console/stories/domains/GuardianDomain.stories.tsx
// 🛡️ 智云·守护 · 接入与安全域 · 座右铭「门不开则万法不侵，钥不实则寸步难行」
// 组件: ConnectForm · KeyMaskInput · TrustBadge · SettingsConnection
// 演示: 连接流程（含 401 错误态）· 记住此设备

// apps/console/stories/domains/QianhangDomain.stories.tsx
// 🧭 言启·千行 · 路由与网关域 · 座右铭「一言既出，千行可至」
// 组件: UpstreamGrid · UpstreamCard · BreakerBadge · RoutingPathFlow
// 演示: 熔断三态（closed/half_open/open）· 动态权重可视化

// apps/console/stories/domains/BoleDomain.stories.tsx
// 🎯 千里·伯乐 · 模型市场域 · 座右铭「千里马常有，而伯乐不常有」
// 组件: ModelGrid · ModelCard · BackendBadge · RecommendCard
// 演示: 6 种 backend 筛选 · 本地免费推荐 · 详情抽屉

// apps/console/stories/domains/WanyuDomain.stories.tsx
// 🤔 语枢·万物 · 推理对话域 · 座右铭「语枢一启，万物皆明」
// 组件: ChatPanel · MessageBubble · ParamPanel · SSEViewer · TraceCard · ThoughtBubble
// 演示: SSE 七态状态机（idle→connecting→streaming→paused→error→degraded→done）

// apps/console/stories/domains/ZongshiDomain.stories.tsx
// 📚 格物·宗师 · 知识与质量域 · 座右铭「格物致知，诚意正心」
// 组件: KBGrid · DocumentUploader · SearchResultList · QAPanel · CitationFold
// 演示: 建库→传文档→检索→引用高亮 · QA 问答

// apps/console/stories/domains/TianshuDomain.stories.tsx
// 🧠 元启·天枢 · 工具与编排域 · 座右铭「天枢运于中，众星拱其北」
// 组件: MCPToolTree · MCPExecutor · ParamEditor · JsonViewer · OrchestrationGraph
// 演示: 14 个 MCP 工具树 · 参数动态生成 · 执行日志

// apps/console/stories/domains/LingyunDomain.stories.tsx
// 🎨 创想·灵韵 · 缓存与体验域 · 座右铭「灵韵一至，妙笔生花」
// 组件: CacheStatCard · CacheActions · PresetCard · CodeBlock · CacheRipple
// 演示: 缓存命中率 · 按模型失效 · 全量清空 · 三语言代码导出
```

### 14.4 域总览故事模板

```tsx
// templates/domain-story.template.tsx
// 复制此模板为新域创建总览故事
import type { Meta, StoryObj } from "@storybook/react";
import { FamilyBadge } from "@/components/family/FamilyBadge";

const meta = {
  title: "🎯 Domains/{EMOJI} {Key} ({名号})",
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component: `
## {EMOJI} {名号} · {角色}

**域**：{域} · **电话**：{电话}

> 「{座右铭}」

**主页面**：{主页面}

**核心端点**：
- \`{端点1}\`
- \`{端点2}\`

**专属组件**：{组件列表}
        `,
      },
    },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj;

export const DomainOverview: Story = {
  render: () => (
    <div className="p-6 space-y-6">
      <FamilyBadge member="{key}" size="lg" showExt showMotto />
      {/* 组件演示区 */}
    </div>
  ),
};
```

### 14.5 交互测试示例（Storybook play 函数）

```tsx
// apps/console/stories/domains/GuardianDomain.stories.tsx（节选）
import { within, userEvent, expect } from "@storybook/test";

export const ConnectFlow: Story = {
  render: () => <ConnectForm />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    // 1. 空 Key 时按钮禁用
    const submit = canvas.getByRole("button", { name: "连接" });
    await expect(submit).toBeDisabled();

    // 2. 输入 Key
    const input = canvas.getByPlaceholderText(/sk-/);
    await userEvent.type(input, "sk-test-demo");
    await expect(input).toHaveValue("sk-test-demo");

    // 3. 按钮启用
    await expect(submit).toBeEnabled();

    // 4. 点击连接（MSW 返回成功）
    await userEvent.click(submit);

    // 5. 等待成功台词
    await expect(
      await canvas.findByText(/信任已建立，欢迎回家/),
    ).toBeVisible();
  },
};
```

### 14.6 NPM 脚本

```json
{
  "scripts": {
    "storybook": "storybook dev -p 6006",
    "storybook:build": "storybook build",
    "storybook:test": "test-storybook --url http://localhost:6006",
    "storybook:domains": "storybook dev -p 6006 --initial-path=/story/domains-xianzhi--domain-overview"
  }
}
```

### 14.7 8 域交付标准

| 域 | 总览故事 | 组件故事 | 交互测试 | a11y |
| --- | :-: | :-: | :-: | :-: |
| 🛡️ 智云·守护 | ✅ | 4 | 2 | ✅ |
| 🧭 言启·千行 | ✅ | 4 | 2 | ✅ |
| 🎯 千里·伯乐 | ✅ | 4 | 2 | ✅ |
| 🤔 语枢·万物 | ✅ | 6 | 3 | ✅ |
| 📚 格物·宗师 | ✅ | 5 | 2 | ✅ |
| 🧠 元启·天枢 | ✅ | 5 | 2 | ✅ |
| 🔮 预见·先知 | ✅ | 5 | 2 | ✅ |
| 🎨 创想·灵韵 | ✅ | 5 | 2 | ✅ |

---

