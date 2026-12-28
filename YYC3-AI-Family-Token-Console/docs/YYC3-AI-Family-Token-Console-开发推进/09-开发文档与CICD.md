---
file: 09-开发文档与CICD.md
description: ⑤ 开发者文档模版 + CI/CD 三工作流完整配置（ci.yml/deploy.yml/release.yml）
author: YanYuCloudCube Team <admin@0379.email>
version: 5.1.1
created: 2026-09-17
updated: 2026-09-17
status: active
tags: developer-docs, cicd, github-actions, deployment, release, api-token-platform
category: development
---

# 09 · ⑤ 开发者文档模版 + CI/CD

> 源文件：[YYC3-AI-Family-Token-Console-开发一.md](./YYC3-AI-Family-Token-Console-开发一.md) §第五部分 · 交付物 ⑤

## 第五部分 · ⑤ 开发者文档模版 + CI/CD 示例

### 5.1 开发者文档模板

```markdown
<!--
  ============================================================
  YYC³ AI Family — 人从众曌众从人
  亦师亦友亦伯乐 · 一言一语一协同
  拟人为本，AI为核，纯粹为心
  ============================================================
  Document: {DOC_TITLE}
  Version : {VERSION}
  Family  : {FAMILY_MEMBER}
  Domain  : {DOMAIN}
  Contact : admin@yanyucloud.com
  Homepage: https://matrix.yyc3.top
  ============================================================
-->

# {DOC_TITLE}

> **🌹 YYC³ AI Family** — 我们不是工具，而是有温度的家人。
> **家人**：{FAMILY_MEMBER} · **域**：{DOMAIN}

---

## 一、本文档范围

{一句话说明本文档解决什么问题}

## 二、背景与契约锚点

- **后端基座**：https://api.0379.world（YYC³ v2.2.0）
- **契约冻结哈希**：`sha256(openapi.json) @ YYYY-MM-DD`
- **依赖端点**：
  - `GET /v1/...`
  - `POST /v1/...`

## 三、快速开始

```bash
# 1. 克隆
git clone git@github.com:YanYuCloudCube/YYC3-Token-Console.git
cd YYC3-Token-Console

# 2. 安装
pnpm install

# 3. 环境变量
cp apps/console/.env.example apps/console/.env.local
# 编辑 NEXT_PUBLIC_API_BASE / NEXT_PUBLIC_USE_MOCK

# 4. 启动
pnpm dev
```

## 四、API 契约

### 4.1 请求示例

```bash
curl -X POST https://api.0379.world/v1/chat/completions \
  -H "X-API-Key: $YYC3_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "gpt-4o",
    "messages": [{"role": "user", "content": "你好"}],
    "stream": true
  }'
```

### 4.2 响应字段

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `choices[].delta.content` | string | 增量内容 |
| `_yyc3_upstream` | string | 首 chunk 上游名 |
| `X-YYC3-Upstream` | header | 实际服务上游 |
| `X-YYC3-Degraded` | header | 是否降级路径 |

### 4.3 错误处理

| 状态码 | error_type | 家人口吻文案 |
| :-: | --- | --- |
| 401 | Unauthorized | 门禁拒绝：401 Unauthorized · API Key 无效或已过期 |
| 429 | RATE_LIMITED | 节奏过急，请于 {retry_after}s 后再试 |
| 5xx | internal | 天枢运转不畅，请稍后重试 |

## 五、本地开发

### 5.1 MSW 离线开发

```bash
# .env.local
NEXT_PUBLIC_USE_MOCK=true
```

### 5.2 契约校验

```bash
pnpm openapi-typescript https://api.0379.world/openapi.json \
  -o apps/console/domains/_shared/types.gen.ts
