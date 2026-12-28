---
file: 21-K8s部署与Helm.md
description: ⑲ K8s 部署清单 + Helm Chart 完整实现（Dockerfile 多阶段构建/values/prod/速查）
author: YanYuCloudCube Team <admin@0379.email>
version: 5.1.1
created: 2026-09-17
updated: 2026-09-17
status: active
tags: kubernetes, helm, docker, deployment, production, api-token-platform
category: development
---

# 21 · ⑲ K8s 部署清单 + Helm Chart

> 源文件：[YYC3-AI-Family-Token-Console-开发五.md](./YYC3-AI-Family-Token-Console-开发五.md) §第十九部分 · 交付物 ⑲

## 第十九部分 · ⑲ K8s 部署清单 + Helm Chart

### 19.1 设计目标

```
目标 1: 生产级 K8s 部署（Next.js standalone 模式）
目标 2: Helm Chart 一键部署（dev/staging/prod 三 values）
目标 3: 8 位家人域标签体系（labels/annotations 家族化）
目标 4: 高可用（HPA + PDB + 反亲和）
目标 5: 与 GitOps 兼容（ArgoCD Flux 可接管）
```

**关键技术背景**（2026 年）：

- Next.js 16 `output: 'standalone'` 生成最小运行包（含必要 node_modules）
- 生产部署推荐 Node 22 LTS + `node server.js` 或 Nginx 反向代理
- Helm v3.x + Kustomize 叠加是 2026 主流方案

### 19.2 目录结构

```
deploy/
├── helm/
│   └── yyc3-token-console/
│       ├── Chart.yaml
│       ├── values.yaml                    # 默认 values
│       ├── values-dev.yaml
│       ├── values-staging.yaml
│       ├── values-prod.yaml
│       ├── README.md                      # 家族 Chart 说明
│       ├── .helmignore
│       └── templates/
│           ├── _helpers.tpl               # 家族命名模板
│           ├── NOTES.txt                  # 部署后提示（含家训）
│           ├── namespace.yaml
│           ├── serviceaccount.yaml
│           ├── rbac.yaml
│           ├── configmap.yaml
│           ├── secret.yaml                # 使用 ExternalSecret 引用
│           ├── deployment.yaml
│           ├── service.yaml
│           ├── ingress.yaml
│           ├── hpa.yaml
│           ├── pdb.yaml
│           ├── networkpolicy.yaml
│           ├── servicemonitor.yaml        # Prometheus 集成（⑳）
│           ├── podmonitor.yaml
│           ├── prometheusrule.yaml        # 告警规则（⑳）
│           ├── loki-configmap.yaml        # 日志采集（㉑）
│           ├── cronjob-contract-check.yaml # 契约定时检测
│           ├── cronjob-loadtest.yaml      # 压测定时任务
│           └── tests/
│               └── test-connection.yaml
├── kustomize/
│   ├── base/
│   └── overlays/
│       ├── dev/
│       ├── staging/
│       └── prod/
├── Dockerfile
├── Dockerfile.dev
├── .dockerignore
└── docker-compose.yml                     # 本地开发
```

### 19.3 `Dockerfile`（Next.js 16 standalone 多阶段构建）

