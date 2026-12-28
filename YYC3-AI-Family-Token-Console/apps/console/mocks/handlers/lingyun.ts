/*
 * ============================================================
 * YYC³ AI Family — 人从众曌众从人
 * @Module : mocks/handlers/lingyun — 创想·灵韵域（语义缓存）
 * ============================================================
 */
import { http, HttpResponse } from "msw";

const BASE = "https://api.0379.world";

export const lingyunHandlers = [
  http.get(`${BASE}/v1/cache/stats`, () =>
    HttpResponse.json({
      hit_rate: 0.68,
      entries: 1284,
      ttl_seconds: 3600,
    }),
  ),

  http.post(`${BASE}/v1/cache/invalidate/:model`, ({ params }) =>
    HttpResponse.json({
      invalidated: true,
      model: params.model,
    }),
  ),

  http.delete(`${BASE}/v1/cache/all`, () =>
    HttpResponse.json({ cleared: true }),
  ),
];
