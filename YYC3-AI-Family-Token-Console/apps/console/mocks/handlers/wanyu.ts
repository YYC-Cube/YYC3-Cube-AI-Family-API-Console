/*
 * ============================================================
 * YYC³ AI Family — 人从众曌众从人
 * @Module : mocks/handlers/wanyu — 语枢·万物域（含 SSE 模拟）
 * ============================================================
 * 严格遵循 v5.0 §1.3 SSE 协议：
 *   data: {json}\n\n 分隔
 *   data: [DONE]\n\n 结束
 *   首 chunk 含 _yyc3_upstream
 *   响应头 X-YYC3-Upstream / X-YYC3-Degraded
 */
import { http } from "msw";

const BASE = "https://api.0379.world";

const SAMPLE_REPLY =
  "语枢一启，万物皆明。这是一段模拟的流式回复，用于开发与测试阶段。";

export const wanyuHandlers = [
  http.post(`${BASE}/v1/chat/completions`, async ({ request }) => {
    const body = (await request.json()) as { stream?: boolean };
    const encoder = new TextEncoder();

    if (!body.stream) {
      return new Response(
        JSON.stringify({
          id: "chatcmpl-mock",
          choices: [
            {
              message: { role: "assistant", content: SAMPLE_REPLY },
              finish_reason: "stop",
            },
          ],
        }),
        { headers: { "Content-Type": "application/json" } },
      );
    }

    const stream = new ReadableStream({
      async start(controller) {
        const send = (payload: object) => {
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify(payload)}\n\n`),
          );
        };

        // 首 chunk 含 _yyc3_upstream
        send({
          id: "chatcmpl-mock",
          _yyc3_upstream: "openai-primary",
          choices: [{ delta: { role: "assistant" }, index: 0 }],
        });

        // 逐字流式
        for (const ch of SAMPLE_REPLY) {
          send({
            id: "chatcmpl-mock",
            choices: [{ delta: { content: ch }, index: 0 }],
          });
          await new Promise((r) => setTimeout(r, 40));
        }

        controller.enqueue(encoder.encode("data: [DONE]\n\n"));
        controller.close();
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        "X-YYC3-Upstream": "openai-primary",
      },
    });
  }),
];