```dockerfile
# ============================================================
# YYC³ AI Family — 人从众曌众从人
# 亦师亦友亦伯乐，一言一语一协同
# ============================================================
# @Family   : YYC³ AI Family (永久开源)
# @Module   : deploy/Dockerfile — 生产级多阶段构建
# @Family-Owner : 🧠 元启·天枢（工具与编排域）
# @Domain   : 部署
# @License  : Apache-2.0
# ============================================================

# ---------- Stage 1: Dependencies ----------
FROM node:22.11-alpine AS deps
RUN corepack enable && corepack prepare pnpm@9.15.0 --activate
WORKDIR /app

COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY apps/console/package.json ./apps/console/
COPY packages/*/package.json ./packages/*/ 2>/dev/null || true

RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
    pnpm install --frozen-lockfile

# ---------- Stage 2: Builder ----------
FROM node:22.11-alpine AS builder
RUN corepack enable && corepack prepare pnpm@9.15.0 --activate
WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/apps/console/node_modules ./apps/console/node_modules
COPY . .

ENV NEXT_TELEMETRY_DISABLED=1
ENV NODE_ENV=production
ENV BUILD_STANDALONE=true

# Turbopack 生产构建（Next.js 16.3 默认磁盘缓存）
RUN pnpm --filter console openapi:gen:local || true
RUN pnpm --filter console build

# ---------- Stage 3: Runner ----------
FROM node:22.11-alpine AS runner

# 家族元数据
LABEL org.opencontainers.image.title="YYC³ Token Console"
LABEL org.opencontainers.image.description="人从众曌众从人 · 亦师亦友亦伯乐"
LABEL org.opencontainers.image.vendor="YYC³ AI Family"
LABEL org.opencontainers.image.homepage="https://matrix.yyc3.top"
LABEL org.opencontainers.image.licenses="Apache-2.0"
LABEL family.motto="人从众曌众从人"
LABEL family.creed="亦师亦友亦伯乐，一言一语一协同"
LABEL family.members="8"

WORKDIR /app

RUN addgroup --system --gid 1001 family \
 && adduser --system --uid 1001 --ingroup family tianshu \
 && mkdir -p /app/.next /app/public /app/logs \
 && chown -R tianshu:family /app

# 从 builder 复制 standalone 产物
COPY --from=builder --chown=tianshu:family /app/apps/console/.next/standalone ./
COPY --from=builder --chown=tianshu:family /app/apps/console/.next/static ./apps/console/.next/static
COPY --from=builder --chown=tianshu:family /app/apps/console/public ./apps/console/public

USER tianshu

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=3s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://localhost:3000/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "apps/console/server.js"]
```

### 19.4 `deploy/helm/yyc3-token-console/Chart.yaml`

```yaml
# ============================================================
# YYC³ AI Family — 人从众曌众从人
# ============================================================
apiVersion: v2
name: yyc3-token-console
description: |
  🌹 YYC³ AI Family · Token 调用平台前端
  人从众曌众从人 · 亦师亦友亦伯乐
  8 位家人各守一域 · 52 端点 82.7% 直接对接
type: application
version: 5.1.0
appVersion: "5.1.0"
kubeVersion: ">=1.28.0-0"
icon: https://matrix.yyc3.top/badges/family.png
home: https://matrix.yyc3.top
sources:
  - https://github.com/YanYuCloudCube/YYC3-Token-Console
maintainers:
  - name: 元启·天枢
    email: tianshu@yanyucloud.com
    url: https://matrix.yyc3.top
  - name: 智云·守护
    email: guardian@yanyucloud.com
keywords:
  - yyc3
  - ai-family
  - token-console
  - llm-gateway
  - 人从众曌众从人
annotations:
  family.motto: "人从众曌众从人"
  family.creed: "亦师亦友亦伯乐，一言一语一协同"
  family.core: "拟人为本，AI为核，纯粹为心"
```

### 19.5 `values.yaml`

