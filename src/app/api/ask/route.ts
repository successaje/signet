import { createOpenAI } from "@ai-sdk/openai";
import { streamText } from "ai";
import { analyze, UserError } from "@/lib/analyze";
import { isChainKey, type ChainKey } from "@/lib/chains";
import { classify, defaultQuestion } from "@/lib/classify";
import { SAMPLES } from "@/lib/demo/samples";
import type { AnyCase } from "@/lib/facts";
import { SYSTEM_PROMPT, userMessage } from "@/lib/prompt";

export const runtime = "nodejs";
export const maxDuration = 60;

const MODEL = process.env.SIGNET_MODEL || "google/gemini-4-hydrogen-free";

type Event =
  | { t: "subject"; kind: string; label: string; question: string }
  | { t: "stage"; text: string }
  | { t: "case"; case: AnyCase }
  | { t: "delta"; text: string }
  | { t: "done"; mode: "live" | "replay"; model?: string }
  | { t: "error"; message: string; stage: "analyze" | "layout" };

/**
 * One question in, one stream out (NDJSON): what Signet recognised, each analysis stage as it
 * runs, the computed case, then the model's OpenUI Lang as it streams.
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { input?: string; question?: string; chain?: string; case?: AnyCase; sample?: string };
  const chain: ChainKey = isChainKey(body.chain) ? body.chain : "ethereum";

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const enc = new TextEncoder();
      const send = (e: Event) => controller.enqueue(enc.encode(`${JSON.stringify(e)}\n`));
      try {
        // 1. Facts: from a sample, from the case the browser already holds (follow-ups), or fresh from the chain.
        let c: AnyCase;
        let question = body.question?.trim() ?? "";
        const sample = body.sample ? SAMPLES.find((s) => s.id === body.sample) : undefined;
        if (sample) {
          question ||= sample.question;
          send({ t: "subject", kind: sample.kind, label: sample.label, question });
          for (const s of sample.stages) {
            send({ t: "stage", text: s });
            await sleep(260);
          }
          c = { ...structuredClone(sample.case), id: Math.random().toString(36).slice(2, 10) } as AnyCase;
        } else if (body.case?.id) {
          c = body.case;
          send({ t: "subject", kind: c.kind, label: "Same case", question });
        } else {
          const subject = classify(body.input ?? "", chain);
          question ||= defaultQuestion(subject);
          send({ t: "subject", kind: subject.kind, label: describe(subject), question });
          try {
            c = await analyze(subject, chain, (text) => send({ t: "stage", text }));
          } catch (error) {
            send({ t: "error", stage: "analyze", message: friendly(error) });
            controller.close();
            return;
          }
        }
        send({ t: "case", case: c });

        // 2. Layout: the model writes OpenUI Lang bound to the case. Without a key, replay the sample's recorded program.
        const key = process.env.THESYS_API_KEY;
        if (!key) {
          const program = sample?.program;
          if (!program) {
            send({ t: "error", stage: "layout", message: "Live answers need THESYS_API_KEY. The samples work without one." });
            controller.close();
            return;
          }
          for (const chunk of chunks(program.replaceAll("__ID__", c.id))) {
            send({ t: "delta", text: chunk });
            await sleep(18);
          }
          send({ t: "done", mode: "replay" });
          controller.close();
          return;
        }

        send({ t: "stage", text: "Choosing the right screen" });
        const gateway = createOpenAI({ baseURL: "https://api.thesys.dev/v1", apiKey: key });
        const result = streamText({
          model: gateway.chat(MODEL),
          system: SYSTEM_PROMPT,
          prompt: userMessage(question, c),
          maxRetries: 0,
          abortSignal: req.signal,
        });
        let wrote = false;
        for await (const part of result.fullStream) {
          if (part.type === "text-delta") {
            wrote = true;
            send({ t: "delta", text: part.text });
          } else if (part.type === "error") {
            throw part.error;
          }
        }
        if (!wrote && sample?.program) {
          for (const chunk of chunks(sample.program.replaceAll("__ID__", c.id))) send({ t: "delta", text: chunk });
          send({ t: "done", mode: "replay" });
        } else send({ t: "done", mode: "live", model: MODEL });
      } catch (error) {
        send({ t: "error", stage: "layout", message: friendly(error) });
      }
      controller.close();
    },
  });

  return new Response(stream, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" } });
}

function describe(subject: ReturnType<typeof classify>): string {
  switch (subject.kind) {
    case "address":
      return "Wallet";
    case "ens":
      return subject.name;
    case "tx":
      return "Transaction";
    case "typed-data":
      return `${subject.data.primaryType} signature`;
    case "tx-request":
      return "Transaction request";
    case "message":
      return "Message signature";
    default:
      return "Unrecognised input";
  }
}

function friendly(error: unknown): string {
  if (error instanceof UserError) return error.message;
  const e = error as { message?: string; responseBody?: string; data?: { error?: { message?: string } } };
  const gateway = e?.data?.error?.message ?? tryMessage(e?.responseBody);
  if (gateway) return gateway;
  const msg = e?.message ?? String(error);
  if (/not be found|could not be found/i.test(msg)) return "Signet couldn't find that on the selected chain.";
  return msg.length > 220 ? `${msg.slice(0, 220)}…` : msg;
}

function tryMessage(body?: string) {
  try {
    return body ? (JSON.parse(body) as { error?: { message?: string } }).error?.message : undefined;
  } catch {
    return undefined;
  }
}

function* chunks(text: string, size = 24) {
  for (let i = 0; i < text.length; i += size) yield text.slice(i, i + size);
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