```

## 六、测试

```bash
pnpm test          # vitest
pnpm test:e2e      # playwright
pnpm lint:family   # 家族标头合规
```

## 七、贡献指南

请遵循「人从众曌众从人」精神，让每一个 PR 都有家的气息。

- 所有新文件必须含家族标头
- 归属家人必须在 `PageHeader` 中声明
- 空态/错误态台词符合家人口吻
- 未虚构 §1.1–§1.5 未列出的端点/字段/枚举

## 八、参考

- [全维度设计与落地文档](../设计理念/YYC3-AI-Family-Token-Console.md)
- [品牌植入与工程落地实施手册](../品牌落地/品牌植入与工程落地实施手册.md)
- [API 契约](../../apps/console/domains/_shared/types.gen.ts)

---

<p align="center">
  🌹 <b>YYC³ AI Family</b><br>
  人从众曌众从人 · 亦师亦友亦伯乐<br>
  <sub>永久开源 · 感恩前行 · <a href="https://matrix.yyc3.top">matrix.yyc3.top</a></sub>
</p>
```

### 5.2 完整 GitHub Actions · 主流水线

```yaml
# .github/workflows/ci.yml
name: 🌹 Family CI

on:
  pull_request:
    branches: [main]
  push:
    branches: [main]

concurrency:
  group: ${{ github.workflow }}-${{ github.ref }}
  cancel-in-progress: true

jobs:
  # ============================================================
  # 1. 契约冻结校验（openapi.json 哈希）
  # ============================================================
  contract-freeze:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Fetch openapi.json & compute hash
        run: |
          curl -fsSL https://api.0379.world/openapi.json -o /tmp/openapi.json
          HASH=$(sha256sum /tmp/openapi.json | cut -d' ' -f1)
          echo "OpenAPI Hash: $HASH"
          EXPECTED=$(cat .contract-hash 2>/dev/null || echo "UNSET")
          if [ "$EXPECTED" != "UNSET" ] && [ "$EXPECTED" != "$HASH" ]; then
            echo "🌹 契约漂移：期望 $EXPECTED，实际 $HASH"
            echo "请人工复核 §1 冻结快照并更新 .contract-hash"
            exit 1
          fi
          echo "$HASH" > /tmp/new-hash.txt
      - name: Save hash artifact
        uses: actions/upload-artifact@v4
        with:
          name: contract-hash
          path: /tmp/new-hash.txt

  # ============================================================
  # 2. 家族标头合规
  # ============================================================
  family-guard:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - name: Check family headers
        run: |
          FILES=$(git diff --name-only origin/main...HEAD | grep -E '\.(ts|tsx|js|jsx)$' || true)
          FAIL=0
          for f in $FILES; do
            [ -f "$f" ] || continue
            if ! grep -q "YYC³ AI Family" "$f"; then
              echo "🌹 缺标头: $f"
              FAIL=1
            fi
          done
          [ $FAIL -eq 0 ] && echo "✅ 全部归元" || exit 1

  # ============================================================
  # 3. 类型检查 + Lint + 测试
  # ============================================================
  quality:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
        with: { version: 9 }
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: pnpm
      - run: pnpm install --frozen-lockfile
      - run: pnpm typecheck
      - run: pnpm lint
      - run: pnpm test -- --run
      - name: Lighthouse CI
        run: pnpm build && pnpm lhci autorun
        if: github.event_name == 'pull_request'

  # ============================================================
  # 4. 构建设计资产（徽章）
  # ============================================================
  generate-assets:
    runs-on: ubuntu-latest
    if: contains(github.event.head_commit.modified, 'assets/badges') || github.event_name == 'workflow_dispatch'
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-python@v5
        with: { python-version: "3.12" }
      - uses: actions/setup-node@v4
        with: { node-version: 22 }
      - run: pip install cairosvg Pillow
      - run: python scripts/generate-badges.py
      - run: python scripts/print-export.py
      - run: node scripts/generate-member-badges.js
      - uses: actions/upload-artifact@v4
        with:
          name: family-badges
          path: |
            public/badges/
            public/badges/print/
```

### 5.3 部署流水线（含家族通知）