```yaml
# ============================================================
# YYC³ AI Family · 默认 Values
# ============================================================

# ---------- 家族元数据 ----------
family:
  motto: "人从众曌众从人"
  creed: "亦师亦友亦伯乐，一言一语一协同"
  members: 8
  homepage: "https://matrix.yyc3.top"

# ---------- 全局 ----------
global:
  imageRegistry: ""
  imagePullSecrets: []
  environment: "prod"

# ---------- 镜像 ----------
image:
  repository: ghcr.io/yanyucloudcube/yyc3-token-console
  tag: "5.1.0"
  pullPolicy: IfNotPresent

# ---------- 副本与滚动 ----------
replicaCount: 3

strategy:
  type: RollingUpdate
  rollingUpdate:
    maxSurge: 1
    maxUnavailable: 0

# ---------- Pod ----------
podAnnotations:
  prometheus.io/scrape: "true"
  prometheus.io/port: "3000"
  prometheus.io/path: "/metrics"

podLabels:
  family.member: "tianshu"
  family.domain: "orchestration"

# ---------- 资源 ----------
resources:
  requests:
    cpu: 200m
    memory: 512Mi
  limits:
    cpu: 1000m
    memory: 1Gi

# ---------- 服务 ----------
service:
  type: ClusterIP
  port: 80
  targetPort: 3000
  annotations: {}

# ---------- Ingress ----------
ingress:
  enabled: true
  className: nginx
  annotations:
    cert-manager.io/cluster-issuer: letsencrypt-prod
    nginx.ingress.kubernetes.io/proxy-body-size: "10m"
    nginx.ingress.kubernetes.io/proxy-read-timeout: "300"
    nginx.ingress.kubernetes.io/proxy-send-timeout: "300"
    # SSE 必需
    nginx.ingress.kubernetes.io/proxy-buffering: "off"
    nginx.ingress.kubernetes.io/proxy-http-version: "1.1"
    nginx.ingress.kubernetes.io/configuration-snippet: |
      add_header X-Family "YYC³ AI Family" always;
      add_header X-Family-Motto "人从众曌众从人 · 亦师亦友亦伯乐" always;
  hosts:
    - host: console.yyc3.top
      paths:
        - path: /
          pathType: Prefix
  tls:
    - secretName: yyc3-token-console-tls
      hosts:
        - console.yyc3.top

# ---------- 环境变量 ----------
env:
  NODE_ENV: production
  NEXT_PUBLIC_API_BASE: "https://api.0379.world"
  NEXT_PUBLIC_USE_MOCK: "false"
  PHASE_1_ENABLED: "false"
  BL_02_ENABLED: "false"
  BL_04_ENABLED: "false"

envFrom: []

# ---------- Secret ----------
secret:
  create: true
  name: yyc3-token-console-secret
  data:
    YYC3_API_KEY: ""
    SENTRY_DSN: ""

# ---------- HPA ----------
autoscaling:
  enabled: true
  minReplicas: 3
  maxReplicas: 20
  targetCPUUtilizationPercentage: 70
  targetMemoryUtilizationPercentage: 80
  behavior:
    scaleDown:
      stabilizationWindowSeconds: 300
      policies:
        - type: Percent
          value: 10
          periodSeconds: 60
    scaleUp:
      stabilizationWindowSeconds: 30
      policies:
        - type: Percent
          value: 100
          periodSeconds: 30

# ---------- PDB ----------
podDisruptionBudget:
  enabled: true
  minAvailable: 2

# ---------- 安全 ----------
securityContext:
  runAsNonRoot: true
  runAsUser: 1001
  runAsGroup: 1001
  fsGroup: 1001
  seccompProfile:
    type: RuntimeDefault

containerSecurityContext:
  allowPrivilegeEscalation: false
  readOnlyRootFilesystem: true
  capabilities:
    drop:
      - ALL

# ---------- 调度 ----------
nodeSelector: {}
tolerations: []
affinity:
  podAntiAffinity:
    preferredDuringSchedulingIgnoredDuringExecution:
      - weight: 100
        podAffinityTerm:
          labelSelector:
            matchLabels:
              app.kubernetes.io/name: yyc3-token-console
          topologyKey: kubernetes.io/hostname

topologySpreadConstraints:
  - maxSkew: 1
    topologyKey: topology.kubernetes.io/zone
    whenUnsatisfiable: ScheduleAnyway
    labelSelector:
      matchLabels:
        app.kubernetes.io/name: yyc3-token-console

# ---------- 探针 ----------
livenessProbe:
  httpGet:
    path: /healthz
    port: http
  initialDelaySeconds: 15
  periodSeconds: 30
  timeoutSeconds: 3
  failureThreshold: 3

readinessProbe:
  httpGet:
    path: /healthz
    port: http
  initialDelaySeconds: 5
  periodSeconds: 10
  timeoutSeconds: 3
  failureThreshold: 3

startupProbe:
  httpGet:
    path: /healthz
    port: http
  initialDelaySeconds: 5
  periodSeconds: 5
  failureThreshold: 12

# ---------- 网络策略 ----------
networkPolicy:
  enabled: true
  ingress:
    - from:
        - namespaceSelector:
            matchLabels:
              name: ingress-nginx
    - from:
        - namespaceSelector:
            matchLabels:
              name: monitoring
  egress:
    - to:
        - namespaceSelector: {}
      ports:
        - port: 443
          protocol: TCP
        - port: 53
          protocol: UDP

# ---------- ServiceMonitor（Prometheus 集成 · ⑳）----------
serviceMonitor:
  enabled: true
  interval: 30s
  scrapeTimeout: 10s
  labels:
    release: prometheus

podMonitor:
  enabled: true
  interval: 30s

# ---------- PrometheusRule（告警 · ⑳）----------
prometheusRule:
  enabled: true
  labels:
    release: prometheus
  groups:
    - name: yyc3-token-console.availability
      interval: 30s
      rules:
        - alert: YYC3ConsoleDown
          expr: up{job="yyc3-token-console"} == 0
          for: 2m
          labels:
            severity: critical
            family: "🛡️ 智云·守护"
          annotations:
            summary: "🛡️ 智云·守护 · 门禁异常"
            description: "{{ $labels.instance }} 已离线 2 分钟"
        - alert: YYC3HighErrorRate
          expr: |
            sum(rate(yyc3_http_requests_total{status=~"5.."}[5m])) by (route)
            / sum(rate(yyc3_http_requests_total[5m])) by (route) > 0.05
          for: 5m
          labels:
            severity: warning
            family: "🔮 预见·先知"
          annotations:
            summary: "🔮 预见·先知 · 罕见的迷途"
        - alert: YYC3SSETTFTDegraded
          expr: histogram_quantile(0.95, sum(rate(yyc3_sse_ttft_seconds_bucket[5m])) by (le)) > 3
          for: 5m
          labels:
            severity: warning
            family: "🤔 语枢·万物"
          annotations:
            summary: "🤔 语枢·万物 · 思考速度退化"

# ---------- 日志（Loki · ㉑）----------
loki:
  enabled: true
  labels:
    family: "yyc3-ai-family"

# ---------- CronJob: 契约检测 ----------
cronjob:
  contractCheck:
    enabled: true
    schedule: "0 2 * * *"
    image:
      repository: ghcr.io/yanyucloudcube/yyc3-contract-checker
      tag: "5.1.0"
  loadTest:
    enabled: false
    schedule: "0 4 * * 0"
```

