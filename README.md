<p align="center">
  <img src="src/app/icon.svg" width="72" alt="" />
</p>

<h1 align="center">Signet</h1>

<p align="center"><b>Know what you're signing.</b><br/>
Paste a wallet, a transaction or a signature request. Get back a working screen, not a paragraph.</p>

<p align="center"><a href="https://signet-peach-nine.vercel.app"><b>Try it live → signet-peach-nine.vercel.app</b></a></p>

> **Buildathon note:** the version entered before submissions closed (Dec 20) is tagged [`submission`](https://github.com/successaje/signet/tree/submission), and the demo video shows that version. Built since, on `main` and the live site: Safe, EIP-7702 and lookalike-address decoding, the `/api/check` endpoint, and the [real losses](#real-losses-and-what-signet-would-have-done) table. [See every change since the submission.](https://github.com/successaje/signet/compare/submission...main)

<p align="center">
  <img src="docs/screens/landing.jpg" alt="Signet landing page" width="880" />
</p>

---

## Why this matters

**About 741 million people owned crypto in 2025**, up from 659 million a year earlier ([Crypto.com](https://crypto.com/us/company-news/global-cryptocurrency-ownership-reaches-741-million-in-2025)). That's about one person in eleven on Earth. Real money moves onchain too: stablecoin payments reached about **$390 billion** in 2025, most of it businesses paying each other ([McKinsey](https://www.mckinsey.com/featured-insights/week-in-charts/stablecoins-find-their-niche)).

Every one of those people eventually sees the same thing: a wallet popup full of hex, asking them to sign.

That popup is where people get robbed. Wallet-drainer phishing took **$494 million from about 332,000 people in 2024**, and another **$84 million from 106,106 people in 2025** ([Scam Sniffer](https://drops.scamsniffer.io/scam-sniffer-2025-crypto-phishing-losses-fall-83-to-84-million/)). In the worst single case of 2025, **one Permit signature drained $6.5 million**. Across all theft, Chainalysis counted **158,000 compromises of personal wallets in 2025**, hitting at least 80,000 people ([The Block](https://www.theblock.co/post/382477/crypto-hack-2025-chainalysis)).

Drainer victims don't hand over a password. They click "Sign" on something they can't read. The wallet showed them the raw request and trusted them to decode it.

If this is how the next billion people will hold and spend money, then reading a signature can't be an expert skill. **Everyone should be able to see what they're agreeing to before they agree.** That's what Signet is for.

## How it stays honest

A wallet drain usually starts with one signature that looked harmless. The tools that explain them are either raw decoders (accurate, unreadable) or chatbots (readable, and sometimes confidently wrong about the numbers). A safety tool that makes up a number is worse than none.

Signet splits the job:

- **Code computes every fact.** Allowances, balances, decoded logs, EIP-712 fields and prices come from chain reads and [Monid](https://monid.ai).
- **The model only picks the screen.** It writes a few lines of [OpenUI Lang](https://www.openui.com) in which every value is a reference into those facts. It can arrange them. It can't make them up.
- **You act in your own wallet.** Revoke buttons send calldata built by code to your wallet for review. Signet never holds keys.

## How Signet compares

Good tools already exist for parts of this. Each one answers one kind of question, for one kind of user:

| | Signet | Wallet simulation (e.g. Rabby) | Revoke.cash | Block explorers (e.g. Etherscan) |
| --- | --- | --- | --- | --- |
| Explains a signature request before you sign | ✅ permission slip with worst case | ✅ inside that wallet | — | — |
| Lists your live approvals, with revoke | ✅ ranked by value at risk | ✅ inside that wallet | ✅ | — |
| Explains a past transaction | ✅ flow diagram and net balance changes | history for that wallet | — | raw: transfers and internal calls listed separately |
| Install or switch wallet needed | no: paste into a web page | yes | no | no |
| Plain-language answer to your own question | ✅ with follow-ups | — | — | — |

What's different about Signet:

- **One place for all three questions.** A wallet, a transaction or a signature request goes into the same box. You don't need to know which tool handles which.
- **It answers with a screen, not a log.** Signet chooses the layout for the question (a table with revoke buttons, a flow diagram or a permission slip) instead of showing every answer the same way.
- **It works with any wallet.** It doesn't replace your wallet or need an extension. Paste in what your wallet showed you, then sign or revoke in the wallet you already use.
- **A model writes the answer, but can't change the numbers.** Unlike asking a chatbot, every value on the screen is computed by code and checked; the model only arranges it.

Where the others are better: a wallet like Rabby warns you automatically at the moment you sign, without any copying and pasting. Revoke.cash covers far more chains than Signet's five. Signet suits the moment you stop and ask "wait, what is this?", and sharing that answer with someone who isn't an expert.

## Real losses, and what Signet would have done

These are real incidents from the last three years. For each one, this says whether Signet would have caught it today, and what it still can't do. Claiming Signet stops everything would make it one more tool you can't trust.

| What happened | Loss | How it worked | Signet today |
| --- | --- | --- | --- |
| A wallet signed a phishing **permit** for its spWETH, Sept 2024 ([Cointelegraph](https://cointelegraph.com/news/user-loses-32-million-sp-weth-sophisticated-phishing-attack), [The Block](https://www.theblock.co/news/regulation/2024-09-28-crypto-whale-loses-over-32-million-in-apparent-phishing-attack-318574)) | $32.4M | One off-chain permit signature let the attacker pull all 12,083 spWETH. No transaction, no gas, nothing for a wallet to simulate. | **Caught.** Signet decodes the permit, names the spender and shows the worst case. A plain-wallet or Monid-flagged spender gets a **Don't sign** stamp; an unrecognised contract gets an "unlimited access" warning. |
| The largest phishing theft of 2025, also a **permit** ([Scam Sniffer](https://drops.scamsniffer.io/scam-sniffer-2025-crypto-phishing-losses-fall-83-to-84-million/)) | $6.5M | Same pattern. Permit and Permit2 signatures caused 38% of 2025's large phishing losses. | **Caught**, as above, for EIP-2612, DAI and Permit2 single and batch permits. |
| A user signed an **EIP-7702 batch** that delegated their wallet and moved their tokens, Aug 2025 ([Cryptopolitan](https://www.cryptopolitan.com/eip-7702-user-loses-1-54m-phishing-attack/), [CoinCentral](https://coincentral.com/crypto-investor-hit-by-1-54m-loss-in-phishing-scam-using-eip-7702/)) | $1.54M | One prompt bundled several transfers and approvals through MetaMask's 7702 delegator. | **Caught.** Signet decodes a `wallet_sendCalls` batch call by call, so the hidden transfers and approvals show up line by line, with a flag that several actions sit behind one confirmation. A spender that is a plain wallet still gets **Don't sign**. An authorization that points the wallet at unknown code is stamped **Don't sign** too. |
| **Bybit**'s cold-wallet signers approved a transfer that was really a delegatecall, Feb 2025 ([NCC Group](https://www.nccgroup.com/research/in-depth-technical-analysis-of-the-bybit-hack/), [Blockaid](https://blockaid.io/blog/the-15b-bybit-hack-explained-a-technical-breakdown)) | ~$1.5B | Injected JavaScript in the Safe web app showed a normal transfer while the hardware wallets signed a delegatecall that replaced the Safe's logic. | **Caught.** Signet decodes the SafeTx itself instead of trusting the page that built it. Bybit's payload, a delegatecall to an unknown contract, gets **Don't sign: this hands the Safe to 0x9622…7242**. The catch: a signer has to check the request on a device the attacker doesn't control. |
| **Radiant Capital** signers approved an ownership transfer through malware, Oct 2024 ([Radiant post-mortem](https://medium.com/@RadiantCapital/radiant-post-mortem-fecd6cd38081), [Halborn](https://www.halborn.com/blog/post/explained-the-radiant-capital-hack-october-2024)) | ~$50M | Malware showed real transactions in the Safe UI and swapped in `transferOwnership` for the hardware wallets to blind-sign. | **Warned.** A Safe call to `transferOwnership` reads *Hands control of X to Y*, with a caution flag to check the new owner address. Signet can't know whether an ownership change was planned, so it warns instead of blocking. Same catch as Bybit: check it on a clean device. |
| A trader copied a **lookalike address** from their history and sent 1,155 WBTC to it, May 2024 ([CoinDesk](https://www.coindesk.com/business/2024/05/03/exploiter-steals-68m-worth-of-crypto-through-address-poisoning)) | $68M | Address poisoning: the attacker sent a tiny transfer from an address with the same first and last characters as a real one. | **Caught, with a limit.** Signet compares every recipient with the sender's own address and the addresses in their last 300 transactions. A recipient whose ends match a known address on seven or more characters, or one that has only ever sent you dust, gets **Don't send: 0x… only looks like an address you know**. The limit: if the real address is older than those 300 transactions, only the dust signal is left. |
| A developer with years in crypto woke to an empty wallet, Dec 2026 ([post on X](https://x.com/aniketsahu_115/status/2134345509943030239)) | ~$3,200 | Their USDC was swapped to ETH, then 2.08 ETH sent out, all within 3 minutes. They signed nothing: the key itself had leaked. | **Can't prevent.** Nothing asks you to sign when someone has your key. After the fact, Signet reads the drain tx as *Sent 2.0802 ETH to 0x7d3f…*, flags the unknown recipient, and says to move what's left to a new wallet. |

What this table shows:

- **Signature phishing is the part Signet stops now.** It is also the most common kind of drain: 106,106 people lost $84M to it in 2025 alone ([Scam Sniffer](https://drops.scamsniffer.io/scam-sniffer-2025-crypto-phishing-losses-fall-83-to-84-million/)).
- **The largest losses came from screens that lied.** At Bybit and Radiant, the interface showed one transaction and the device signed another. A second, independent decoder is exactly the defence, and Signet now decodes Safe transactions for that reason.
- **Some losses have nothing to sign.** A leaked key or seed phrase can't be fixed by reading prompts. The honest help there is fast, plain answers about what happened.

Every case above that involves a signature is now covered. What's left is depth: a longer history for the lookalike check, reading delegation caveats, and more chains.

## Three questions, three screens

| What have I approved? | What happened in this tx? | What am I about to sign? |
| --- | --- | --- |
| <img src="docs/screens/approvals.jpg" alt="Approvals table with revoke buttons" /> | <img src="docs/screens/tx-flow.jpg" alt="Token flow diagram" /> | <img src="docs/screens/sign.jpg" alt="Permission slip with a Do Not Sign stamp" /> |
| Every live approval with value at risk, a risk score, the reasons, and a **real Revoke button** per row. | Every token movement decoded from the logs and drawn as a **flow diagram**, plus balance changes and the receipt. | What a signature really grants, as a **permission slip**: who, what, until when, and the worst case if you sign. |

Each answer ends with follow-up questions. Asking one keeps the same facts and builds a new screen for that question.

## The model's whole job, in about 200 tokens

<img src="docs/screens/openui-lang.jpg" alt="The OpenUI Lang the model wrote" width="880" />

The **OpenUI Lang** tab on every answer shows exactly what the model wrote. `c` is a `Query` that the browser resolves from facts it already holds, so the model never sees a value it could copy wrong. As a second check, any number in the model's prose that the code didn't compute is marked on screen as unverified.

## What it understands

- **Wallets:** an address, an ENS name, or an explorer link. Approvals are found from the wallet's history through Monid · Surf, plus a sweep of common tokens against known spenders. Current allowances are then read live in one multicall: ERC-20, NFT `setApprovalForAll`, and Permit2 (with expiry).
- **Transactions:** a hash or an explorer link, on Ethereum, Base, Arbitrum, Optimism or Polygon. It decodes ERC-20, 721 and 1155 transfers, approvals, and WETH wrap/unwrap. ETH that contracts pay out inside a transaction (a router settling a swap, a refund) is read from a call trace, since it leaves no log. Liquidity pools are named by their token pair, and a wallet that trades through its own contract gets that contract's balances, clearly marked.
- **Signature requests:** raw EIP-712 JSON, `eth_signTypedData_v4` envelopes, `eth_sendTransaction` requests and `personal_sign` messages. It recognises EIP-2612 and DAI permits, Permit2 single and batch permits, Seaport listings that pay you nothing, blind hash signing, and SIWE.
- **EIP-7702 and batches:** `wallet_sendCalls` (EIP-5792) batches, type-4 transactions with an `authorizationList`, a smart account's own ERC-7579 `execute`, and MetaMask Delegation signatures. Every call in a batch is decoded. An authorization to unknown code, a delegatecall from the account, and a delegation with no caveats are each stamped **Don't sign**; an authorization valid on every chain (chain ID 0) is flagged.
- **Lookalike recipients:** every recipient of a transfer request, and every wallet a past transaction paid, is compared with the sender's own address and their last 300 transactions (Monid · Surf). Matching ends on five or more characters raise a warning. Seven or more, or a lookalike that has only ever sent dust, get **Don't send**. Without a Monid key it compares with the sender's own address only, and says so.
- **Safe multisig:** a `SafeTx` signature or an `execTransaction` call is decoded down to the call the Safe itself would make. A delegatecall to anything but Safe's MultiSend is stamped **Don't sign**. MultiSend batches are unpacked call by call. Owner, threshold, module, guard and fallback-handler changes, ownership transfers and proxy upgrades each get a plain headline.

## Where Monid fits

Monid is the data layer for everything the chain alone can't answer cheaply:

| Need | Monid tool | Used for |
| --- | --- | --- |
| Which approvals ever happened | `surf /wallet/history` | Finding approval transactions without a full log scan |
| Who an address is | `surf /wallet/labels/batch` | Naming spenders and counterparties |
| What a transaction touched | `surf /onchain/tx` | Labels for every address in a transaction |
| What tokens are worth | `defillama /free/prices/current/{coins}` | Value at risk, balance changes, worst cases |

Every answer has a **Receipts** tab listing each Monid run and RPC read, with its time and cost. A full wallet scan costs about $0.024 in Monid credits.

## Use Signet in your own app

The decoder doesn't need the Signet web page. Anything that can send an HTTP request can ask for a verdict before a user signs: a wallet, a browser extension, a Discord or Telegram support bot, a backend that queues payouts.

### `POST /api/check`: the verdict as JSON

Facts only, with no model in the loop, so it answers faster than the app. Send what you would paste into Signet: a wallet, ENS name, transaction hash, explorer link, signature request, `wallet_sendCalls` batch or Safe transaction.

```bash
curl -s https://signet-peach-nine.vercel.app/api/check \
  -H 'content-type: application/json' \
  -d '{"input": "0x229790b8895f36e3bc878d421162b2e6d2ae95d5fe82f687d599813e6b29f7f4"}'
```

```jsonc
{
  "level": "caution",                            // "safe" | "caution" | "danger"
  "headline": "Sent 2.0802 ETH to 0x7d3f…6c9E",
  "flags": [
    { "severity": "warn", "title": "Sent to an unknown wallet", "detail": "…" },
    { "severity": "info", "title": "The sender is a 7702 smart account", "detail": "…" }
  ],
  "case": { /* every computed fact: parties, balance changes, permissions, receipts */ }
}
```

A signature request goes in as a string, the same JSON a wallet receives:

```ts
// Before showing "Sign" for an eth_signTypedData_v4 request
const res = await fetch("https://signet-peach-nine.vercel.app/api/check", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ input: JSON.stringify(typedData), chain: "ethereum" }),
});
const { level, headline, flags, error } = await res.json();
if (level === "danger") showBlockingWarning(headline, flags); // e.g. "Don't sign: 0x9a1d…6e11 could take all your USDC"
```

Errors come back as `{ error }`: status 400 for input Signet can't read, 502 when a chain read fails. `chain` is optional: `ethereum` (the default), `base`, `arbitrum`, `optimism` or `polygon`.

### `POST /api/ask`: the full screen

The app's own endpoint streams NDJSON: what Signet recognised, each analysis stage, the computed `case`, then the model's OpenUI Lang for the screen. Use it to show Signet's answer inside your product. Body: `{ input, question?, chain? }`.

### Ways to plug it in

- **Wallets and extensions:** call `/api/check` on every signature request and put the headline above the Sign button. Hold the button on `danger`.
- **Support bots:** when someone pastes a tx hash and asks "was I drained?", reply with the headline and flags.
- **Multisig signers and treasury tools:** send each `SafeTx` to `/api/check` before an owner signs it. This gives a second decoder that doesn't trust the page that built the request, which is what failed at Bybit and Radiant.
- **People:** share a check as a link, e.g. [`/?sample=drainer`](https://signet-peach-nine.vercel.app/?sample=drainer) or `/?input=<tx hash or wallet>`. It opens straight into the answer.

Notes:

- The hosted endpoint is a demo and spends this project's Monid credits. For real traffic, [run your own copy](#run-it): `/api/check` needs no OpenUI key, and Monid adds labels, history and prices.
- It doesn't send CORS headers, so call it from a server, a bot or an extension, not from another site's page.
- The decoder lives in `src/lib/analyze` as plain TypeScript on viem, with no React. It isn't published to npm yet; until then, copy it or call the endpoint.

## Run it

```bash
git clone https://github.com/successaje/signet && cd signet
npm install
npm run generate:apiKey   # signs in to OpenUI and writes THESYS_API_KEY to .env.local
```

Add your Monid key to `.env.local`:

```bash
MONID_API_KEY=...          # from https://monid.ai
```

Then start it:

```bash
npm run dev
```

The three samples also work with no keys at all: they replay a recorded layout and are labelled as sample data.

| Variable | Required | Purpose |
| --- | --- | --- |
| `THESYS_API_KEY` | For live layouts | OpenUI Gateway, server-side only |
| `MONID_API_KEY` | Recommended | Wallet history, labels and prices. Without it, approval discovery falls back to known tokens and spenders, and prices come from DefiLlama directly |
| `SIGNET_MODEL` | No | Gateway model. Defaults to `google/gemini-4-hydrogen-free` ([pricing](https://www.openui.com/docs/gateway/pricing-credits)) |
| `SIGNET_RPC_ETHEREUM` and siblings | No | Your own RPC per chain, instead of public endpoints |

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Generates the OpenUI spec and starts Next.js |
| `npm run build` | Same, for production |
| `npm run typecheck` / `npm run lint` | TypeScript and ESLint |
| `LIVE=1 npm test` | Live checks against mainnet: approvals, a real swap, a drainer signature |

## How it's built

Next.js 16 · React 19 · Tailwind 4 · OpenUI (`@openuidev/react-lang`) · Vercel AI SDK through the OpenUI Gateway · viem and wagmi · Monid · motion.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the request flow, the component library and the safety rules.

## Built for

The [OpenUI Buildathon](https://www.burnthechat.com), Application track, with Monid as the data layer.

## License

[MIT](LICENSE)
