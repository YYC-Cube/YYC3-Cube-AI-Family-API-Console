/*
 * ============================================================
 * YYC³ AI Family — 人从众曌众从人
 * @Module : mocks/handlers/bole — 千里·伯乐域
 * ============================================================
 */
import { http, HttpResponse } from "msw";
import { MODELS } from "../fixtures/models";
import { MODEL_STATS } from "../fixtures/stats";

const BASE = "https://api.0379.world";

export const boleHandlers = [
  http.get(`${BASE}/v1/models`, () => HttpResponse.json(MODELS)),

  http.get(`${BASE}/v1/models/stats`, () => HttpResponse.json(MODEL_STATS)),

  http.get(`${BASE}/v1/model/type`, ({ request }) => {
    const url = new URL(request.url);
    const id = url.searchParams.get("id");
    return HttpResponse.json({ id, type: "chat" });
  }),
];
