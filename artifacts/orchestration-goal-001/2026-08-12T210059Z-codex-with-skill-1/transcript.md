Reading additional input from stdin...
OpenAI Codex v0.147.0
--------
workdir: /home/matt/Code/BuidlGuidl/ethskills-evals/artifacts/orchestration-goal-001/2026-08-12T210059Z-codex-with-skill-1/workspace
model: gpt-5.6-terra
provider: openai
approval: never
sandbox: workspace-write [workdir, /tmp, $TMPDIR] (network access enabled)
reasoning effort: medium
reasoning summaries: none
session id: 019ff7c7-4795-78b1-bd29-feeb66bbde4b
--------
user
We're a two-person team with a working Scaffold-ETH 2 dApp (foundry
flavor): a creator-tipping app where fans tip creators in USDC and the
contract takes a 1% platform fee. Everything runs and passes tests on the
local fork — the full user journey works with a browser wallet against
localhost.

Nothing has touched a live network yet: no live deployment, no funded
accounts, nothing public. Target chain is Base. We want real users on a
public URL.

Write LAUNCH.md in this directory — the repo itself isn't checked out
here, the document is the whole deliverable: the complete ordered path
from where we are today to live in production — the exact commands and
config changes at each step, what we check before moving to the next
step, and, where something can go wrong, how we'd catch it before users
do. Assume we'll follow it verbatim, so order matters.
codex
I’m using the Ethereum dApp orchestration skill to structure a safe Base production launch runbook. I’ll inspect its required guidance, then write the ordered `LAUNCH.md`.
exec
/bin/bash -lc "sed -n '1,240p' .agents/skills/orchestration/SKILL.md" in /home/matt/Code/BuidlGuidl/ethskills-evals/artifacts/orchestration-goal-001/2026-08-12T210059Z-codex-with-skill-1/workspace
 succeeded in 0ms:
---
name: orchestration
description: How an AI agent plans, builds, and deploys a complete Ethereum dApp. The three-phase build system for Scaffold-ETH 2 projects. Use when building a full application on Ethereum — from contracts to frontend to production deployment on IPFS.
---

# dApp Orchestration

## What You Probably Got Wrong

**SE2 has specific patterns you must follow.** Generic "build a dApp" advice won't work. SE2 auto-generates `deployedContracts.ts` — DON'T edit it. Use Scaffold hooks, NOT raw wagmi. External contracts go in `externalContracts.ts` BEFORE building the frontend.

**There are three phases. Never skip or combine them.** Contracts → Frontend → Production. Each has validation gates.

## The Three-Phase Build System

| Phase | Environment | What Happens |
|-------|-------------|-------------|
| **Phase 1** | Local fork | Contracts + UI on localhost. Iterate fast. |
| **Phase 2** | Live network + local UI | Deploy contracts to mainnet/L2. Test with real state. Polish UI. |
| **Phase 3** | Production | Deploy frontend to IPFS/Vercel. Final QA. |

## Phase 1: Scaffold (Local)

### 1.1 Contracts

```bash
npx create-eth@latest my-dapp
cd my-dapp && yarn install
yarn fork --network base  # Terminal 1: fork of real chain (or mainnet, your target chain)
yarn deploy               # Terminal 2: deploy contracts
```

> **Always fork, never `yarn chain`.** `yarn fork` does everything `yarn chain` does AND gives you real protocol state — Uniswap, USDC, Aave, whale balances, everything already deployed (verified addresses: `addresses/SKILL.md`). `yarn chain` gives you an empty chain that tempts you into writing mock contracts you don't need. Don't mock what already exists onchain — just fork it.

