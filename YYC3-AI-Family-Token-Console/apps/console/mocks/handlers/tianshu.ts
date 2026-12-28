/*
 * ============================================================
 * YYC³ AI Family — 人从众曌众从人
 * @Module : mocks/handlers/tianshu — 元启·天枢域（MCP 工具编排）
 * ============================================================
 */
import { http, HttpResponse } from "msw";

const BASE = "https://api.0379.world";

const MCP_TOOLS = [
  {
    name: "fs.list",
    category: "filesystem",
    description: "列出目录内容",
    schema: { path: "string" },
  },
  {
    name: "web.fetch",
    category: "web",
    description: "抓取网页并转 Markdown",
    schema: { url: "string", timeout_ms: "number?" },
  },
  {
    name: "gh.search_code",
    category: "github",
    description: "在 GitHub 仓库中搜索代码",
    schema: { repo: "string", query: "string" },
  },
  {
    name: "docker.ps",
    category: "docker",
    description: "列出运行中的容器",
    schema: {},
  },
  {
    name: "db.query",
    category: "database",
    description: "执行只读 SQL 查询",
    schema: { sql: "string", limit: "number?" },
  },
];

export const tianshuHandlers = [
  http.get(`${BASE}/v1/mcp/tools`, () => HttpResponse.json(MCP_TOOLS)),

  http.post(`${BASE}/v1/mcp/execute`, async ({ request }) => {
    const body = (await request.json()) as { tool: string };
    return HttpResponse.json({
      result: { tool: body.tool, ok: true, mock: true },
      latency_ms: 42,
      status: "success",
    });
  }),
];
