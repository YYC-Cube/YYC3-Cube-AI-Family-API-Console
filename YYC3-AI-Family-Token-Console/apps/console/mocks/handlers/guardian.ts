/*
 * ============================================================
 * YYC³ AI Family — 人从众曌众从人
 * @Module : mocks/handlers/guardian — 智云·守护域
 * ============================================================
 */
import { http, HttpResponse } from "msw";

const BASE = "https://api.0379.world";

export const guardianHandlers = [
  http.get(`${BASE}/healthz`, () => HttpResponse.json({ status: "ok" })),
  http.get(`${BASE}/v1/ping`, () => HttpResponse.json({ status: "ok" })),
  http.get(`${BASE}/docs`, () =>
    HttpResponse.html("<html><body>Swagger UI (mock)</body></html>"),
  ),
  http.get(`${BASE}/openapi.json`, () =>
    HttpResponse.json({ openapi: "3.1.0", paths: {} }),
  ),
];