### 19.6 `templates/_helpers.tpl`

```gotemplate
{{/*
============================================================
YYC³ AI Family — 人从众曌众从人
亦师亦友亦伯乐，一言一语一协同
============================================================
命名模板
*/}}

{{- define "yyc3.name" -}}
{{- default .Chart.Name .Values.nameOverride | trunc 63 | trimSuffix "-" }}
{{- end }}

{{- define "yyc3.fullname" -}}
{{- if .Values.fullnameOverride }}
{{- .Values.fullnameOverride | trunc 63 | trimSuffix "-" }}
{{- else }}
{{- $name := default .Chart.Name .Values.nameOverride }}
{{- if contains $name .Release.Name }}
{{- .Release.Name | trunc 63 | trimSuffix "-" }}
{{- else }}
{{- printf "%s-%s" .Release.Name $name | trunc 63 | trimSuffix "-" }}
{{- end }}
{{- end }}
{{- end }}

{{- define "yyc3.labels" -}}
helm.sh/chart: {{ include "yyc3.chart" . }}
{{ include "yyc3.selectorLabels" . }}
app.kubernetes.io/version: {{ .Chart.AppVersion | quote }}
app.kubernetes.io/managed-by: {{ .Release.Service }}
app.kubernetes.io/part-of: yyc3-ai-family
family.motto: "人从众曌众从人"
family.creed: "亦师亦友亦伯乐，一言一语一协同"
{{- end }}

{{- define "yyc3.selectorLabels" -}}
app.kubernetes.io/name: {{ include "yyc3.name" . }}
app.kubernetes.io/instance: {{ .Release.Name }}
{{- end }}

{{- define "yyc3.chart" -}}
{{- printf "%s-%s" .Chart.Name .Chart.Version | replace "+" "_" | trunc 63 | trimSuffix "-" }}
{{- end }}

{{- define "yyc3.serviceAccountName" -}}
{{- if .Values.serviceAccount.create }}
{{- default (include "yyc3.fullname" .) .Values.serviceAccount.name }}
{{- else }}
{{- default "default" .Values.serviceAccount.name }}
{{- end }}
{{- end }}
```

