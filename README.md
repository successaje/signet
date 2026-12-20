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