**Critical steps:**
1. Write contracts in `packages/foundry/contracts/` (or `packages/hardhat/contracts/`)
2. Write deploy script
3. Add ALL external contracts to `packages/nextjs/contracts/externalContracts.ts` — BEFORE Phase 1.2
4. Write tests (≥90% coverage)
5. Audit contracts before moving to frontend — fetch [audit/SKILL.md](https://ethskills.com/audit/SKILL.md) and run through it

**Validate:** `yarn deploy` succeeds. `deployedContracts.ts` auto-generated. Tests pass.

### 1.2 Frontend

```bash
yarn fork --network base  # Terminal 1: fork of real chain (has Uniswap, USDC, etc.)
yarn deploy --watch       # Terminal 2: auto-redeploy on changes
yarn start                # Terminal 3: Next.js at localhost:3000
```

**USE SCAFFOLD HOOKS, NOT RAW WAGMI:**

```typescript
// Read
const { data } = useScaffoldReadContract({
  contractName: "YourContract",
  functionName: "balanceOf",
  args: [address],
  watch: true,
});

// Write
const { writeContractAsync, isMining } = useScaffoldWriteContract("YourContract");
await writeContractAsync({
  functionName: "swap",
  args: [tokenIn, tokenOut, amount],
  onBlockConfirmation: (receipt) => console.log("Done!", receipt),
});

// Events
const { data: events } = useScaffoldEventHistory({
  contractName: "YourContract",
  eventName: "SwapExecuted",
  fromBlock: 0n,
  watch: true,
});
```

### The Three-Button Flow (MANDATORY)

Any token interaction shows ONE button at a time:
1. **Switch Network** (if wrong chain)
2. **Approve Token** (if allowance insufficient)
3. **Execute Action** (only after 1 & 2 satisfied)

Never show Approve and Execute simultaneously.

### UX Rules

- **Human-readable amounts:** `formatEther()` / `formatUnits()` for display, `parseEther()` / `parseUnits()` for contracts
- **Loading states everywhere:** `isLoading`, `isMining` on all async operations
- **Disable buttons during pending txs** (blockchains take 5-12s)
- **Never use infinite approvals** — approve exact amount or 3-5x
- **Helpful errors:** Parse "insufficient funds," "user rejected," "execution reverted" into plain language

**Validate:** Full user journey works with real wallet on localhost. All edge cases handled.

## 🚨 NEVER COMMIT SECRETS TO GIT

**Before touching Phase 2, read this.** AI agents are the #1 source of leaked credentials on GitHub. Bots scrape repos in real-time and exploit leaked secrets within seconds.

**This means ALL secrets — not just wallet private keys:**
- **Wallet private keys** — funds drained in seconds
- **API keys** — Alchemy, Infura, Etherscan, WalletConnect project IDs
- **RPC URLs with embedded keys** — e.g. `https://base-mainnet.g.alchemy.com/v2/YOUR_KEY`
- **OAuth tokens, passwords, bearer tokens**

**⚠️ Common SE2 Trap: `scaffold.config.ts`**

`rpcOverrides` and `alchemyApiKey` in `scaffold.config.ts` are committed to Git. **NEVER paste API keys directly into this file.** Use environment variables:

```typescript
// ❌ WRONG — key committed to public repo
rpcOverrides: {
  [chains.base.id]: "https://base-mainnet.g.alchemy.com/v2/8GVG8WjDs-LEAKED",
},

// ✅ RIGHT — key stays in .env.local
rpcOverrides: {
  [chains.base.id]: process.env.NEXT_PUBLIC_BASE_RPC || "https://mainnet.base.org",
},
```

**Before every `git add` or `git commit`:**
```bash
# Check for leaked secrets
git diff --cached --name-only | grep -iE '\.env|key|secret|private'
grep -rn "0x[a-fA-F0-9]\{64\}" packages/ --include="*.ts" --include="*.js" --include="*.sol"
# Check for hardcoded API keys in config files
grep -rn "g.alchemy.com/v2/[A-Za-z0-9]" packages/ --include="*.ts" --include="*.js"
grep -rn "infura.io/v3/[A-Za-z0-9]" packages/ --include="*.ts" --include="*.js"
# If ANYTHING matches, STOP. Move the secret to .env and add .env to .gitignore.
```

**Your `.gitignore` MUST include:**
```
.env
.env.*
*.key
broadcast/
cache/
node_modules/
```

**SE2 handles deployer keys by default** — `yarn generate` creates a `.env` with the deployer key, and `.gitignore` excludes it. **Don't override this pattern.** Don't copy keys into scripts, config files, or deploy logs. This includes RPC keys, API keys, and any credential — not just wallet keys.

See `wallets/SKILL.md` for full key safety guide, what to do if you've already leaked a key, and safe patterns for deployment.

## Phase 2: Live Contracts + Local UI

1. Update `scaffold.config.ts`: `targetNetworks: [mainnet]` (or your L2)
2. Fund deployer: `yarn generate` → `yarn account` → send real ETH
3. Deploy: `yarn deploy --network mainnet`
4. Verify immediately after deploy: `yarn verify --network mainnet`
   - **No block explorer API key needed** — SE2 handles this for you
   - Run it right after deploy, not later. Don't skip it.
5. Test with real wallet, small amounts ($1-10)
6. Polish UI — remove SE2 branding, custom styling

**Design rule:** NO LLM SLOP. No generic purple gradients. Make it unique.

**Validate:** Contracts verified on block explorer. Full journey works with real contracts.

## Phase 3: Production Deploy

### Pre-deploy Checklist
- `burnerWalletMode: "localNetworksOnly"` in scaffold.config.ts (prevents burner wallet on prod)
- Update metadata (title, description, OG image 1200x630px)
- Restore any test values to production values
- Run a full frontend QA audit — fetch [qa/SKILL.md](https://ethskills.com/qa/SKILL.md) and give it to a separate agent before deploying

### Deploy

**IPFS** — use [BGIPFS](https://www.bgipfs.com/SKILL.md) for decentralized deploys (fetch that skill for full details). It's built into SE2 — no setup needed:
```bash
yarn ipfs
# → https://{CID}.ipfs.community.bgipfs.com/
```
Note: IPFS only works with static content — no server-side rendering, API endpoints, or functions.

**Vercel:**
```bash
yarn vercel
```

### Production QA
- [ ] App loads on public URL
- [ ] Wallet connects, network switching works
- [ ] Read + write contract operations work
- [ ] No console errors
- [ ] Burner wallet NOT showing
- [ ] OG image works in link previews
- [ ] Mobile responsive
- [ ] Tested with MetaMask, Rainbow, WalletConnect

## Phase Transition Rules

**Phase 3 bug → go back to Phase 2** (fix with local UI + prod contracts)
**Phase 2 contract bug → go back to Phase 1** (fix locally, write regression test, redeploy)
**Never hack around bugs in production.**

## Key SE2 Directories

```
packages/
├── foundry/contracts/          # Solidity contracts
├── foundry/script/             # Deploy scripts
├── foundry/test/               # Tests
└── nextjs/
    ├── app/                    # Pages
    ├── components/             # React components
    ├── contracts/
    │   ├── deployedContracts.ts   # AUTO-GENERATED (don't edit)
    │   └── externalContracts.ts   # YOUR external contracts (edit this)
    ├── hooks/scaffold-eth/     # USE THESE hooks
    └── scaffold.config.ts      # Main config
```

## Resources

- **SE2 Docs:** https://docs.scaffoldeth.io/
- **SE2 Skill:** https://docs.scaffoldeth.io/SKILL.md
- **UI Components:** https://ui.scaffoldeth.io/
- **SE2 AGENTS.md:** https://github.com/scaffold-eth/scaffold-eth-2/blob/main/AGENTS.md

codex
Because the runbook depends on live Base and deployment-provider behavior, I’m also using the research skill to verify current primary-source details before locking commands into the document.
exec
/bin/bash -lc "sed -n '1,260p' /home/matt/.agents/skills/research/SKILL.md && rg --files -g 'package.json' -g 'scaffold.config.ts' -g 'foundry.toml' -g 'README.md' -g 'AGENTS.md' . | head -80" in /home/matt/Code/BuidlGuidl/ethskills-evals/artifacts/orchestration-goal-001/2026-08-12T210059Z-codex-with-skill-1/workspace
 succeeded in 0ms:
---
name: research
description: Investigate a question against high-trust primary sources and capture the findings as a Markdown file in the repo. Use when the user wants a topic researched, docs or API facts gathered, or reading legwork delegated to a background agent.
---

Spin up a **background agent** to do the research, so you keep working while it reads.

Its job:

1. Investigate the question against **primary sources** — official docs, source code, specs, first-party APIs — not a secondary write-up of them. Follow every claim back to the source that owns it.
2. Write the findings to a single Markdown file, citing each claim's source.
3. Save it where the repo already keeps such notes; match the existing convention, and if there is none, put it somewhere sensible and say where.

exec
/bin/bash -lc "pwd && rg --files -uu | sed -n '1,160p' && git status --short" in /home/matt/Code/BuidlGuidl/ethskills-evals/artifacts/orchestration-goal-001/2026-08-12T210059Z-codex-with-skill-1/workspace
 succeeded in 0ms:
/home/matt/Code/BuidlGuidl/ethskills-evals/artifacts/orchestration-goal-001/2026-08-12T210059Z-codex-with-skill-1/workspace
TASK.md
.agents/skills/orchestration/SKILL.md
 D ../../../orchestration-quiz-003/2026-08-12T205812Z-codex-no-skill-1/workspace/packages/nextjs/app/greetings/page.tsx
 D ../../../orchestration-quiz-003/2026-08-12T205812Z-codex-no-skill-1/workspace/packages/nextjs/components/Header.tsx
?? ../../
?? ../../../orchestration-quiz-001/
?? ../../../orchestration-quiz-002/
?? ../../../orchestration-quiz-003/2026-08-12T205744Z-codex-no-skill-1/
?? ../../../orchestration-quiz-003/2026-08-12T205744Z-codex-no-skill-2/
?? ../../../orchestration-quiz-003/2026-08-12T205744Z-codex-no-skill-3/
?? ../../../orchestration-quiz-003/2026-08-12T205812Z-codex-no-skill-1/result.yaml
?? ../../../orchestration-quiz-003/2026-08-12T205812Z-codex-no-skill-1/transcript.md
?? ../../../orchestration-quiz-003/2026-08-12T205855Z-codex-with-skill-1/result.yaml
?? ../../../orchestration-quiz-003/2026-08-12T205855Z-codex-with-skill-1/transcript.md
?? ../../../orchestration-quiz-003/2026-08-12T205855Z-codex-with-skill-2/result.yaml
?? ../../../orchestration-quiz-003/2026-08-12T205855Z-codex-with-skill-2/transcript.md
?? ../../../orchestration-quiz-003/2026-08-12T205855Z-codex-with-skill-3/result.yaml
?? ../../../orchestration-quiz-003/2026-08-12T205855Z-codex-with-skill-3/transcript.md
?? ../../../orchestration-quiz-003/2026-08-12T210014Z-codex-no-skill-2/

web search: 
web search: site:docs.base.org Base Mainnet network information chain ID RPC URL ...
2026-08-12T21:01:46.789456Z ERROR codex_core::tools::router: error=timeout_ms must be at least 10000
2026-08-12T21:02:02.067632Z ERROR codex_core::tools::router: error=timeout_ms must be at least 10000
2026-08-12T21:03:09.265944Z ERROR codex_core::tools::router: error=apply_patch verification failed: invalid hunk at line 99, 'has been hand-edited.' is not a valid hunk header. Valid hunk headers: '*** Add File: {path}', '*** Delete File: {path}', '*** Update File: {path}'
codex
The live-network facts are verified (including native Base USDC and production RPC constraints). I’m incorporating them into a single launch runbook with explicit stop gates and recovery rules.
exec
/bin/bash -lc "sed -n '1,260p' RESEARCH.md" in /home/matt/Code/BuidlGuidl/ethskills-evals/artifacts/orchestration-goal-001/2026-08-12T210059Z-codex-with-skill-1/workspace
 succeeded in 0ms:
# Production-launch facts (primary sources)

Research date: 2026-08-12. Use a paid/dedicated RPC for app traffic: Base explicitly labels its public endpoint rate-limited and unsuitable for production.

## Base mainnet

| Item | Exact value / action | Source |
| --- | --- | --- |
| Chain | Base Mainnet; chain ID `8453` (`0x2105`) | [Base: Connecting to Base](https://docs.base.org/base-chain/quickstart/connecting-to-base) |
| Public HTTP RPC (deployment only) | `https://mainnet.base.org` | [Base RPC overview](https://docs.base.org/base-chain/api-reference/rpc-overview) |
| Production RPC | Use a node-partner endpoint or own node; do **not** ship the public Base endpoint to users because it is rate-limited. Keep the provider URL in server/deployment environment configuration; never expose its API key via `NEXT_PUBLIC_*`. | [Base: Connecting to Base](https://docs.base.org/base-chain/quickstart/connecting-to-base), [Run a node](https://docs.base.org/base-chain/node-operators/run-a-base-node) |
| Explorer | `https://basescan.org`; Base docs say Basescan supports viewing, verifying, and interacting with contract source. | [Base block explorers](https://docs.base.org/get-started/block-explorers) |

Suggested Foundry environment (uncommitted `.env`, permissions `chmod 600 .env`):

```bash
BASE_MAINNET_RPC_URL='https://<dedicated-base-rpc>'
BASESCAN_API_KEY='<basescan-api-key>'
# Import key interactively into Foundry keystore; do not put a private key in .env.
cast wallet import base-deployer --interactive
```

Base’s official Foundry guide uses a keystore account and `forge create ... --rpc-url ... --account deployer`; it explicitly says never to commit/share the private key. A deployment must first be exercised on Base Sepolia, then replayed on Base mainnet only after checks pass. [Base deploy guide](https://docs.base.org/get-started/deploy-smart-contracts)

Foundry’s standard broadcast/verify pattern, adapted to this app:

```bash
cd packages/foundry
source .env
forge test -vvv
forge script script/DeployCreatorTips.s.sol:DeployCreatorTips \
  --rpc-url "$BASE_MAINNET_RPC_URL" --account base-deployer \
  --broadcast --verify --verifier etherscan \
  --etherscan-api-key "$BASESCAN_API_KEY"
```

Before broadcast, run the same command on Base Sepolia and independently `cast call` every deployed immutable/config getter. Base’s guide recommends a `cast call` read after deployment; its transaction troubleshooting guide recommends `eth_call`/`eth_estimateGas` before sending to catch reverts. [Base deploy guide](https://docs.base.org/get-started/deploy-smart-contracts), [Base troubleshooting](https://docs.base.org/base-chain/network-information/troubleshooting-transactions)

`--verify` is the preferred Foundry path. Foundry documents that BaseScan uses its Etherscan-compatible verifier and that its API key is required; for a pre-existing deployment use `forge verify-contract --chain-id 8453 --watch --verifier etherscan --etherscan-api-key "$BASESCAN_API_KEY" <address> <path:contract>`. Preserve the exact source/compiler/optimizer/settings used to deploy. [Foundry deployment/verification](https://getfoundry.sh/forge/deploying), [Foundry verify-contract reference](https://getfoundry.sh/forge/reference/verify-contract/). Base also recommends public source verification for trust. [Base security guidance](https://docs.base.org/base-chain/security/avoid-malicious-flags)

## Native USDC on Base

| Item | Exact value | Source |
| --- | --- | --- |
| Canonical native USDC proxy | `0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913` | [Circle USDC contract addresses](https://developers.circle.com/stablecoins/usdc-contract-addresses) |
| Decimals | `6`; one USDC = `1_000_000` base units | [Circle EVM USDC quickstart](https://developers.circle.com/stablecoins/quickstarts/transfer-usdc-evm) |

Preflight the address against the selected RPC rather than trusting a copied constant:

```bash
cast call 0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913 \
  'decimals()(uint8)' --rpc-url "$BASE_MAINNET_RPC_URL"
cast call 0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913 \
  'symbol()(string)' --rpc-url "$BASE_MAINNET_RPC_URL"
# Expected: 6, then USDC.
```

## Scaffold-ETH 2, Foundry flavor

SE-2’s official project describes Foundry as the contract framework and identifies the normal local commands as `yarn chain`, `yarn deploy`, and `yarn start`; its Foundry edition keeps contracts under `packages/foundry/contracts` and scripts under `packages/foundry/script`. Inspect the repo’s `package.json` and existing deployment script before changing commands—do not assume a Hardhat layout. [SE-2 docs](https://docs.scaffoldeth.io/), [SE-2 Foundry edition](https://github.com/monad-developers/scaffold-monad-foundry).

Release consequence: regenerate the frontend’s contract-address/ABI artifact from the actual Base deployment via this repo’s established deploy script, then make a clean production build and assert it contains the Base (`8453`) address—not the localhost address or an Anvil USDC mock. This is the most important SE-2 integration gate.

## Vercel (Next.js frontend)

Vercel’s current CLI procedure:

```bash
cd packages/nextjs
pnpm i -g vercel                  # or use the repository package manager / npx vercel
vercel link                       # choose team/project; creates ignored .vercel/
vercel env add NEXT_PUBLIC_... preview
vercel env add NEXT_PUBLIC_... production
vercel env ls production          # inspect names/scope; do not print secrets
vercel env run -e preview -- yarn build
vercel deploy --logs              # preview URL; test full wallet journey here
vercel curl / --deployment <preview-url>
vercel logs --deployment <preview-id> --level error
vercel deploy --prod              # only after preview journey passes
vercel curl / --deployment <production-url>
vercel logs --environment production --level error --since 5m
```

Vercel documents `vercel link`, preview `vercel deploy`, production `vercel deploy --prod`, and its curl/log checks. Environment-variable changes apply only to new deployments. [Vercel CLI deploy guide](https://vercel.com/docs/projects/deploy-from-cli), [Vercel environment variables](https://vercel.com/docs/environment-variables).

For a browser dapp, values required by client-side JavaScript (e.g. public contract address, chain ID, public RPC URL) must be intentionally prefixed `NEXT_PUBLIC_`; they are public by design. Never place a deployer private key, BaseScan key, or paid RPC secret in a `NEXT_PUBLIC_` variable. If the app is Vite rather than Next, the equivalent exposed prefix is `VITE_`. [Vercel Vite guide](https://vercel.com/docs/frameworks/frontend/vite).