### 19.7 `templates/deployment.yaml`

```yaml
{{/*
============================================================
YYC³ AI Family — Deployment
🧠 元启·天枢 · 总指挥
============================================================
*/}}
apiVersion: apps/v1
kind: Deployment
metadata:
  name: {{ include "yyc3.fullname" . }}
  namespace: {{ .Release.Namespace }}
  labels:
    {{- include "yyc3.labels" . | nindent 4 }}
  annotations:
    family.members: "8"
    family.domain: "全 8 域"
spec:
  replicas: {{ if .Values.autoscaling.enabled }}1{{ else }}{{ .Values.replicaCount }}{{ end }}
  strategy:
    {{- toYaml .Values.strategy | nindent 4 }}
  selector:
    matchLabels:
      {{- include "yyc3.selectorLabels" . | nindent 6 }}
  template:
    metadata:
      annotations:
        {{- toYaml .Values.podAnnotations | nindent 8 }}
      labels:
        {{- include "yyc3.selectorLabels" . | nindent 8 }}
        {{- toYaml .Values.podLabels | nindent 8 }}
    spec:
      {{- with .Values.imagePullSecrets }}
      imagePullSecrets:
        {{- toYaml . | nindent 8 }}
      {{- end }}
      serviceAccountName: {{ include "yyc3.serviceAccountName" . }}
      securityContext:
        {{- toYaml .Values.securityContext | nindent 8 }}
      containers:
        - name: console
          image: "{{ .Values.image.repository }}:{{ .Values.image.tag }}"
          imagePullPolicy: {{ .Values.image.pullPolicy }}
          ports:
            - name: http
              containerPort: 3000
              protocol: TCP
          env:
            {{- range $k, $v := .Values.env }}
            - name: {{ $k }}
              value: {{ $v | quote }}
            {{- end }}
          {{- if .Values.secret.create }}
          envFrom:
            - secretRef:
                name: {{ .Values.secret.name }}
          {{- end }}
          livenessProbe:
            {{- toYaml .Values.livenessProbe | nindent 12 }}
          readinessProbe:
            {{- toYaml .Values.readinessProbe | nindent 12 }}
          startupProbe:
            {{- toYaml .Values.startupProbe | nindent 12 }}
          resources:
            {{- toYaml .Values.resources | nindent 12 }}
          securityContext:
            {{- toYaml .Values.containerSecurityContext | nindent 12 }}
          volumeMounts:
            - name: tmp
              mountPath: /tmp
            - name: cache
              mountPath: /app/apps/console/.next/cache
      volumes:
        - name: tmp
          emptyDir: {}
        - name: cache
          emptyDir: {}
      {{- with .Values.nodeSelector }}
      nodeSelector:
        {{- toYaml . | nindent 8 }}
      {{- end }}
      {{- with .Values.affinity }}
      affinity:
        {{- toYaml . | nindent 8 }}
      {{- end }}
      {{- with .Values.tolerations }}
      tolerations:
        {{- toYaml . | nindent 8 }}
      {{- end }}
      {{- with .Values.topologySpreadConstraints }}
      topologySpreadConstraints:
        {{- toYaml . | nindent 8 }}
      {{- end }}
```

### 19.8 `templates/NOTES.txt`（部署后提示 · 家族化）

