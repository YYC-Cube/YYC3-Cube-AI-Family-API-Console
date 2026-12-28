/*
 * ============================================================
 * YYC³ AI Family — 人从众曌众从人
 * @Module : mocks/handlers/qianhang — 言启·千行域
 * ============================================================
 */
import { http, HttpResponse } from "msw";
import { ROUTER_NODES } from "../fixtures/router";

const BASE = "https://api.0379.world";

export const qianhangHandlers = [
  http.get(`${BASE}/v1/router/stats`, () =>
    HttpResponse.json({ nodes: ROUTER_NODES }),
  ),
  http.get(`${BASE}/v1/router/health`, () =>
    HttpResponse.json({ nodes: ROUTER_NODES }),
  ),
];
