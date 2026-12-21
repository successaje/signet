import { analyze, UserError } from "@/lib/analyze";
import { isChainKey, type ChainKey } from "@/lib/chains";
import { classify } from "@/lib/classify";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * Facts only, as one JSON response: the same decoder the app uses, with no model and no stream.
 * For wallets, bots and backends that want a verdict before a user signs.
 *
 * POST { input: string, chain?: "ethereum" | "base" | "arbitrum" | "optimism" | "polygon" }
 * → 200 { level, headline, flags, case } · 400 { error } for input Signet can't read · 502 { error } when the chain read fails
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { input?: unknown; chain?: string };
  if (typeof body.input !== "string" || !body.input.trim())
    return Response.json({ error: "Send { input } with a wallet, transaction hash or signature request." }, { status: 400 });
  const chain: ChainKey = isChainKey(body.chain) ? body.chain : "ethereum";
  try {
    const c = await analyze(classify(body.input, chain), chain, () => {});
    return Response.json({ level: c.summary.level, headline: c.summary.headline, flags: c.flags, case: c });
  } catch (error) {
    if (error instanceof UserError) return Response.json({ error: error.message }, { status: 400 });
    return Response.json({ error: "Signet couldn't read the chain just now. Try again in a moment." }, { status: 502 });
  }
}
