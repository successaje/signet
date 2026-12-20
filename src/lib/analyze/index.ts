import type { Address } from "viem";
import { isChainKey, type ChainKey } from "../chains";
import type { Subject } from "../classify";
import type { AnyCase } from "../facts";
import { client } from "../rpc";
import { analyzeApprovals } from "./approvals";
import { delegateOf } from "./common";
import { analyzeMessage, analyzeTxRequest, analyzeTypedData } from "./sign";
import { analyzeTx } from "./tx";

export type Stage = (text: string) => void;

/** Runs the right analyzer for what was pasted. All numbers in the result come from here. */
export async function analyze(subject: Subject, fallbackChain: ChainKey, stage: Stage): Promise<AnyCase> {
  const chain: ChainKey = "chain" in subject && isChainKey(subject.chain) ? subject.chain : fallbackChain;
  switch (subject.kind) {
    case "ens": {
      stage(`Resolving ${subject.name}`);
      const address = await client("ethereum").getEnsAddress({ name: subject.name });
      if (!address) throw new UserError(`${subject.name} doesn't resolve to an address.`);
      const result = await analyzeApprovals(address, chain, stage);
      result.owner.name = subject.name;
      result.owner.label = subject.name;
      return result;
    }
    case "address": {
      const code = await client(chain).getCode({ address: subject.address as Address }).catch(() => undefined);
      if (code && code !== "0x" && !delegateOf(code))
        throw new UserError("That's a contract, not a wallet. Paste a wallet address, a transaction hash, or a signature request.");
      return analyzeApprovals(subject.address, chain, stage);
    }
    case "tx":
      return findTx(subject.hash, chain, "chain" in subject && Boolean(subject.chain), stage);
    case "typed-data":
      return analyzeTypedData(subject.data, chain, subject.signer, stage);
    case "tx-request":
      return analyzeTxRequest(subject.request, chain, stage);
    case "message":
      return analyzeMessage(subject.message, chain, subject.signer);
    default:
      throw new UserError(subject.reason);
  }
}

/** A tx hash doesn't say its chain: try the selected chain first, then the others. */
async function findTx(hash: string, chain: ChainKey, pinned: boolean, stage: Stage) {
  const order: ChainKey[] = pinned ? [chain] : [chain, ...(["ethereum", "base", "arbitrum", "optimism", "polygon"] as ChainKey[]).filter((c) => c !== chain)];
  for (const c of order) {
    const found = await client(c)
      .getTransactionReceipt({ hash: hash as `0x${string}` })
      .then(() => true)
      .catch(() => false);
    if (found) return analyzeTx(hash, c, undefined, stage);
    if (order.length > 1) stage(`Not on ${c}, checking the next chain`);
  }
  throw new UserError("Signet couldn't find that transaction on Ethereum, Base, Arbitrum, Optimism or Polygon.");
}

export class UserError extends Error {}