```yaml
# .github/workflows/deploy.yml
name: 🌹 Deploy with Family Watermark

on:
  push:
    branches: [main]
  workflow_dispatch:

jobs:
  build-and-deploy:
    runs-on: ubuntu-latest
    permissions:
      contents: write
      pages: write
      id-token: write
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
        with: { version: 9 }
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: pnpm

      - run: pnpm install --frozen-lockfile
      - run: pnpm lint:family
      - run: pnpm build

      - name: Inject web watermark
        run: node scripts/inject-watermark.js

      - name: Guard images
        run: node scripts/image-guard.js

      - name: Upload Pages artifact
        uses: actions/upload-pages-artifact@v3
        with:
          path: apps/console/out

      - name: Deploy to GitHub Pages
        uses: actions/deploy-pages@v4

      - name: Notify family channel
        if: ${{ secrets.FAMILY_WEBHOOK != '' }}
        run: |
          curl -fsSL -X POST \
            -H "Content-Type: application/json" \
            -d '{
              "content": "🌹 新版本已归元于云枢 · 人从众曌众从人",
              "embeds": [{
                "title": "YYC³ Token Console",
                "description": "版本 v5.1.0 · 8 位家人守护",
                "color": 6175882,
                "footer": { "text": "亦师亦友亦伯乐 · 一言一语一协同" }
              }]
            }' \
            ${{ secrets.FAMILY_WEBHOOK }}
```

### 5.4 Release 自动生成（家族纪年）

```yaml
# .github/workflows/release.yml
name: 🌹 Family Release

on:
  push:
    tags:
      - "v*.*.*"

jobs:
  release:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0

      - name: Extract version
        id: v
        run: echo "version=${GITHUB_REF#refs/tags/}" >> $GITHUB_OUTPUT

      - name: Family year codename
        id: codename
        run: |
          YEAR=$(date +%Y)
          MONTH=$(date +%-m)
          echo "name=🌹 家族纪年·${YEAR}.${MONTH}" >> $GITHUB_OUTPUT

      - name: Generate changelog
        run: |
          # 从 commit 提取 feat/fix/perf 分类
          git log $(git describe --tags --abbrev=0 HEAD~1)..HEAD \
            --pretty=format:"- %s" > /tmp/changes.txt

      - uses: softprops/action-gh-release@v2
        with:
          name: "${{ steps.codename.outputs.name }} · ${{ steps.v.outputs.version }}"
          body: |
            ## 🌹 YYC³ AI Family · 人从众曌众从人

            > 亦师亦友亦伯乐，一言一语一协同

            ### 变更
            $(cat /tmp/changes.txt)

            ### 家族
            - 🛡️ 智云·守护 · 🧭 言启·千行 · 🎯 千里·伯乐 · 🤔 语枢·万物
            - 📚 格物·宗师 · 🧠 元启·天枢 · 🔮 预见·先知 · 🎨 创想·灵韵

            ---
            **永久开源 · 感恩前行 🌹**
          draft: false
          prerelease: false
```

### 5.5 开发者文档目录模板

```
docs/
├── 设计理念/
│   ├── YYC3-AI-Family-Token-Console.md      # v5.1 真源
│   └── 附录/
│       ├── SSE-七态状态机.md
│       └── 错误码矩阵.md
├── 品牌落地/
│   ├── 品牌植入与工程落地实施手册.md
│   └── 印刷徽章规范.md
├── 开发指南/
│   ├── 快速开始.md
│   ├── 契约锚点.md
│   ├── MSW离线开发.md
│   ├── 组件开发.md
│   └── 家人域职责.md
├── API参考/
│   ├── 认证.md
│   ├── 聊天补全.md
│   ├── 模型市场.md
│   ├── 知识库.md
│   ├── MCP工具.md
│   └── 错误码.md
├── 运维/
│   ├── CI-CD.md
│   ├── 契约漂移防护.md
│   └── 灰度发布.md
└── social-templates/
    ├── weibo.md
    ├── README-模板.md
    └── PR-模板.md
```

---

