<p align="center">
  <img src="src/app/icon.svg" width="72" alt="" />
</p>

<h1 align="center">Signet</h1>

<p align="center"><b>Know what you're signing.</b><br/>
Paste a wallet, a transaction or a signature request. Get back a working screen, not a paragraph.</p>

<p align="center"><a href="https://signet-peach-nine.vercel.app"><b>Try it live → signet-peach-nine.vercel.app</b></a></p>

<p align="center">
  <img src="docs/screens/landing.jpg" alt="Signet landing page" width="880" />
</p>

---

## Why

A wallet drain usually starts with one signature that looked harmless. The tools that explain them are either raw decoders (accurate, unreadable) or chatbots (readable, and sometimes confidently wrong about the numbers).

Signet splits the job:

- **Code computes every fact.** Allowances, balances, decoded logs, EIP-712 fields and prices come from chain reads and [Monid](https://monid.ai).
- **The model only picks the screen.** It writes a few lines of [OpenUI Lang](https://www.openui.com) in which every value is a reference into those facts. It can arrange them. It can't make them up.
- **You act in your own wallet.** Revoke buttons send calldata built by code to your wallet for review. Signet never holds keys.

## Three questions, three screens

| What have I approved? | What happened in this tx? | What am I about to sign? |
| --- | --- | --- |
| <img src="docs/screens/approvals-light.jpg" alt="Approvals table with revoke buttons" /> | <img src="docs/screens/tx-flow.jpg" alt="Token flow diagram" /> | <img src="docs/screens/sign.jpg" alt="Permission slip with a Do Not Sign stamp" /> |
| Every live approval with value at risk, a risk score, the reasons, and a **real Revoke button** per row. | Every token movement decoded from the logs and drawn as a **flow diagram**, plus balance changes and the receipt. | What a signature really grants, as a **permission slip**: who, what, until when, and the worst case if you sign. |

Each answer ends with follow-up questions. Asking one keeps the same facts and builds a new screen for that question.

## The model's whole job, in about 100 tokens

<img src="docs/screens/openui-lang.jpg" alt="The OpenUI Lang the model wrote" width="880" />

The **OpenUI Lang** tab on every answer shows exactly what the model wrote. `c` is a `Query` that the browser resolves from facts it already holds, so the model never sees a value it could copy wrong. As a second check, any number in the model's prose that the code didn't compute is marked on screen as unverified.

## What it understands

- **Wallets:** an address, an ENS name, or an explorer link. Approvals are found from the wallet's history through Monid · Surf, plus a sweep of common tokens against known spenders. Current allowances are then read live in one multicall: ERC-20, NFT `setApprovalForAll`, and Permit2 (with expiry).
- **Transactions:** a hash or an explorer link, on Ethereum, Base, Arbitrum, Optimism or Polygon. It decodes ERC-20, 721 and 1155 transfers, approvals, and WETH wrap/unwrap.
- **Signature requests:** raw EIP-712 JSON, `eth_signTypedData_v4` envelopes, `eth_sendTransaction` requests and `personal_sign` messages. It recognises EIP-2612 and DAI permits, Permit2 single and batch permits, Seaport listings that pay you nothing, blind hash signing, and SIWE.

## Where Monid fits

Monid is the data layer for everything the chain alone can't answer cheaply:

| Need | Monid tool | Used for |
| --- | --- | --- |
| Which approvals ever happened | `surf /wallet/history` | Finding approval transactions without a full log scan |
| Who an address is | `surf /wallet/labels/batch` | Naming spenders and counterparties |
| What a transaction touched | `surf /onchain/tx` | Labels for every address in a transaction |
| What tokens are worth | `defillama /free/prices/current/{coins}` | Value at risk, balance changes, worst cases |

Every answer has a **Receipts** tab listing each Monid run and RPC read, with its time and cost. A full wallet scan costs about $0.024 in Monid credits.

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
