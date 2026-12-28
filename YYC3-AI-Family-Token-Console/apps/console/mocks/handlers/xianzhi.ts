/*
 * ============================================================
 * YYC³ AI Family — 人从众曌众从人
 * @Module : mocks/handlers/xianzhi — 预见·先知域
 * ============================================================
 */
import { http, HttpResponse } from "msw";
import { HEALTH } from "../fixtures/health";
import { ERRORS } from "../fixtures/errors";

const BASE = "https://api.0379.world";

export const xianzhiHandlers = [
  http.get(`${BASE}/v1/models/summary`, () =>
    HttpResponse.json({
      total_requests: 12847,
      total_tokens: 2207400,
      cost_usd: 0, // ⚠️ 与后端一致：BL-02 未完成前恒为 0
    }),
  ),

  http.get(`${BASE}/v1/models/errors`, () => HttpResponse.json(ERRORS)),

  http.get(`${BASE}/health`, () => HttpResponse.json(HEALTH)),
  http.get(`${BASE}/healthz`, () => HttpResponse.json({ status: "ok" })),
  http.get(`${BASE}/v1/ping`, () => HttpResponse.json({ status: "ok" })),
  http.get(`${BASE}/v1/versions`, () =>
    HttpResponse.json({ version: "2.0.0", family: "YYC³ AI Family" }),
  ),
];
