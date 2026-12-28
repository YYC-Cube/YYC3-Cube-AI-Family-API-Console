/*
 * ============================================================
 * YYC³ AI Family — 人从众曌众从人
 * @Module : mocks/handlers/zongshi — 格物·宗师域（RAG / 知识库）
 * ============================================================
 */
import { http, HttpResponse } from "msw";
import { KBS, DOCUMENTS, SEARCH_HITS } from "../fixtures/kb";

const BASE = "https://api.0379.world";

export const zongshiHandlers = [
  http.get(`${BASE}/v1/knowledge-bases`, () => HttpResponse.json(KBS)),

  http.get(`${BASE}/v1/documents`, ({ request }) => {
    const kbId = new URL(request.url).searchParams.get("kb_id");
    return HttpResponse.json(
      DOCUMENTS.filter((d) => !kbId || d.kb_id === kbId),
    );
  }),

  http.post(`${BASE}/v1/rag/search`, async () =>
    HttpResponse.json(SEARCH_HITS),
  ),

  http.post(`${BASE}/v1/rag/ask`, async () =>
    HttpResponse.json({
      answer:
        "据家族宪章记载：人从众曌众从人——个体服从协作，协作成就个体。（格物·宗师 mock 回答）",
      citations: SEARCH_HITS,
    }),
  ),
];