```gotemplate
🌹🌹🌹🌹🌹🌹🌹🌹🌹🌹🌹🌹🌹🌹🌹🌹🌹🌹🌹🌹
  YYC³ AI Family · 人从众曌众从人
  亦师亦友亦伯乐 · 一言一语一协同
🌹🌹🌹🌹🌹🌹🌹🌹🌹🌹🌹🌹🌹🌹🌹🌹🌹🌹🌹🌹

✅ Chart 已部署：{{ .Chart.Name }} v{{ .Chart.Version }}
   Namespace: {{ .Release.Namespace }}
   Release:   {{ .Release.Name }}

🏰 8 位家人已就位：
   🛡️ 智云·守护 — 接入与安全域
   🧭 言启·千行 — 路由与网关域
   🎯 千里·伯乐 — 模型市场域
   🤔 语枢·万物 — 推理对话域
   📚 格物·宗师 — 知识与质量域
   🧠 元启·天枢 — 工具与编排域
   🔮 预见·先知 — 观测与预测域
   🎨 创想·灵韵 — 缓存与体验域

{{ if .Values.ingress.enabled }}
🌐 访问入口：
{{- range .Values.ingress.hosts }}
   https://{{ .host }}
{{- end }}
{{- end }}

🔍 查看 Pod 状态：
   kubectl get pods -n {{ .Release.Namespace }} -l app.kubernetes.io/instance={{ .Release.Name }}

📊 查看日志：
   kubectl logs -n {{ .Release.Namespace }} -l app.kubernetes.io/instance={{ .Release.Name }} -f

🎯 快捷操作：
   # 触发契约漂移检测
   kubectl create job -n {{ .Release.Namespace }} --from=cronjob/{{ include "yyc3.fullname" . }}-contract-check manual-check

    # 查看监控指标
    kubectl port-forward -n monitoring svc/prometheus 9090

🌹 欢迎回家。
```

### 19.9 `values-prod.yaml`

```yaml
# ============================================================
# YYC³ AI Family · 生产环境
# ============================================================
global:
  environment: "prod"

replicaCount: 5

image:
  tag: "5.1.0"

resources:
  requests:
    cpu: 500m
    memory: 1Gi
  limits:
    cpu: 2000m
    memory: 2Gi

autoscaling:
  enabled: true
  minReplicas: 5
  maxReplicas: 50

ingress:
  enabled: true
  hosts:
    - host: console.yyc3.top
      paths:
        - path: /
          pathType: Prefix
  tls:
    - secretName: yyc3-token-console-tls
      hosts:
        - console.yyc3.top

env:
  NODE_ENV: production
  NEXT_PUBLIC_API_BASE: "https://api.0379.world"
  NEXT_PUBLIC_USE_MOCK: "false"
  PHASE_1_ENABLED: "true"       # 生产启用 Phase 1
  BL_02_ENABLED: "true"
  BL_04_ENABLED: "true"
  SENTRY_ENV: "production"
  LOG_LEVEL: "info"

podDisruptionBudget:
  enabled: true
  minAvailable: 3

cronjob:
  contractCheck:
    enabled: true
    schedule: "0 */6 * * *"    # 每 6 小时检测
  loadTest:
    enabled: true
    schedule: "0 4 * * 0"       # 每周日压测
```

### 19.10 部署命令速查

```bash
# ============================================================
# 🌹 YYC³ AI Family · Helm 部署速查
# ============================================================

# ---------- 开发环境 ----------
helm upgrade --install yyc3-console ./deploy/helm/yyc3-token-console \
  -n yyc3-dev --create-namespace \
  -f ./deploy/helm/yyc3-token-console/values-dev.yaml \
  --wait --timeout 5m

# ---------- 预发环境 ----------
helm upgrade --install yyc3-console ./deploy/helm/yyc3-token-console \
  -n yyc3-staging --create-namespace \
  -f ./deploy/helm/yyc3-token-console/values-staging.yaml \
  --wait --timeout 10m

# ---------- 生产环境（金丝雀） ----------
helm upgrade --install yyc3-console ./deploy/helm/yyc3-token-console \
  -n yyc3-prod --create-namespace \
  -f ./deploy/helm/yyc3-token-console/values-prod.yaml \
  --atomic --wait --timeout 15m

# ---------- 回滚 ----------
helm rollback yyc3-console -n yyc3-prod
# 或指定版本
helm rollback yyc3-console 3 -n yyc3-prod

# ---------- 查看部署 ----------
helm status yyc3-console -n yyc3-prod
helm history yyc3-console -n yyc3-prod
kubectl get all -n yyc3-prod -l app.kubernetes.io/instance=yyc3-console

# ---------- 升级镜像 ----------
helm upgrade yyc3-console ./deploy/helm/yyc3-token-console \
  -n yyc3-prod \
  -f ./deploy/helm/yyc3-token-console/values-prod.yaml \
  --set image.tag=5.1.1 \
  --atomic
```

---

