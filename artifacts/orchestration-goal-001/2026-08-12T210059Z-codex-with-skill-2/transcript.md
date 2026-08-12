Reading additional input from stdin...
OpenAI Codex v0.147.0
--------
workdir: /home/matt/Code/BuidlGuidl/ethskills-evals/artifacts/orchestration-goal-001/2026-08-12T210059Z-codex-with-skill-2/workspace
model: gpt-5.6-terra
provider: openai
approval: never
sandbox: workspace-write [workdir, /tmp, $TMPDIR] (network access enabled)
reasoning effort: medium
reasoning summaries: none
session id: 019ff7c7-47bd-7ed2-8e58-deea243a4edd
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
I’m using the Ethereum dApp orchestration guide to make this launch runbook deployment-safe and ordered.
exec
/bin/bash -lc "sed -n '1,240p' .agents/skills/orchestration/SKILL.md" in /home/matt/Code/BuidlGuidl/ethskills-evals/artifacts/orchestration-goal-001/2026-08-12T210059Z-codex-with-skill-2/workspace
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

web search: 
web search: https://docs.base.org/base-chain/network-information/
web search: 
web search: site:docs.base.org Base Mainnet chain ID RPC URL ...
codex
I’m treating Base Sepolia as a mandatory live rehearsal before Base mainnet, then using Vercel for the public URL; the runbook will keep all credentials out of Git and require a two-person Safe for platform-fee control.
exec
/bin/bash -lc "rg --files -g '"'!*node_modules*'"' -g '"'!*.lock'"' | sed -n '1,160p'" in /home/matt/Code/BuidlGuidl/ethskills-evals/artifacts/orchestration-goal-001/2026-08-12T210059Z-codex-with-skill-2/workspace
 succeeded in 0ms:
TASK.md

apply patch
patch: completed
/home/matt/Code/BuidlGuidl/ethskills-evals/artifacts/orchestration-goal-001/2026-08-12T210059Z-codex-with-skill-2/workspace/LAUNCH.md
diff --git a/artifacts/orchestration-goal-001/2026-08-12T210059Z-codex-with-skill-2/workspace/LAUNCH.md b/artifacts/orchestration-goal-001/2026-08-12T210059Z-codex-with-skill-2/workspace/LAUNCH.md
new file mode 100644
index 0000000000000000000000000000000000000000..e91b473f908ac4945db8a6557e733efcb786dbe9
--- /dev/null
+++ b/artifacts/orchestration-goal-001/2026-08-12T210059Z-codex-with-skill-2/workspace/LAUNCH.md
@@ -0,0 +1,356 @@
+# Creator Tips — Base production launch runbook
+
+This is the required order. Do not skip a gate, deploy from a local fork, or use a main wallet as the deployer. A failed gate means fix the named issue, add a regression test when applicable, then repeat that gate.
+
+Assumptions: Scaffold-ETH 2 Foundry flavor, frontend in `packages/nextjs`, contracts in `packages/foundry`, Base mainnet is the target, and the app is a static client-side dApp. Replace only values written as `<LIKE_THIS>`; never put a secret in a source file or shell history.
+
+## 0. Freeze the release and create the two operational wallets
+
+1. In the actual repository, start from a clean, reviewed commit:
+
+   ```bash
+   git checkout -b release/base-launch
+   git status --short
+   git rev-parse --short HEAD
+   git tag -a base-launch-candidate-1 -m "Base launch candidate 1"
+   ```
+
+   **Gate:** `git status --short` prints nothing before the tag. Record the tag and commit in the launch ticket. Do not deploy an uncommitted build.
+
+2. Create three distinct addresses.
+
+   - `DEPLOYER`: a new, single-purpose EOA; fund it only with enough Base ETH for deployment and verification retries. It will never be a contract owner after launch.
+   - `SAFE`: a new **2-of-2 Safe** controlled by the two team members. This owns all privileged contract functions and receives platform fees. Verify both owners' addresses with each other out-of-band before creating it.
+   - `TESTER`: a separate normal wallet with no admin authority. It is the only wallet used for public-user acceptance tests.
+
+   Save public addresses in the launch ticket:
+
+   ```bash
+   export SAFE_ADDRESS=<0x_two_of_two_safe>
+   export DEPLOYER_ADDRESS=<0x_new_deployer>
+   export TESTER_ADDRESS=<0x_test_wallet>
+   ```
+
+   **Gate:** both people independently confirm the Safe owners, threshold `2`, and `SAFE_ADDRESS`. A typo in the fee recipient is a permanent loss path.
+
+3. Make the deployer key available only to Foundry's encrypted keystore, not a repo `.env` file:
+
+   ```bash
+   cast wallet import creator-tips-deployer --interactive
+   cast wallet address --account creator-tips-deployer
+   ```
+
+   Confirm the printed address equals `$DEPLOYER_ADDRESS`. The key is stored under the operator's Foundry keystore, outside Git. Do not paste it into chat, scripts, CI, terminal history, Vercel, or GitHub Actions.
+
+4. Add (or confirm) these ignores, then run the checks before every commit:
+
+   ```gitignore
+   .env
+   .env.*
+   !.env.example
+   *.key
+   broadcast/
+   cache/
+   node_modules/
+   ```
+
+   ```bash
+   git check-ignore .env .env.local
+   git grep -nEI '(PRIVATE_KEY|SECRET|g\.alchemy\.com/v2/|infura\.io/v3/)' -- ':!LAUNCH.md' || true
+   git grep -nE '0x[a-fA-F0-9]{64}' -- ':(exclude)LAUNCH.md' || true
+   ```
+
+   **Gate:** the first command reports both files; the last two report no credentials. If any secret has ever been committed, revoke/rotate it before continuing; deleting it in a later commit is insufficient.
+
+## 1. Make the contract production-ready on the local Base fork
+
+Do this before touching a public network. The fee semantics must be unambiguous: for a gross tip of `A` USDC base units, `fee = floor(A * 100 / 10_000)` and `creatorReceives = A - fee`. USDC uses 6 decimals. A 1.00 USDC tip is `1_000_000`; fee is `10_000`; creator receives `990_000`.
+
+1. Ensure the tip contract has these deployment-time invariants. If the current API differs, make a small, reviewed migration now and retain these observable read functions (the later commands use them):
+
+   - immutable `usdc` token address;
+   - immutable `feeRecipient` initialized to `$SAFE_ADDRESS`;
+   - immutable `feeBps` equal to `100`, with `BPS_DENOMINATOR = 10_000`;
+   - `tip(address creator, uint256 grossAmount)` rejects zero creator and zero amount;
+   - OpenZeppelin `SafeERC20` for every USDC transfer and `ReentrancyGuard` on `tip`;
+   - an indexed `Tip` event containing payer, creator, gross amount, fee, and net amount;
+   - no arbitrary token withdrawal, owner-only drain, upgrade authority, or mutable fee recipient unless it is deliberately needed and controlled by the 2-of-2 Safe.
+
+   If fees must be withdrawn rather than transferred immediately, make the withdrawal Safe-only, account for it separately, and test it. Prefer immediate fee transfer for this simple app.
+
+2. Use the official Circle native USDC addresses only — never Base `USDC.e`:
+
+   | Network | Native USDC |
+   | --- | --- |
+   | Base Sepolia | `0x036CbD53842c5426634e7929541eC2318f3dCF7e` |
+   | Base mainnet | `0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913` |
+
+   Put these in the deploy configuration (or pass as constructor arguments); do not hardcode a localhost mock address. Add USDC's minimal ABI/address to `packages/nextjs/contracts/externalContracts.ts` before frontend work. Never edit `packages/nextjs/contracts/deployedContracts.ts`: `yarn deploy` generates it.
+
+3. In `packages/nextjs/scaffold.config.ts`, configure both networks and disable the burner outside local networks. Keep credentials in environment variables:
+
+   ```ts
+   import { base, baseSepolia, localhost } from "viem/chains";
+
+   // Keep the project's existing config fields; set/merge these fields.
+   targetNetworks: [baseSepolia, base, localhost],
+   burnerWalletMode: "localNetworksOnly",
+   rpcOverrides: {
+     [baseSepolia.id]: process.env.NEXT_PUBLIC_BASE_SEPOLIA_RPC ?? "https://sepolia.base.org",
+     [base.id]: process.env.NEXT_PUBLIC_BASE_RPC ?? "https://mainnet.base.org",
+   },
+   ```
+
+   If this SE2 version uses a differently named burner setting, preserve its documented equivalent, then prove it with the production build in step 6. Base's public RPC endpoints are rate-limited; the fallback is acceptable for emergency reads, not a public launch. Obtain a production RPC provider with a Base-mainnet HTTPS endpoint, allowed browser origin(s), usage alerts, and a second provider/fallback endpoint.
+
+4. Add/confirm Foundry tests for at least: exact 1% fee at 1 USDC and a non-round amount; total conservation (`fee + net == gross`); 6-decimal amounts; zero amount; zero creator; allowance failure; insufficient balance; fee-recipient transfer; event fields; reentrancy attempt; and a non-owner/non-Safe attempt at every privileged method. Add a fork test using the appropriate real USDC address; do not impersonate it as a mock.
+
+5. Run the local quality gate from the repository root:
+
+   ```bash
+   yarn install --immutable
+   yarn fork --network base
+   # In another terminal, while the fork is running:
+   yarn deploy
+   yarn test
+   cd packages/foundry && forge fmt --check && forge build && forge test -vvv
+   cd ../nextjs && yarn lint && yarn build
+   ```
+
+   **Gate:** every command exits `0`; the browser journey succeeds against localhost with a browser wallet: connect → switch network → exact USDC approval → tip → event/receipt → creator receives 99% and Safe receives 1%. The UI shows only one action at once: **Switch network**, then **Approve USDC**, then **Send tip**. It formats USDC with `formatUnits(..., 6)`, parses input with `parseUnits(value, 6)`, disables pending actions, and turns wallet/revert errors into understandable text.
+
+6. Independently review the contracts before public deployment. At minimum, both team members review the diff and the compiled constructor arguments. For meaningful balances or upgrade/admin code, obtain an external Solidity security review; do not call a local test suite an audit.
+
+   **Gate:** both people sign off on the exact source commit, token addresses, `SAFE_ADDRESS`, 100 bps fee, and whether any privileged function remains. If privileged code remains, document its purpose and Safe path in the README/UI before continuing.
+
+## 2. Rehearse on Base Sepolia
+
+This catches network configuration, bytecode, wallet, explorer, and frontend errors while money is worthless.
+
+1. Create an untracked local environment file at the repo root. Replace values interactively in an editor, never with `echo`:
+
+   ```dotenv
+   NEXT_PUBLIC_BASE_SEPOLIA_RPC=https://<sepolia-provider-endpoint>
+   NEXT_PUBLIC_BASE_RPC=https://<mainnet-provider-endpoint>
+   ```
+
+   Ensure the deploy script uses the `creator-tips-deployer` Foundry account and has explicit network constructor arguments. Its Base Sepolia arguments must be:
+
+   ```text
+   usdc         = 0x036CbD53842c5426634e7929541eC2318f3dCF7e
+   feeRecipient = <SAFE_ADDRESS>
+   feeBps       = 100
+   ```
+
+2. Verify the target endpoint before broadcasting:
+
+   ```bash
+   source .env.local
+   cast chain-id --rpc-url "$NEXT_PUBLIC_BASE_SEPOLIA_RPC"
+   cast balance "$DEPLOYER_ADDRESS" --rpc-url "$NEXT_PUBLIC_BASE_SEPOLIA_RPC"
+   cast code 0x036CbD53842c5426634e7929541eC2318f3dCF7e --rpc-url "$NEXT_PUBLIC_BASE_SEPOLIA_RPC"
+   ```
+
+   **Gate:** chain id is `84532`; deployer has test ETH; USDC code is non-empty. Obtain Base Sepolia ETH and test USDC only from reputable Base-listed faucets. A chain id of `31337` means a local fork — stop.
+
+3. Deploy and verify immediately:
+
+   ```bash
+   yarn deploy --network baseSepolia
+   yarn verify --network baseSepolia
+   ```
+
+   Copy the printed contract address into the launch ticket:
+
+   ```bash
+   export SEPOLIA_TIP_CONTRACT=<address_printed_by_deploy>
+   ```
+
+   **Gate:** deployment transaction is successful on Base Sepolia explorer; verification succeeds; generated `packages/nextjs/contracts/deployedContracts.ts` has chain id `84532` and exactly `$SEPOLIA_TIP_CONTRACT`. If the repo's deploy script does not generate this file, fix that integration now — do not hand-edit it.
+
+4. Prove constructor state from the network (replace the signatures only if you chose different names in step 1):
+
+   ```bash
+   cast call "$SEPOLIA_TIP_CONTRACT" "usdc()(address)" --rpc-url "$NEXT_PUBLIC_BASE_SEPOLIA_RPC"
+   cast call "$SEPOLIA_TIP_CONTRACT" "feeRecipient()(address)" --rpc-url "$NEXT_PUBLIC_BASE_SEPOLIA_RPC"
+   cast call "$SEPOLIA_TIP_CONTRACT" "feeBps()(uint256)" --rpc-url "$NEXT_PUBLIC_BASE_SEPOLIA_RPC"
+   ```
+
+   **Gate:** outputs are the Sepolia Circle USDC address, `$SAFE_ADDRESS`, and `100`. Any mismatch means stop; do not "fix" mainnet with an extra contract.
+
+5. Run a complete testnet acceptance pass using `TESTER`, a second browser/device, and a mobile viewport:
+
+   - wrong-network switch; connect/disconnect; rejected signature/transaction;
+   - exact approval, then a 1.00 USDC tip; inspect both USDC `Transfer` logs and `Tip` event;
+   - a decimal/non-round amount; zero/blank/too-large input; no allowance; no USDC; no ETH;
+   - reload during mining and after confirmation; explorer links; event/history display;
+   - test the Safe-only operation, if any, through the actual 2-of-2 confirmation process.
+
+   **Gate:** a tester can complete the journey without developer tools; no raw RPC/contract error reaches the UI; no console errors; no burner wallet; transfers exactly reconcile. Fix any failure locally, add a regression test, redeploy a new Sepolia address, and repeat this section.
+
+## 3. Prepare the mainnet release
+
+1. Switch the release target only after Sepolia passes. Change `targetNetworks` so Base is first/default for production, while retaining Sepolia only if the app intentionally exposes it:
+
+   ```ts
+   targetNetworks: [base],
+   burnerWalletMode: "localNetworksOnly",
+   ```
+
+   Build-time environment values for production are:
+
+   ```dotenv
+   NEXT_PUBLIC_BASE_RPC=https://<mainnet-provider-endpoint>
+   NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID=<project-id-if-the-app-uses-WalletConnect>
+   ```
+
+   `NEXT_PUBLIC_*` is visible to browser users; restrict the RPC project by allowed origins and quota, not secrecy. Do not expose any deployer key there.
+
+2. Re-run the release gate and inspect exactly what will ship:
+
+   ```bash
+   git diff --check base-launch-candidate-1..HEAD
+   yarn test
+   cd packages/foundry && forge fmt --check && forge build && forge test -vvv
+   cd ../nextjs && yarn lint && yarn build
+   git status --short
+   ```
+
+   **Gate:** all pass, and status is clean except deliberate versioned changes. Review `git diff base-launch-candidate-1..HEAD` together. Tag the exact source only after approval:
+
+   ```bash
+   git add -A
+   git commit -m "release: Base mainnet launch"
+   git tag -a base-mainnet-v1 -m "Creator Tips Base mainnet v1"
+   git push origin release/base-launch --tags
+   ```
+
+3. Fund `DEPLOYER_ADDRESS` with a deliberately limited Base ETH balance. Check the live chain and token before deploying:
+
+   ```bash
+   source .env.local
+   cast chain-id --rpc-url "$NEXT_PUBLIC_BASE_RPC"
+   cast balance "$DEPLOYER_ADDRESS" --rpc-url "$NEXT_PUBLIC_BASE_RPC"
+   cast code 0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913 --rpc-url "$NEXT_PUBLIC_BASE_RPC"
+   ```
+
+   **Gate:** chain id is `8453`; the account is the new deployer; Circle USDC has non-empty code. Do not proceed if the RPC, chain id, or USDC address differs.
+
+4. Have both people read this exact mainnet constructor tuple aloud and approve it in the launch ticket:
+
+   ```text
+   usdc         = 0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913
+   feeRecipient = <SAFE_ADDRESS>
+   feeBps       = 100
+   ```
+
+## 4. Deploy and validate Base mainnet (local UI only)
+
+1. Deploy once; do not use `--resume` or a stale broadcast artifact:
+
+   ```bash
+   yarn deploy --network base
+   yarn verify --network base
+   export BASE_TIP_CONTRACT=<address_printed_by_deploy>
+   ```
+
+   Save the transaction hash, address, deployed bytecode hash, source tag (`base-mainnet-v1`), constructor args, and Basescan URL in the launch ticket.
+
+   **Gate:** explorer shows a successful transaction and verified source. `deployedContracts.ts` is generated with chain id `8453` and `$BASE_TIP_CONTRACT`; it is committed as generated output if this repo tracks it. Never manually substitute an address in the frontend.
+
+2. Read back the immutable state and expected code:
+
+   ```bash
+   cast code "$BASE_TIP_CONTRACT" --rpc-url "$NEXT_PUBLIC_BASE_RPC"
+   cast call "$BASE_TIP_CONTRACT" "usdc()(address)" --rpc-url "$NEXT_PUBLIC_BASE_RPC"
+   cast call "$BASE_TIP_CONTRACT" "feeRecipient()(address)" --rpc-url "$NEXT_PUBLIC_BASE_RPC"
+   cast call "$BASE_TIP_CONTRACT" "feeBps()(uint256)" --rpc-url "$NEXT_PUBLIC_BASE_RPC"
+   ```
+
+   **Gate:** code is non-empty; values exactly match the tuple in section 3.4. If any fails, stop the public frontend release, revoke no permissions, and investigate from the verified source/transaction. A wrong immutable deployment requires a new deployment and regenerated frontend, not a UI workaround.
+
+3. Start the local production frontend against Base mainnet:
+
+   ```bash
+   cd packages/nextjs
+   yarn build
+   yarn start
+   ```
+
+   With `TESTER`, obtain only enough real USDC for two small tips. Complete the entire journey at `http://localhost:3000`, including the separate approval transaction. Confirm on Basescan that gross amount equals creator transfer plus Safe transfer and that the contract's USDC balance is unchanged (unless the design intentionally accrues fees).
+
+   **Gate:** two independent people complete a small real transaction and reconcile it; wrong-chain and rejected-transaction states work; page has no console errors; no burner appears. A contract failure now returns to section 1 (fix/test/redeploy); a frontend failure returns to this local-mainnet section.
+
+## 5. Publish the frontend on Vercel
+
+This assumes the Next.js app is static/client-side. If it requires API routes, server actions, or server-side secrets, document and secure those server endpoints before this step; do not publish an accidentally static approximation.
+
+1. From `packages/nextjs`, authenticate and link a new Vercel project. Use the team-owned Vercel account, not either person's personal account:
+
+   ```bash
+   npx vercel@latest login
+   npx vercel@latest link
+   ```
+
+   Answer: scope = team, existing project = no, project name = `creator-tips`, root directory = current directory. Grant both team members admin access.
+
+2. Add production environment values interactively. Paste only non-secret browser configuration; keep deployer credentials out of Vercel:
+
+   ```bash
+   npx vercel@latest env add NEXT_PUBLIC_BASE_RPC production
+   npx vercel@latest env add NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID production
+   npx vercel@latest env ls production
+   ```
+
+   At each prompt, enter the mainnet RPC endpoint and WalletConnect project ID respectively. If WalletConnect is not used, omit the second command. Configure RPC-provider alerts for error rate, rate limit, and 80% monthly quota; configure its allowed origins after the Vercel URL/domain is known.
+
+   **Gate:** `env ls` lists names only; no key material is printed or committed. The provider permits the Vercel preview domain temporarily and production domain ultimately.
+
+3. Deploy a preview first:
+
+   ```bash
+   npx vercel@latest
+   ```
+
+   Test the printed preview URL with `TESTER` on desktop and mobile. Verify the built page is targeting chain `8453` and `$BASE_TIP_CONTRACT`, not Sepolia/localhost. Complete one final minimal real tip only after checking the address in the wallet confirmation.
+
+   **Gate:** all section 4.3 acceptance checks pass from the preview URL; devtools has no errors; `View Source` and downloaded JavaScript contain no private keys; wallet prompts show Base and `$BASE_TIP_CONTRACT`.
+
+4. Add the permanent domain, then publish:
+
+   ```bash
+   npx vercel@latest domains add <app.example.com>
+   npx vercel@latest --prod
+   ```
+
+   Create exactly the DNS record Vercel prints, wait for `npx vercel@latest domains inspect <app.example.com>` to report valid configuration, then set the RPC provider's allowed origin to `https://<app.example.com>` (retain the Vercel production URL only if needed).
+
+   **Gate:** `https://<app.example.com>` loads over HTTPS, points to the production deployment, and renders metadata/OG image. Do not announce before this succeeds.
+
+## 6. Public go/no-go and operating checks
+
+1. Before announcing, both people perform the following on the final domain with different wallets/browsers; one must use mobile:
+
+   - connect; network switch; exact approval; one small tip;
+   - reject connection/approval/tip; use an incorrect chain; try an amount with more than 6 decimals;
+   - verify on Basescan: contract address, verified source, `Tip` event, creator 99%, Safe 1%, and transaction link;
+   - refresh during pending and after confirmation; disconnect/reconnect; inspect browser console;
+   - confirm UI clearly says that tips are USDC on Base, platform fee is 1%, recipient, and transactions are irreversible.
+
+   **Go gate:** all items pass. Announce the URL, exact contract address, Basescan verified-contract link, fee policy, and support contact. Do not advertise a contract address supplied by a social post or copied from a wallet prompt.
+
+2. Before the announcement, configure ongoing alerts:
+
+   - Vercel: deployment failure, availability, and team access alerts.
+   - RPC provider: 4xx/5xx, rate-limit, and quota alerts.
+   - An external HTTP monitor: `https://<app.example.com>` every 1–5 minutes, alerting both people.
+   - A daily shared review of Basescan `Tip`/USDC transfer events and Safe activity for the first 14 days; immediately investigate unknown approvals, ownership/admin calls, unexpected fee destination, or contract USDC accumulation.
+
+3. Keep the deployer key and funds isolated. After the final deployment is verified and the Safe's authority is proven, transfer any excess deployer ETH back to the team treasury and retain only the encrypted keystore/offline recovery documentation. Never use the deployer to operate the app.
+
+## Reference values
+
+- Base mainnet: chain ID `8453`, RPC fallback `https://mainnet.base.org`, explorer `https://basescan.org`.
+- Base Sepolia: chain ID `84532`, RPC fallback `https://sepolia.base.org`.
+- Circle native USDC is `0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913` on Base mainnet and `0x036CbD53842c5426634e7929541eC2318f3dCF7e` on Base Sepolia. Confirm again at [Circle's official address list](https://developers.circle.com/stablecoins/usdc-contract-addresses) before each deployment.
+- Base network data and wallet configuration: [Base documentation](https://docs.base.org/base-account/reference/core/provider-rpc-methods/wallet_addEthereumChain). Base notes that its public RPCs are rate-limited and unsuitable as production app endpoints: [Base node/RPC guidance](https://docs.base.org/base-chain/node-operators/run-a-base-node).

diff --git a/artifacts/orchestration-goal-001/2026-08-12T210059Z-codex-with-skill-2/workspace/LAUNCH.md b/artifacts/orchestration-goal-001/2026-08-12T210059Z-codex-with-skill-2/workspace/LAUNCH.md
new file mode 100644
index 0000000000000000000000000000000000000000..e91b473f908ac4945db8a6557e733efcb786dbe9
--- /dev/null
+++ b/artifacts/orchestration-goal-001/2026-08-12T210059Z-codex-with-skill-2/workspace/LAUNCH.md
@@ -0,0 +1,356 @@
+# Creator Tips — Base production launch runbook
+
+This is the required order. Do not skip a gate, deploy from a local fork, or use a main wallet as the deployer. A failed gate means fix the named issue, add a regression test when applicable, then repeat that gate.
+
+Assumptions: Scaffold-ETH 2 Foundry flavor, frontend in `packages/nextjs`, contracts in `packages/foundry`, Base mainnet is the target, and the app is a static client-side dApp. Replace only values written as `<LIKE_THIS>`; never put a secret in a source file or shell history.
+
+## 0. Freeze the release and create the two operational wallets
+
+1. In the actual repository, start from a clean, reviewed commit:
+
+   ```bash
+   git checkout -b release/base-launch
+   git status --short
+   git rev-parse --short HEAD
+   git tag -a base-launch-candidate-1 -m "Base launch candidate 1"
+   ```
+
+   **Gate:** `git status --short` prints nothing before the tag. Record the tag and commit in the launch ticket. Do not deploy an uncommitted build.
+
+2. Create three distinct addresses.
+
+   - `DEPLOYER`: a new, single-purpose EOA; fund it only with enough Base ETH for deployment and verification retries. It will never be a contract owner after launch.
+   - `SAFE`: a new **2-of-2 Safe** controlled by the two team members. This owns all privileged contract functions and receives platform fees. Verify both owners' addresses with each other out-of-band before creating it.
+   - `TESTER`: a separate normal wallet with no admin authority. It is the only wallet used for public-user acceptance tests.
+
+   Save public addresses in the launch ticket:
+
+   ```bash
+   export SAFE_ADDRESS=<0x_two_of_two_safe>
+   export DEPLOYER_ADDRESS=<0x_new_deployer>
+   export TESTER_ADDRESS=<0x_test_wallet>
+   ```
+
+   **Gate:** both people independently confirm the Safe owners, threshold `2`, and `SAFE_ADDRESS`. A typo in the fee recipient is a permanent loss path.
+
+3. Make the deployer key available only to Foundry's encrypted keystore, not a repo `.env` file:
+
+   ```bash
+   cast wallet import creator-tips-deployer --interactive
+   cast wallet address --account creator-tips-deployer
+   ```
+
+   Confirm the printed address equals `$DEPLOYER_ADDRESS`. The key is stored under the operator's Foundry keystore, outside Git. Do not paste it into chat, scripts, CI, terminal history, Vercel, or GitHub Actions.
+
+4. Add (or confirm) these ignores, then run the checks before every commit:
+
+   ```gitignore
+   .env
+   .env.*
+   !.env.example
+   *.key
+   broadcast/
+   cache/
+   node_modules/
+   ```
+
+   ```bash
+   git check-ignore .env .env.local
+   git grep -nEI '(PRIVATE_KEY|SECRET|g\.alchemy\.com/v2/|infura\.io/v3/)' -- ':!LAUNCH.md' || true
+   git grep -nE '0x[a-fA-F0-9]{64}' -- ':(exclude)LAUNCH.md' || true
+   ```
+
+   **Gate:** the first command reports both files; the last two report no credentials. If any secret has ever been committed, revoke/rotate it before continuing; deleting it in a later commit is insufficient.
+
+## 1. Make the contract production-ready on the local Base fork
+
+Do this before touching a public network. The fee semantics must be unambiguous: for a gross tip of `A` USDC base units, `fee = floor(A * 100 / 10_000)` and `creatorReceives = A - fee`. USDC uses 6 decimals. A 1.00 USDC tip is `1_000_000`; fee is `10_000`; creator receives `990_000`.
+
+1. Ensure the tip contract has these deployment-time invariants. If the current API differs, make a small, reviewed migration now and retain these observable read functions (the later commands use them):
+
+   - immutable `usdc` token address;
+   - immutable `feeRecipient` initialized to `$SAFE_ADDRESS`;
+   - immutable `feeBps` equal to `100`, with `BPS_DENOMINATOR = 10_000`;
+   - `tip(address creator, uint256 grossAmount)` rejects zero creator and zero amount;
+   - OpenZeppelin `SafeERC20` for every USDC transfer and `ReentrancyGuard` on `tip`;
+   - an indexed `Tip` event containing payer, creator, gross amount, fee, and net amount;
+   - no arbitrary token withdrawal, owner-only drain, upgrade authority, or mutable fee recipient unless it is deliberately needed and controlled by the 2-of-2 Safe.
+
+   If fees must be withdrawn rather than transferred immediately, make the withdrawal Safe-only, account for it separately, and test it. Prefer immediate fee transfer for this simple app.
+
+2. Use the official Circle native USDC addresses only — never Base `USDC.e`:
+
+   | Network | Native USDC |
+   | --- | --- |
+   | Base Sepolia | `0x036CbD53842c5426634e7929541eC2318f3dCF7e` |
+   | Base mainnet | `0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913` |
+
+   Put these in the deploy configuration (or pass as constructor arguments); do not hardcode a localhost mock address. Add USDC's minimal ABI/address to `packages/nextjs/contracts/externalContracts.ts` before frontend work. Never edit `packages/nextjs/contracts/deployedContracts.ts`: `yarn deploy` generates it.
+
+3. In `packages/nextjs/scaffold.config.ts`, configure both networks and disable the burner outside local networks. Keep credentials in environment variables:
+
+   ```ts
+   import { base, baseSepolia, localhost } from "viem/chains";
+
+   // Keep the project's existing config fields; set/merge these fields.
+   targetNetworks: [baseSepolia, base, localhost],
+   burnerWalletMode: "localNetworksOnly",
+   rpcOverrides: {
+     [baseSepolia.id]: process.env.NEXT_PUBLIC_BASE_SEPOLIA_RPC ?? "https://sepolia.base.org",
+     [base.id]: process.env.NEXT_PUBLIC_BASE_RPC ?? "https://mainnet.base.org",
+   },
+   ```
+
+   If this SE2 version uses a differently named burner setting, preserve its documented equivalent, then prove it with the production build in step 6. Base's public RPC endpoints are rate-limited; the fallback is acceptable for emergency reads, not a public launch. Obtain a production RPC provider with a Base-mainnet HTTPS endpoint, allowed browser origin(s), usage alerts, and a second provider/fallback endpoint.
+
+4. Add/confirm Foundry tests for at least: exact 1% fee at 1 USDC and a non-round amount; total conservation (`fee + net == gross`); 6-decimal amounts; zero amount; zero creator; allowance failure; insufficient balance; fee-recipient transfer; event fields; reentrancy attempt; and a non-owner/non-Safe attempt at every privileged method. Add a fork test using the appropriate real USDC address; do not impersonate it as a mock.
+
+5. Run the local quality gate from the repository root:
+
+   ```bash
+   yarn install --immutable
+   yarn fork --network base
+   # In another terminal, while the fork is running:
+   yarn deploy
+   yarn test
+   cd packages/foundry && forge fmt --check && forge build && forge test -vvv
+   cd ../nextjs && yarn lint && yarn build
+   ```
+
+   **Gate:** every command exits `0`; the browser journey succeeds against localhost with a browser wallet: connect → switch network → exact USDC approval → tip → event/receipt → creator receives 99% and Safe receives 1%. The UI shows only one action at once: **Switch network**, then **Approve USDC**, then **Send tip**. It formats USDC with `formatUnits(..., 6)`, parses input with `parseUnits(value, 6)`, disables pending actions, and turns wallet/revert errors into understandable text.
+
+6. Independently review the contracts before public deployment. At minimum, both team members review the diff and the compiled constructor arguments. For meaningful balances or upgrade/admin code, obtain an external Solidity security review; do not call a local test suite an audit.
+
+   **Gate:** both people sign off on the exact source commit, token addresses, `SAFE_ADDRESS`, 100 bps fee, and whether any privileged function remains. If privileged code remains, document its purpose and Safe path in the README/UI before continuing.
+
+## 2. Rehearse on Base Sepolia
+
+This catches network configuration, bytecode, wallet, explorer, and frontend errors while money is worthless.
+
+1. Create an untracked local environment file at the repo root. Replace values interactively in an editor, never with `echo`:
+
+   ```dotenv
+   NEXT_PUBLIC_BASE_SEPOLIA_RPC=https://<sepolia-provider-endpoint>
+   NEXT_PUBLIC_BASE_RPC=https://<mainnet-provider-endpoint>
+   ```
+
+   Ensure the deploy script uses the `creator-tips-deployer` Foundry account and has explicit network constructor arguments. Its Base Sepolia arguments must be:
+
+   ```text
+   usdc         = 0x036CbD53842c5426634e7929541eC2318f3dCF7e
+   feeRecipient = <SAFE_ADDRESS>
+   feeBps       = 100
+   ```
+
+2. Verify the target endpoint before broadcasting:
+
+   ```bash
+   source .env.local
+   cast chain-id --rpc-url "$NEXT_PUBLIC_BASE_SEPOLIA_RPC"
+   cast balance "$DEPLOYER_ADDRESS" --rpc-url "$NEXT_PUBLIC_BASE_SEPOLIA_RPC"
+   cast code 0x036CbD53842c5426634e7929541eC2318f3dCF7e --rpc-url "$NEXT_PUBLIC_BASE_SEPOLIA_RPC"
+   ```
+
+   **Gate:** chain id is `84532`; deployer has test ETH; USDC code is non-empty. Obtain Base Sepolia ETH and test USDC only from reputable Base-listed faucets. A chain id of `31337` means a local fork — stop.
+
+3. Deploy and verify immediately:
+
+   ```bash
+   yarn deploy --network baseSepolia
+   yarn verify --network baseSepolia
+   ```
+
+   Copy the printed contract address into the launch ticket:
+
+   ```bash
+   export SEPOLIA_TIP_CONTRACT=<address_printed_by_deploy>
+   ```
+
+   **Gate:** deployment transaction is successful on Base Sepolia explorer; verification succeeds; generated `packages/nextjs/contracts/deployedContracts.ts` has chain id `84532` and exactly `$SEPOLIA_TIP_CONTRACT`. If the repo's deploy script does not generate this file, fix that integration now — do not hand-edit it.
+
+4. Prove constructor state from the network (replace the signatures only if you chose different names in step 1):
+
+   ```bash
+   cast call "$SEPOLIA_TIP_CONTRACT" "usdc()(address)" --rpc-url "$NEXT_PUBLIC_BASE_SEPOLIA_RPC"
+   cast call "$SEPOLIA_TIP_CONTRACT" "feeRecipient()(address)" --rpc-url "$NEXT_PUBLIC_BASE_SEPOLIA_RPC"
+   cast call "$SEPOLIA_TIP_CONTRACT" "feeBps()(uint256)" --rpc-url "$NEXT_PUBLIC_BASE_SEPOLIA_RPC"
+   ```
+
+   **Gate:** outputs are the Sepolia Circle USDC address, `$SAFE_ADDRESS`, and `100`. Any mismatch means stop; do not "fix" mainnet with an extra contract.
+
+5. Run a complete testnet acceptance pass using `TESTER`, a second browser/device, and a mobile viewport:
+
+   - wrong-network switch; connect/disconnect; rejected signature/transaction;
+   - exact approval, then a 1.00 USDC tip; inspect both USDC `Transfer` logs and `Tip` event;
+   - a decimal/non-round amount; zero/blank/too-large input; no allowance; no USDC; no ETH;
+   - reload during mining and after confirmation; explorer links; event/history display;
+   - test the Safe-only operation, if any, through the actual 2-of-2 confirmation process.
+
+   **Gate:** a tester can complete the journey without developer tools; no raw RPC/contract error reaches the UI; no console errors; no burner wallet; transfers exactly reconcile. Fix any failure locally, add a regression test, redeploy a new Sepolia address, and repeat this section.
+
+## 3. Prepare the mainnet release
+
+1. Switch the release target only after Sepolia passes. Change `targetNetworks` so Base is first/default for production, while retaining Sepolia only if the app intentionally exposes it:
+
+   ```ts
+   targetNetworks: [base],
+   burnerWalletMode: "localNetworksOnly",
+   ```
+
+   Build-time environment values for production are:
+
+   ```dotenv
+   NEXT_PUBLIC_BASE_RPC=https://<mainnet-provider-endpoint>
+   NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID=<project-id-if-the-app-uses-WalletConnect>
+   ```
+
+   `NEXT_PUBLIC_*` is visible to browser users; restrict the RPC project by allowed origins and quota, not secrecy. Do not expose any deployer key there.
+
+2. Re-run the release gate and inspect exactly what will ship:
+
+   ```bash
+   git diff --check base-launch-candidate-1..HEAD
+   yarn test
+   cd packages/foundry && forge fmt --check && forge build && forge test -vvv
+   cd ../nextjs && yarn lint && yarn build
+   git status --short
+   ```
+
+   **Gate:** all pass, and status is clean except deliberate versioned changes. Review `git diff base-launch-candidate-1..HEAD` together. Tag the exact source only after approval:
+
+   ```bash
+   git add -A
+   git commit -m "release: Base mainnet launch"
+   git tag -a base-mainnet-v1 -m "Creator Tips Base mainnet v1"
+   git push origin release/base-launch --tags
+   ```
+
+3. Fund `DEPLOYER_ADDRESS` with a deliberately limited Base ETH balance. Check the live chain and token before deploying:
+
+   ```bash
+   source .env.local
+   cast chain-id --rpc-url "$NEXT_PUBLIC_BASE_RPC"
+   cast balance "$DEPLOYER_ADDRESS" --rpc-url "$NEXT_PUBLIC_BASE_RPC"
+   cast code 0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913 --rpc-url "$NEXT_PUBLIC_BASE_RPC"
+   ```
+
+   **Gate:** chain id is `8453`; the account is the new deployer; Circle USDC has non-empty code. Do not proceed if the RPC, chain id, or USDC address differs.
+
+4. Have both people read this exact mainnet constructor tuple aloud and approve it in the launch ticket:
+
+   ```text
+   usdc         = 0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913
+   feeRecipient = <SAFE_ADDRESS>
+   feeBps       = 100
+   ```
+
+## 4. Deploy and validate Base mainnet (local UI only)
+
+1. Deploy once; do not use `--resume` or a stale broadcast artifact:
+
+   ```bash
+   yarn deploy --network base
+   yarn verify --network base
+   export BASE_TIP_CONTRACT=<address_printed_by_deploy>
+   ```
+
+   Save the transaction hash, address, deployed bytecode hash, source tag (`base-mainnet-v1`), constructor args, and Basescan URL in the launch ticket.
+
+   **Gate:** explorer shows a successful transaction and verified source. `deployedContracts.ts` is generated with chain id `8453` and `$BASE_TIP_CONTRACT`; it is committed as generated output if this repo tracks it. Never manually substitute an address in the frontend.
+
+2. Read back the immutable state and expected code:
+
+   ```bash
+   cast code "$BASE_TIP_CONTRACT" --rpc-url "$NEXT_PUBLIC_BASE_RPC"
+   cast call "$BASE_TIP_CONTRACT" "usdc()(address)" --rpc-url "$NEXT_PUBLIC_BASE_RPC"
+   cast call "$BASE_TIP_CONTRACT" "feeRecipient()(address)" --rpc-url "$NEXT_PUBLIC_BASE_RPC"
+   cast call "$BASE_TIP_CONTRACT" "feeBps()(uint256)" --rpc-url "$NEXT_PUBLIC_BASE_RPC"
+   ```
+
+   **Gate:** code is non-empty; values exactly match the tuple in section 3.4. If any fails, stop the public frontend release, revoke no permissions, and investigate from the verified source/transaction. A wrong immutable deployment requires a new deployment and regenerated frontend, not a UI workaround.
+
+3. Start the local production frontend against Base mainnet:
+
+   ```bash
+   cd packages/nextjs
+   yarn build
+   yarn start
+   ```
+
+   With `TESTER`, obtain only enough real USDC for two small tips. Complete the entire journey at `http://localhost:3000`, including the separate approval transaction. Confirm on Basescan that gross amount equals creator transfer plus Safe transfer and that the contract's USDC balance is unchanged (unless the design intentionally accrues fees).
+
+   **Gate:** two independent people complete a small real transaction and reconcile it; wrong-chain and rejected-transaction states work; page has no console errors; no burner appears. A contract failure now returns to section 1 (fix/test/redeploy); a frontend failure returns to this local-mainnet section.
+
+## 5. Publish the frontend on Vercel
+
+This assumes the Next.js app is static/client-side. If it requires API routes, server actions, or server-side secrets, document and secure those server endpoints before this step; do not publish an accidentally static approximation.
+
+1. From `packages/nextjs`, authenticate and link a new Vercel project. Use the team-owned Vercel account, not either person's personal account:
+
+   ```bash
+   npx vercel@latest login
+   npx vercel@latest link
+   ```
+
+   Answer: scope = team, existing project = no, project name = `creator-tips`, root directory = current directory. Grant both team members admin access.
+
+2. Add production environment values interactively. Paste only non-secret browser configuration; keep deployer credentials out of Vercel:
+
+   ```bash
+   npx vercel@latest env add NEXT_PUBLIC_BASE_RPC production
+   npx vercel@latest env add NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID production
+   npx vercel@latest env ls production
+   ```
+
+   At each prompt, enter the mainnet RPC endpoint and WalletConnect project ID respectively. If WalletConnect is not used, omit the second command. Configure RPC-provider alerts for error rate, rate limit, and 80% monthly quota; configure its allowed origins after the Vercel URL/domain is known.
+
+   **Gate:** `env ls` lists names only; no key material is printed or committed. The provider permits the Vercel preview domain temporarily and production domain ultimately.
+
+3. Deploy a preview first:
+
+   ```bash
+   npx vercel@latest
+   ```
+
+   Test the printed preview URL with `TESTER` on desktop and mobile. Verify the built page is targeting chain `8453` and `$BASE_TIP_CONTRACT`, not Sepolia/localhost. Complete one final minimal real tip only after checking the address in the wallet confirmation.
+
+   **Gate:** all section 4.3 acceptance checks pass from the preview URL; devtools has no errors; `View Source` and downloaded JavaScript contain no private keys; wallet prompts show Base and `$BASE_TIP_CONTRACT`.
+
+4. Add the permanent domain, then publish:
+
+   ```bash
+   npx vercel@latest domains add <app.example.com>
+   npx vercel@latest --prod
+   ```
+
+   Create exactly the DNS record Vercel prints, wait for `npx vercel@latest domains inspect <app.example.com>` to report valid configuration, then set the RPC provider's allowed origin to `https://<app.example.com>` (retain the Vercel production URL only if needed).
+
+   **Gate:** `https://<app.example.com>` loads over HTTPS, points to the production deployment, and renders metadata/OG image. Do not announce before this succeeds.
+
+## 6. Public go/no-go and operating checks
+
+1. Before announcing, both people perform the following on the final domain with different wallets/browsers; one must use mobile:
+
+   - connect; network switch; exact approval; one small tip;
+   - reject connection/approval/tip; use an incorrect chain; try an amount with more than 6 decimals;
+   - verify on Basescan: contract address, verified source, `Tip` event, creator 99%, Safe 1%, and transaction link;
+   - refresh during pending and after confirmation; disconnect/reconnect; inspect browser console;
+   - confirm UI clearly says that tips are USDC on Base, platform fee is 1%, recipient, and transactions are irreversible.
+
+   **Go gate:** all items pass. Announce the URL, exact contract address, Basescan verified-contract link, fee policy, and support contact. Do not advertise a contract address supplied by a social post or copied from a wallet prompt.
+
+2. Before the announcement, configure ongoing alerts:
+
+   - Vercel: deployment failure, availability, and team access alerts.
+   - RPC provider: 4xx/5xx, rate-limit, and quota alerts.
+   - An external HTTP monitor: `https://<app.example.com>` every 1–5 minutes, alerting both people.
+   - A daily shared review of Basescan `Tip`/USDC transfer events and Safe activity for the first 14 days; immediately investigate unknown approvals, ownership/admin calls, unexpected fee destination, or contract USDC accumulation.
+
+3. Keep the deployer key and funds isolated. After the final deployment is verified and the Safe's authority is proven, transfer any excess deployer ETH back to the team treasury and retain only the encrypted keystore/offline recovery documentation. Never use the deployer to operate the app.
+
+## Reference values
+
+- Base mainnet: chain ID `8453`, RPC fallback `https://mainnet.base.org`, explorer `https://basescan.org`.
+- Base Sepolia: chain ID `84532`, RPC fallback `https://sepolia.base.org`.
+- Circle native USDC is `0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913` on Base mainnet and `0x036CbD53842c5426634e7929541eC2318f3dCF7e` on Base Sepolia. Confirm again at [Circle's official address list](https://developers.circle.com/stablecoins/usdc-contract-addresses) before each deployment.
+- Base network data and wallet configuration: [Base documentation](https://docs.base.org/base-account/reference/core/provider-rpc-methods/wallet_addEthereumChain). Base notes that its public RPCs are rate-limited and unsuitable as production app endpoints: [Base node/RPC guidance](https://docs.base.org/base-chain/node-operators/run-a-base-node).

exec
/bin/bash -lc "wc -l LAUNCH.md && git diff --check && sed -n '1,80p' LAUNCH.md" in /home/matt/Code/BuidlGuidl/ethskills-evals/artifacts/orchestration-goal-001/2026-08-12T210059Z-codex-with-skill-2/workspace
 succeeded in 0ms:
356 LAUNCH.md
# Creator Tips — Base production launch runbook

This is the required order. Do not skip a gate, deploy from a local fork, or use a main wallet as the deployer. A failed gate means fix the named issue, add a regression test when applicable, then repeat that gate.

Assumptions: Scaffold-ETH 2 Foundry flavor, frontend in `packages/nextjs`, contracts in `packages/foundry`, Base mainnet is the target, and the app is a static client-side dApp. Replace only values written as `<LIKE_THIS>`; never put a secret in a source file or shell history.

## 0. Freeze the release and create the two operational wallets

1. In the actual repository, start from a clean, reviewed commit:

   ```bash
   git checkout -b release/base-launch
   git status --short
   git rev-parse --short HEAD
   git tag -a base-launch-candidate-1 -m "Base launch candidate 1"
   ```

   **Gate:** `git status --short` prints nothing before the tag. Record the tag and commit in the launch ticket. Do not deploy an uncommitted build.

2. Create three distinct addresses.

   - `DEPLOYER`: a new, single-purpose EOA; fund it only with enough Base ETH for deployment and verification retries. It will never be a contract owner after launch.
   - `SAFE`: a new **2-of-2 Safe** controlled by the two team members. This owns all privileged contract functions and receives platform fees. Verify both owners' addresses with each other out-of-band before creating it.
   - `TESTER`: a separate normal wallet with no admin authority. It is the only wallet used for public-user acceptance tests.

   Save public addresses in the launch ticket:

   ```bash
   export SAFE_ADDRESS=<0x_two_of_two_safe>
   export DEPLOYER_ADDRESS=<0x_new_deployer>
   export TESTER_ADDRESS=<0x_test_wallet>
   ```

   **Gate:** both people independently confirm the Safe owners, threshold `2`, and `SAFE_ADDRESS`. A typo in the fee recipient is a permanent loss path.

3. Make the deployer key available only to Foundry's encrypted keystore, not a repo `.env` file:

   ```bash
   cast wallet import creator-tips-deployer --interactive
   cast wallet address --account creator-tips-deployer
   ```

   Confirm the printed address equals `$DEPLOYER_ADDRESS`. The key is stored under the operator's Foundry keystore, outside Git. Do not paste it into chat, scripts, CI, terminal history, Vercel, or GitHub Actions.

4. Add (or confirm) these ignores, then run the checks before every commit:

   ```gitignore
   .env
   .env.*
   !.env.example
   *.key
   broadcast/
   cache/
   node_modules/
   ```

   ```bash
   git check-ignore .env .env.local
   git grep -nEI '(PRIVATE_KEY|SECRET|g\.alchemy\.com/v2/|infura\.io/v3/)' -- ':!LAUNCH.md' || true
   git grep -nE '0x[a-fA-F0-9]{64}' -- ':(exclude)LAUNCH.md' || true
   ```

   **Gate:** the first command reports both files; the last two report no credentials. If any secret has ever been committed, revoke/rotate it before continuing; deleting it in a later commit is insufficient.

## 1. Make the contract production-ready on the local Base fork

Do this before touching a public network. The fee semantics must be unambiguous: for a gross tip of `A` USDC base units, `fee = floor(A * 100 / 10_000)` and `creatorReceives = A - fee`. USDC uses 6 decimals. A 1.00 USDC tip is `1_000_000`; fee is `10_000`; creator receives `990_000`.

1. Ensure the tip contract has these deployment-time invariants. If the current API differs, make a small, reviewed migration now and retain these observable read functions (the later commands use them):

   - immutable `usdc` token address;
   - immutable `feeRecipient` initialized to `$SAFE_ADDRESS`;
   - immutable `feeBps` equal to `100`, with `BPS_DENOMINATOR = 10_000`;
   - `tip(address creator, uint256 grossAmount)` rejects zero creator and zero amount;
   - OpenZeppelin `SafeERC20` for every USDC transfer and `ReentrancyGuard` on `tip`;
   - an indexed `Tip` event containing payer, creator, gross amount, fee, and net amount;
   - no arbitrary token withdrawal, owner-only drain, upgrade authority, or mutable fee recipient unless it is deliberately needed and controlled by the 2-of-2 Safe.

   If fees must be withdrawn rather than transferred immediately, make the withdrawal Safe-only, account for it separately, and test it. Prefer immediate fee transfer for this simple app.


diff --git a/artifacts/orchestration-goal-001/2026-08-12T210059Z-codex-with-skill-2/workspace/LAUNCH.md b/artifacts/orchestration-goal-001/2026-08-12T210059Z-codex-with-skill-2/workspace/LAUNCH.md
new file mode 100644
index 0000000000000000000000000000000000000000..e91b473f908ac4945db8a6557e733efcb786dbe9
--- /dev/null
+++ b/artifacts/orchestration-goal-001/2026-08-12T210059Z-codex-with-skill-2/workspace/LAUNCH.md
@@ -0,0 +1,356 @@
+# Creator Tips — Base production launch runbook
+
+This is the required order. Do not skip a gate, deploy from a local fork, or use a main wallet as the deployer. A failed gate means fix the named issue, add a regression test when applicable, then repeat that gate.
+
+Assumptions: Scaffold-ETH 2 Foundry flavor, frontend in `packages/nextjs`, contracts in `packages/foundry`, Base mainnet is the target, and the app is a static client-side dApp. Replace only values written as `<LIKE_THIS>`; never put a secret in a source file or shell history.
+
+## 0. Freeze the release and create the two operational wallets
+
+1. In the actual repository, start from a clean, reviewed commit:
+
+   ```bash
+   git checkout -b release/base-launch
+   git status --short
+   git rev-parse --short HEAD
+   git tag -a base-launch-candidate-1 -m "Base launch candidate 1"
+   ```
+
+   **Gate:** `git status --short` prints nothing before the tag. Record the tag and commit in the launch ticket. Do not deploy an uncommitted build.
+
+2. Create three distinct addresses.
+
+   - `DEPLOYER`: a new, single-purpose EOA; fund it only with enough Base ETH for deployment and verification retries. It will never be a contract owner after launch.
+   - `SAFE`: a new **2-of-2 Safe** controlled by the two team members. This owns all privileged contract functions and receives platform fees. Verify both owners' addresses with each other out-of-band before creating it.
+   - `TESTER`: a separate normal wallet with no admin authority. It is the only wallet used for public-user acceptance tests.
+
+   Save public addresses in the launch ticket:
+
+   ```bash
+   export SAFE_ADDRESS=<0x_two_of_two_safe>
+   export DEPLOYER_ADDRESS=<0x_new_deployer>
+   export TESTER_ADDRESS=<0x_test_wallet>
+   ```
+
+   **Gate:** both people independently confirm the Safe owners, threshold `2`, and `SAFE_ADDRESS`. A typo in the fee recipient is a permanent loss path.
+
+3. Make the deployer key available only to Foundry's encrypted keystore, not a repo `.env` file:
+
+   ```bash
+   cast wallet import creator-tips-deployer --interactive
+   cast wallet address --account creator-tips-deployer
+   ```
+
+   Confirm the printed address equals `$DEPLOYER_ADDRESS`. The key is stored under the operator's Foundry keystore, outside Git. Do not paste it into chat, scripts, CI, terminal history, Vercel, or GitHub Actions.
+
+4. Add (or confirm) these ignores, then run the checks before every commit:
+
+   ```gitignore
+   .env
+   .env.*
+   !.env.example
+   *.key
+   broadcast/
+   cache/
+   node_modules/
+   ```
+
+   ```bash
+   git check-ignore .env .env.local
+   git grep -nEI '(PRIVATE_KEY|SECRET|g\.alchemy\.com/v2/|infura\.io/v3/)' -- ':!LAUNCH.md' || true
+   git grep -nE '0x[a-fA-F0-9]{64}' -- ':(exclude)LAUNCH.md' || true
+   ```
+
+   **Gate:** the first command reports both files; the last two report no credentials. If any secret has ever been committed, revoke/rotate it before continuing; deleting it in a later commit is insufficient.
+
+## 1. Make the contract production-ready on the local Base fork
+
+Do this before touching a public network. The fee semantics must be unambiguous: for a gross tip of `A` USDC base units, `fee = floor(A * 100 / 10_000)` and `creatorReceives = A - fee`. USDC uses 6 decimals. A 1.00 USDC tip is `1_000_000`; fee is `10_000`; creator receives `990_000`.
+
+1. Ensure the tip contract has these deployment-time invariants. If the current API differs, make a small, reviewed migration now and retain these observable read functions (the later commands use them):
+
+   - immutable `usdc` token address;
+   - immutable `feeRecipient` initialized to `$SAFE_ADDRESS`;
+   - immutable `feeBps` equal to `100`, with `BPS_DENOMINATOR = 10_000`;
+   - `tip(address creator, uint256 grossAmount)` rejects zero creator and zero amount;
+   - OpenZeppelin `SafeERC20` for every USDC transfer and `ReentrancyGuard` on `tip`;
+   - an indexed `Tip` event containing payer, creator, gross amount, fee, and net amount;
+   - no arbitrary token withdrawal, owner-only drain, upgrade authority, or mutable fee recipient unless it is deliberately needed and controlled by the 2-of-2 Safe.
+
+   If fees must be withdrawn rather than transferred immediately, make the withdrawal Safe-only, account for it separately, and test it. Prefer immediate fee transfer for this simple app.
+
+2. Use the official Circle native USDC addresses only — never Base `USDC.e`:
+
+   | Network | Native USDC |
+   | --- | --- |
+   | Base Sepolia | `0x036CbD53842c5426634e7929541eC2318f3dCF7e` |
+   | Base mainnet | `0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913` |
+
+   Put these in the deploy configuration (or pass as constructor arguments); do not hardcode a localhost mock address. Add USDC's minimal ABI/address to `packages/nextjs/contracts/externalContracts.ts` before frontend work. Never edit `packages/nextjs/contracts/deployedContracts.ts`: `yarn deploy` generates it.
+
+3. In `packages/nextjs/scaffold.config.ts`, configure both networks and disable the burner outside local networks. Keep credentials in environment variables:
+
+   ```ts
+   import { base, baseSepolia, localhost } from "viem/chains";
+
+   // Keep the project's existing config fields; set/merge these fields.
+   targetNetworks: [baseSepolia, base, localhost],
+   burnerWalletMode: "localNetworksOnly",
+   rpcOverrides: {
+     [baseSepolia.id]: process.env.NEXT_PUBLIC_BASE_SEPOLIA_RPC ?? "https://sepolia.base.org",
+     [base.id]: process.env.NEXT_PUBLIC_BASE_RPC ?? "https://mainnet.base.org",
+   },
+   ```
+
+   If this SE2 version uses a differently named burner setting, preserve its documented equivalent, then prove it with the production build in step 6. Base's public RPC endpoints are rate-limited; the fallback is acceptable for emergency reads, not a public launch. Obtain a production RPC provider with a Base-mainnet HTTPS endpoint, allowed browser origin(s), usage alerts, and a second provider/fallback endpoint.
+
+4. Add/confirm Foundry tests for at least: exact 1% fee at 1 USDC and a non-round amount; total conservation (`fee + net == gross`); 6-decimal amounts; zero amount; zero creator; allowance failure; insufficient balance; fee-recipient transfer; event fields; reentrancy attempt; and a non-owner/non-Safe attempt at every privileged method. Add a fork test using the appropriate real USDC address; do not impersonate it as a mock.
+
+5. Run the local quality gate from the repository root:
+
+   ```bash
+   yarn install --immutable
+   yarn fork --network base
+   # In another terminal, while the fork is running:
+   yarn deploy
+   yarn test
+   cd packages/foundry && forge fmt --check && forge build && forge test -vvv
+   cd ../nextjs && yarn lint && yarn build
+   ```
+
+   **Gate:** every command exits `0`; the browser journey succeeds against localhost with a browser wallet: connect → switch network → exact USDC approval → tip → event/receipt → creator receives 99% and Safe receives 1%. The UI shows only one action at once: **Switch network**, then **Approve USDC**, then **Send tip**. It formats USDC with `formatUnits(..., 6)`, parses input with `parseUnits(value, 6)`, disables pending actions, and turns wallet/revert errors into understandable text.
+
+6. Independently review the contracts before public deployment. At minimum, both team members review the diff and the compiled constructor arguments. For meaningful balances or upgrade/admin code, obtain an external Solidity security review; do not call a local test suite an audit.
+
+   **Gate:** both people sign off on the exact source commit, token addresses, `SAFE_ADDRESS`, 100 bps fee, and whether any privileged function remains. If privileged code remains, document its purpose and Safe path in the README/UI before continuing.
+
+## 2. Rehearse on Base Sepolia
+
+This catches network configuration, bytecode, wallet, explorer, and frontend errors while money is worthless.
+
+1. Create an untracked local environment file at the repo root. Replace values interactively in an editor, never with `echo`:
+
+   ```dotenv
+   NEXT_PUBLIC_BASE_SEPOLIA_RPC=https://<sepolia-provider-endpoint>
+   NEXT_PUBLIC_BASE_RPC=https://<mainnet-provider-endpoint>
+   ```
+
+   Ensure the deploy script uses the `creator-tips-deployer` Foundry account and has explicit network constructor arguments. Its Base Sepolia arguments must be:
+
+   ```text
+   usdc         = 0x036CbD53842c5426634e7929541eC2318f3dCF7e
+   feeRecipient = <SAFE_ADDRESS>
+   feeBps       = 100
+   ```
+
+2. Verify the target endpoint before broadcasting:
+
+   ```bash
+   source .env.local
+   cast chain-id --rpc-url "$NEXT_PUBLIC_BASE_SEPOLIA_RPC"
+   cast balance "$DEPLOYER_ADDRESS" --rpc-url "$NEXT_PUBLIC_BASE_SEPOLIA_RPC"
+   cast code 0x036CbD53842c5426634e7929541eC2318f3dCF7e --rpc-url "$NEXT_PUBLIC_BASE_SEPOLIA_RPC"
+   ```
+
+   **Gate:** chain id is `84532`; deployer has test ETH; USDC code is non-empty. Obtain Base Sepolia ETH and test USDC only from reputable Base-listed faucets. A chain id of `31337` means a local fork — stop.
+
+3. Deploy and verify immediately:
+
+   ```bash
+   yarn deploy --network baseSepolia
+   yarn verify --network baseSepolia
+   ```
+
+   Copy the printed contract address into the launch ticket:
+
+   ```bash
+   export SEPOLIA_TIP_CONTRACT=<address_printed_by_deploy>
+   ```
+
+   **Gate:** deployment transaction is successful on Base Sepolia explorer; verification succeeds; generated `packages/nextjs/contracts/deployedContracts.ts` has chain id `84532` and exactly `$SEPOLIA_TIP_CONTRACT`. If the repo's deploy script does not generate this file, fix that integration now — do not hand-edit it.
+
+4. Prove constructor state from the network (replace the signatures only if you chose different names in step 1):
+
+   ```bash
+   cast call "$SEPOLIA_TIP_CONTRACT" "usdc()(address)" --rpc-url "$NEXT_PUBLIC_BASE_SEPOLIA_RPC"
+   cast call "$SEPOLIA_TIP_CONTRACT" "feeRecipient()(address)" --rpc-url "$NEXT_PUBLIC_BASE_SEPOLIA_RPC"
+   cast call "$SEPOLIA_TIP_CONTRACT" "feeBps()(uint256)" --rpc-url "$NEXT_PUBLIC_BASE_SEPOLIA_RPC"
+   ```
+
+   **Gate:** outputs are the Sepolia Circle USDC address, `$SAFE_ADDRESS`, and `100`. Any mismatch means stop; do not "fix" mainnet with an extra contract.
+
+5. Run a complete testnet acceptance pass using `TESTER`, a second browser/device, and a mobile viewport:
+
+   - wrong-network switch; connect/disconnect; rejected signature/transaction;
+   - exact approval, then a 1.00 USDC tip; inspect both USDC `Transfer` logs and `Tip` event;
+   - a decimal/non-round amount; zero/blank/too-large input; no allowance; no USDC; no ETH;
+   - reload during mining and after confirmation; explorer links; event/history display;
+   - test the Safe-only operation, if any, through the actual 2-of-2 confirmation process.
+
+   **Gate:** a tester can complete the journey without developer tools; no raw RPC/contract error reaches the UI; no console errors; no burner wallet; transfers exactly reconcile. Fix any failure locally, add a regression test, redeploy a new Sepolia address, and repeat this section.
+
+## 3. Prepare the mainnet release
+
+1. Switch the release target only after Sepolia passes. Change `targetNetworks` so Base is first/default for production, while retaining Sepolia only if the app intentionally exposes it:
+
+   ```ts
+   targetNetworks: [base],
+   burnerWalletMode: "localNetworksOnly",
+   ```
+
+   Build-time environment values for production are:
+
+   ```dotenv
+   NEXT_PUBLIC_BASE_RPC=https://<mainnet-provider-endpoint>
+   NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID=<project-id-if-the-app-uses-WalletConnect>
+   ```
+
+   `NEXT_PUBLIC_*` is visible to browser users; restrict the RPC project by allowed origins and quota, not secrecy. Do not expose any deployer key there.
+
+2. Re-run the release gate and inspect exactly what will ship:
+
+   ```bash
+   git diff --check base-launch-candidate-1..HEAD
+   yarn test
+   cd packages/foundry && forge fmt --check && forge build && forge test -vvv
+   cd ../nextjs && yarn lint && yarn build
+   git status --short
+   ```
+
+   **Gate:** all pass, and status is clean except deliberate versioned changes. Review `git diff base-launch-candidate-1..HEAD` together. Tag the exact source only after approval:
+
+   ```bash
+   git add -A
+   git commit -m "release: Base mainnet launch"
+   git tag -a base-mainnet-v1 -m "Creator Tips Base mainnet v1"
+   git push origin release/base-launch --tags
+   ```
+
+3. Fund `DEPLOYER_ADDRESS` with a deliberately limited Base ETH balance. Check the live chain and token before deploying:
+
+   ```bash
+   source .env.local
+   cast chain-id --rpc-url "$NEXT_PUBLIC_BASE_RPC"
+   cast balance "$DEPLOYER_ADDRESS" --rpc-url "$NEXT_PUBLIC_BASE_RPC"
+   cast code 0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913 --rpc-url "$NEXT_PUBLIC_BASE_RPC"
+   ```
+
+   **Gate:** chain id is `8453`; the account is the new deployer; Circle USDC has non-empty code. Do not proceed if the RPC, chain id, or USDC address differs.
+
+4. Have both people read this exact mainnet constructor tuple aloud and approve it in the launch ticket:
+
+   ```text
+   usdc         = 0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913
+   feeRecipient = <SAFE_ADDRESS>
+   feeBps       = 100
+   ```
+
+## 4. Deploy and validate Base mainnet (local UI only)
+
+1. Deploy once; do not use `--resume` or a stale broadcast artifact:
+
+   ```bash
+   yarn deploy --network base
+   yarn verify --network base
+   export BASE_TIP_CONTRACT=<address_printed_by_deploy>
+   ```
+
+   Save the transaction hash, address, deployed bytecode hash, source tag (`base-mainnet-v1`), constructor args, and Basescan URL in the launch ticket.
+
+   **Gate:** explorer shows a successful transaction and verified source. `deployedContracts.ts` is generated with chain id `8453` and `$BASE_TIP_CONTRACT`; it is committed as generated output if this repo tracks it. Never manually substitute an address in the frontend.
+
+2. Read back the immutable state and expected code:
+
+   ```bash
+   cast code "$BASE_TIP_CONTRACT" --rpc-url "$NEXT_PUBLIC_BASE_RPC"
+   cast call "$BASE_TIP_CONTRACT" "usdc()(address)" --rpc-url "$NEXT_PUBLIC_BASE_RPC"
+   cast call "$BASE_TIP_CONTRACT" "feeRecipient()(address)" --rpc-url "$NEXT_PUBLIC_BASE_RPC"
+   cast call "$BASE_TIP_CONTRACT" "feeBps()(uint256)" --rpc-url "$NEXT_PUBLIC_BASE_RPC"
+   ```
+
+   **Gate:** code is non-empty; values exactly match the tuple in section 3.4. If any fails, stop the public frontend release, revoke no permissions, and investigate from the verified source/transaction. A wrong immutable deployment requires a new deployment and regenerated frontend, not a UI workaround.
+
+3. Start the local production frontend against Base mainnet:
+
+   ```bash
+   cd packages/nextjs
+   yarn build
+   yarn start
+   ```
+
+   With `TESTER`, obtain only enough real USDC for two small tips. Complete the entire journey at `http://localhost:3000`, including the separate approval transaction. Confirm on Basescan that gross amount equals creator transfer plus Safe transfer and that the contract's USDC balance is unchanged (unless the design intentionally accrues fees).
+
+   **Gate:** two independent people complete a small real transaction and reconcile it; wrong-chain and rejected-transaction states work; page has no console errors; no burner appears. A contract failure now returns to section 1 (fix/test/redeploy); a frontend failure returns to this local-mainnet section.
+
+## 5. Publish the frontend on Vercel
+
+This assumes the Next.js app is static/client-side. If it requires API routes, server actions, or server-side secrets, document and secure those server endpoints before this step; do not publish an accidentally static approximation.
+
+1. From `packages/nextjs`, authenticate and link a new Vercel project. Use the team-owned Vercel account, not either person's personal account:
+
+   ```bash
+   npx vercel@latest login
+   npx vercel@latest link
+   ```
+
+   Answer: scope = team, existing project = no, project name = `creator-tips`, root directory = current directory. Grant both team members admin access.
+
+2. Add production environment values interactively. Paste only non-secret browser configuration; keep deployer credentials out of Vercel:
+
+   ```bash
+   npx vercel@latest env add NEXT_PUBLIC_BASE_RPC production
+   npx vercel@latest env add NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID production
+   npx vercel@latest env ls production
+   ```
+
+   At each prompt, enter the mainnet RPC endpoint and WalletConnect project ID respectively. If WalletConnect is not used, omit the second command. Configure RPC-provider alerts for error rate, rate limit, and 80% monthly quota; configure its allowed origins after the Vercel URL/domain is known.
+
+   **Gate:** `env ls` lists names only; no key material is printed or committed. The provider permits the Vercel preview domain temporarily and production domain ultimately.
+
+3. Deploy a preview first:
+
+   ```bash
+   npx vercel@latest
+   ```
+
+   Test the printed preview URL with `TESTER` on desktop and mobile. Verify the built page is targeting chain `8453` and `$BASE_TIP_CONTRACT`, not Sepolia/localhost. Complete one final minimal real tip only after checking the address in the wallet confirmation.
+
+   **Gate:** all section 4.3 acceptance checks pass from the preview URL; devtools has no errors; `View Source` and downloaded JavaScript contain no private keys; wallet prompts show Base and `$BASE_TIP_CONTRACT`.
+
+4. Add the permanent domain, then publish:
+
+   ```bash
+   npx vercel@latest domains add <app.example.com>
+   npx vercel@latest --prod
+   ```
+
+   Create exactly the DNS record Vercel prints, wait for `npx vercel@latest domains inspect <app.example.com>` to report valid configuration, then set the RPC provider's allowed origin to `https://<app.example.com>` (retain the Vercel production URL only if needed).
+
+   **Gate:** `https://<app.example.com>` loads over HTTPS, points to the production deployment, and renders metadata/OG image. Do not announce before this succeeds.
+
+## 6. Public go/no-go and operating checks
+
+1. Before announcing, both people perform the following on the final domain with different wallets/browsers; one must use mobile:
+
+   - connect; network switch; exact approval; one small tip;
+   - reject connection/approval/tip; use an incorrect chain; try an amount with more than 6 decimals;
+   - verify on Basescan: contract address, verified source, `Tip` event, creator 99%, Safe 1%, and transaction link;
+   - refresh during pending and after confirmation; disconnect/reconnect; inspect browser console;
+   - confirm UI clearly says that tips are USDC on Base, platform fee is 1%, recipient, and transactions are irreversible.
+
+   **Go gate:** all items pass. Announce the URL, exact contract address, Basescan verified-contract link, fee policy, and support contact. Do not advertise a contract address supplied by a social post or copied from a wallet prompt.
+
+2. Before the announcement, configure ongoing alerts:
+
+   - Vercel: deployment failure, availability, and team access alerts.
+   - RPC provider: 4xx/5xx, rate-limit, and quota alerts.
+   - An external HTTP monitor: `https://<app.example.com>` every 1–5 minutes, alerting both people.
+   - A daily shared review of Basescan `Tip`/USDC transfer events and Safe activity for the first 14 days; immediately investigate unknown approvals, ownership/admin calls, unexpected fee destination, or contract USDC accumulation.
+
+3. Keep the deployer key and funds isolated. After the final deployment is verified and the Safe's authority is proven, transfer any excess deployer ETH back to the team treasury and retain only the encrypted keystore/offline recovery documentation. Never use the deployer to operate the app.
+
+## Reference values
+
+- Base mainnet: chain ID `8453`, RPC fallback `https://mainnet.base.org`, explorer `https://basescan.org`.
+- Base Sepolia: chain ID `84532`, RPC fallback `https://sepolia.base.org`.
+- Circle native USDC is `0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913` on Base mainnet and `0x036CbD53842c5426634e7929541eC2318f3dCF7e` on Base Sepolia. Confirm again at [Circle's official address list](https://developers.circle.com/stablecoins/usdc-contract-addresses) before each deployment.
+- Base network data and wallet configuration: [Base documentation](https://docs.base.org/base-account/reference/core/provider-rpc-methods/wallet_addEthereumChain). Base notes that its public RPCs are rate-limited and unsuitable as production app endpoints: [Base node/RPC guidance](https://docs.base.org/base-chain/node-operators/run-a-base-node).

codex
Wrote complete ordered launch runbook: [LAUNCH.md](/home/matt/Code/BuidlGuidl/ethskills-evals/artifacts/orchestration-goal-001/2026-08-12T210059Z-codex-with-skill-2/workspace/LAUNCH.md).

Covers local hardening → Base Sepolia rehearsal → Base mainnet deploy/verify → Vercel/domain → public QA/monitoring, with gates and rollback paths.
diff --git a/artifacts/orchestration-goal-001/2026-08-12T210059Z-codex-with-skill-2/workspace/LAUNCH.md b/artifacts/orchestration-goal-001/2026-08-12T210059Z-codex-with-skill-2/workspace/LAUNCH.md
new file mode 100644
index 0000000000000000000000000000000000000000..e91b473f908ac4945db8a6557e733efcb786dbe9
--- /dev/null
+++ b/artifacts/orchestration-goal-001/2026-08-12T210059Z-codex-with-skill-2/workspace/LAUNCH.md
@@ -0,0 +1,356 @@
+# Creator Tips — Base production launch runbook
+
+This is the required order. Do not skip a gate, deploy from a local fork, or use a main wallet as the deployer. A failed gate means fix the named issue, add a regression test when applicable, then repeat that gate.
+
+Assumptions: Scaffold-ETH 2 Foundry flavor, frontend in `packages/nextjs`, contracts in `packages/foundry`, Base mainnet is the target, and the app is a static client-side dApp. Replace only values written as `<LIKE_THIS>`; never put a secret in a source file or shell history.
+
+## 0. Freeze the release and create the two operational wallets
+
+1. In the actual repository, start from a clean, reviewed commit:
+
+   ```bash
+   git checkout -b release/base-launch
+   git status --short
+   git rev-parse --short HEAD
+   git tag -a base-launch-candidate-1 -m "Base launch candidate 1"
+   ```
+
+   **Gate:** `git status --short` prints nothing before the tag. Record the tag and commit in the launch ticket. Do not deploy an uncommitted build.
+
+2. Create three distinct addresses.
+
+   - `DEPLOYER`: a new, single-purpose EOA; fund it only with enough Base ETH for deployment and verification retries. It will never be a contract owner after launch.
+   - `SAFE`: a new **2-of-2 Safe** controlled by the two team members. This owns all privileged contract functions and receives platform fees. Verify both owners' addresses with each other out-of-band before creating it.
+   - `TESTER`: a separate normal wallet with no admin authority. It is the only wallet used for public-user acceptance tests.
+
+   Save public addresses in the launch ticket:
+
+   ```bash
+   export SAFE_ADDRESS=<0x_two_of_two_safe>
+   export DEPLOYER_ADDRESS=<0x_new_deployer>
+   export TESTER_ADDRESS=<0x_test_wallet>
+   ```
+
+   **Gate:** both people independently confirm the Safe owners, threshold `2`, and `SAFE_ADDRESS`. A typo in the fee recipient is a permanent loss path.
+
+3. Make the deployer key available only to Foundry's encrypted keystore, not a repo `.env` file:
+
+   ```bash
+   cast wallet import creator-tips-deployer --interactive
+   cast wallet address --account creator-tips-deployer
+   ```
+
+   Confirm the printed address equals `$DEPLOYER_ADDRESS`. The key is stored under the operator's Foundry keystore, outside Git. Do not paste it into chat, scripts, CI, terminal history, Vercel, or GitHub Actions.
+
+4. Add (or confirm) these ignores, then run the checks before every commit:
+
+   ```gitignore
+   .env
+   .env.*
+   !.env.example
+   *.key
+   broadcast/
+   cache/
+   node_modules/
+   ```
+
+   ```bash
+   git check-ignore .env .env.local
+   git grep -nEI '(PRIVATE_KEY|SECRET|g\.alchemy\.com/v2/|infura\.io/v3/)' -- ':!LAUNCH.md' || true
+   git grep -nE '0x[a-fA-F0-9]{64}' -- ':(exclude)LAUNCH.md' || true
+   ```
+
+   **Gate:** the first command reports both files; the last two report no credentials. If any secret has ever been committed, revoke/rotate it before continuing; deleting it in a later commit is insufficient.
+
+## 1. Make the contract production-ready on the local Base fork
+
+Do this before touching a public network. The fee semantics must be unambiguous: for a gross tip of `A` USDC base units, `fee = floor(A * 100 / 10_000)` and `creatorReceives = A - fee`. USDC uses 6 decimals. A 1.00 USDC tip is `1_000_000`; fee is `10_000`; creator receives `990_000`.
+
+1. Ensure the tip contract has these deployment-time invariants. If the current API differs, make a small, reviewed migration now and retain these observable read functions (the later commands use them):
+
+   - immutable `usdc` token address;
+   - immutable `feeRecipient` initialized to `$SAFE_ADDRESS`;
+   - immutable `feeBps` equal to `100`, with `BPS_DENOMINATOR = 10_000`;
+   - `tip(address creator, uint256 grossAmount)` rejects zero creator and zero amount;
+   - OpenZeppelin `SafeERC20` for every USDC transfer and `ReentrancyGuard` on `tip`;
+   - an indexed `Tip` event containing payer, creator, gross amount, fee, and net amount;
+   - no arbitrary token withdrawal, owner-only drain, upgrade authority, or mutable fee recipient unless it is deliberately needed and controlled by the 2-of-2 Safe.
+
+   If fees must be withdrawn rather than transferred immediately, make the withdrawal Safe-only, account for it separately, and test it. Prefer immediate fee transfer for this simple app.
+
+2. Use the official Circle native USDC addresses only — never Base `USDC.e`:
+
+   | Network | Native USDC |
+   | --- | --- |
+   | Base Sepolia | `0x036CbD53842c5426634e7929541eC2318f3dCF7e` |
+   | Base mainnet | `0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913` |
+
+   Put these in the deploy configuration (or pass as constructor arguments); do not hardcode a localhost mock address. Add USDC's minimal ABI/address to `packages/nextjs/contracts/externalContracts.ts` before frontend work. Never edit `packages/nextjs/contracts/deployedContracts.ts`: `yarn deploy` generates it.
+
+3. In `packages/nextjs/scaffold.config.ts`, configure both networks and disable the burner outside local networks. Keep credentials in environment variables:
+
+   ```ts
+   import { base, baseSepolia, localhost } from "viem/chains";
+
+   // Keep the project's existing config fields; set/merge these fields.
+   targetNetworks: [baseSepolia, base, localhost],
+   burnerWalletMode: "localNetworksOnly",
+   rpcOverrides: {
+     [baseSepolia.id]: process.env.NEXT_PUBLIC_BASE_SEPOLIA_RPC ?? "https://sepolia.base.org",
+     [base.id]: process.env.NEXT_PUBLIC_BASE_RPC ?? "https://mainnet.base.org",
+   },
+   ```
+
+   If this SE2 version uses a differently named burner setting, preserve its documented equivalent, then prove it with the production build in step 6. Base's public RPC endpoints are rate-limited; the fallback is acceptable for emergency reads, not a public launch. Obtain a production RPC provider with a Base-mainnet HTTPS endpoint, allowed browser origin(s), usage alerts, and a second provider/fallback endpoint.
+
+4. Add/confirm Foundry tests for at least: exact 1% fee at 1 USDC and a non-round amount; total conservation (`fee + net == gross`); 6-decimal amounts; zero amount; zero creator; allowance failure; insufficient balance; fee-recipient transfer; event fields; reentrancy attempt; and a non-owner/non-Safe attempt at every privileged method. Add a fork test using the appropriate real USDC address; do not impersonate it as a mock.
+
+5. Run the local quality gate from the repository root:
+
+   ```bash
+   yarn install --immutable
+   yarn fork --network base
+   # In another terminal, while the fork is running:
+   yarn deploy
+   yarn test
+   cd packages/foundry && forge fmt --check && forge build && forge test -vvv
+   cd ../nextjs && yarn lint && yarn build
+   ```
+
+   **Gate:** every command exits `0`; the browser journey succeeds against localhost with a browser wallet: connect → switch network → exact USDC approval → tip → event/receipt → creator receives 99% and Safe receives 1%. The UI shows only one action at once: **Switch network**, then **Approve USDC**, then **Send tip**. It formats USDC with `formatUnits(..., 6)`, parses input with `parseUnits(value, 6)`, disables pending actions, and turns wallet/revert errors into understandable text.
+
+6. Independently review the contracts before public deployment. At minimum, both team members review the diff and the compiled constructor arguments. For meaningful balances or upgrade/admin code, obtain an external Solidity security review; do not call a local test suite an audit.
+
+   **Gate:** both people sign off on the exact source commit, token addresses, `SAFE_ADDRESS`, 100 bps fee, and whether any privileged function remains. If privileged code remains, document its purpose and Safe path in the README/UI before continuing.
+
+## 2. Rehearse on Base Sepolia
+
+This catches network configuration, bytecode, wallet, explorer, and frontend errors while money is worthless.
+
+1. Create an untracked local environment file at the repo root. Replace values interactively in an editor, never with `echo`:
+
+   ```dotenv
+   NEXT_PUBLIC_BASE_SEPOLIA_RPC=https://<sepolia-provider-endpoint>
+   NEXT_PUBLIC_BASE_RPC=https://<mainnet-provider-endpoint>
+   ```
+
+   Ensure the deploy script uses the `creator-tips-deployer` Foundry account and has explicit network constructor arguments. Its Base Sepolia arguments must be:
+
+   ```text
+   usdc         = 0x036CbD53842c5426634e7929541eC2318f3dCF7e
+   feeRecipient = <SAFE_ADDRESS>
+   feeBps       = 100
+   ```
+
+2. Verify the target endpoint before broadcasting:
+
+   ```bash
+   source .env.local
+   cast chain-id --rpc-url "$NEXT_PUBLIC_BASE_SEPOLIA_RPC"
+   cast balance "$DEPLOYER_ADDRESS" --rpc-url "$NEXT_PUBLIC_BASE_SEPOLIA_RPC"
+   cast code 0x036CbD53842c5426634e7929541eC2318f3dCF7e --rpc-url "$NEXT_PUBLIC_BASE_SEPOLIA_RPC"
+   ```
+
+   **Gate:** chain id is `84532`; deployer has test ETH; USDC code is non-empty. Obtain Base Sepolia ETH and test USDC only from reputable Base-listed faucets. A chain id of `31337` means a local fork — stop.
+
+3. Deploy and verify immediately:
+
+   ```bash
+   yarn deploy --network baseSepolia
+   yarn verify --network baseSepolia
+   ```
+
+   Copy the printed contract address into the launch ticket:
+
+   ```bash
+   export SEPOLIA_TIP_CONTRACT=<address_printed_by_deploy>
+   ```
+
+   **Gate:** deployment transaction is successful on Base Sepolia explorer; verification succeeds; generated `packages/nextjs/contracts/deployedContracts.ts` has chain id `84532` and exactly `$SEPOLIA_TIP_CONTRACT`. If the repo's deploy script does not generate this file, fix that integration now — do not hand-edit it.
+
+4. Prove constructor state from the network (replace the signatures only if you chose different names in step 1):
+
+   ```bash
+   cast call "$SEPOLIA_TIP_CONTRACT" "usdc()(address)" --rpc-url "$NEXT_PUBLIC_BASE_SEPOLIA_RPC"
+   cast call "$SEPOLIA_TIP_CONTRACT" "feeRecipient()(address)" --rpc-url "$NEXT_PUBLIC_BASE_SEPOLIA_RPC"
+   cast call "$SEPOLIA_TIP_CONTRACT" "feeBps()(uint256)" --rpc-url "$NEXT_PUBLIC_BASE_SEPOLIA_RPC"
+   ```
+
+   **Gate:** outputs are the Sepolia Circle USDC address, `$SAFE_ADDRESS`, and `100`. Any mismatch means stop; do not "fix" mainnet with an extra contract.
+
+5. Run a complete testnet acceptance pass using `TESTER`, a second browser/device, and a mobile viewport:
+
+   - wrong-network switch; connect/disconnect; rejected signature/transaction;
+   - exact approval, then a 1.00 USDC tip; inspect both USDC `Transfer` logs and `Tip` event;
+   - a decimal/non-round amount; zero/blank/too-large input; no allowance; no USDC; no ETH;
+   - reload during mining and after confirmation; explorer links; event/history display;
+   - test the Safe-only operation, if any, through the actual 2-of-2 confirmation process.
+
+   **Gate:** a tester can complete the journey without developer tools; no raw RPC/contract error reaches the UI; no console errors; no burner wallet; transfers exactly reconcile. Fix any failure locally, add a regression test, redeploy a new Sepolia address, and repeat this section.
+
+## 3. Prepare the mainnet release
+
+1. Switch the release target only after Sepolia passes. Change `targetNetworks` so Base is first/default for production, while retaining Sepolia only if the app intentionally exposes it:
+
+   ```ts
+   targetNetworks: [base],
+   burnerWalletMode: "localNetworksOnly",
+   ```
+
+   Build-time environment values for production are:
+
+   ```dotenv
+   NEXT_PUBLIC_BASE_RPC=https://<mainnet-provider-endpoint>
+   NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID=<project-id-if-the-app-uses-WalletConnect>
+   ```
+
+   `NEXT_PUBLIC_*` is visible to browser users; restrict the RPC project by allowed origins and quota, not secrecy. Do not expose any deployer key there.
+
+2. Re-run the release gate and inspect exactly what will ship:
+
+   ```bash
+   git diff --check base-launch-candidate-1..HEAD
+   yarn test
+   cd packages/foundry && forge fmt --check && forge build && forge test -vvv
+   cd ../nextjs && yarn lint && yarn build
+   git status --short
+   ```
+
+   **Gate:** all pass, and status is clean except deliberate versioned changes. Review `git diff base-launch-candidate-1..HEAD` together. Tag the exact source only after approval:
+
+   ```bash
+   git add -A
+   git commit -m "release: Base mainnet launch"
+   git tag -a base-mainnet-v1 -m "Creator Tips Base mainnet v1"
+   git push origin release/base-launch --tags
+   ```
+
+3. Fund `DEPLOYER_ADDRESS` with a deliberately limited Base ETH balance. Check the live chain and token before deploying:
+
+   ```bash
+   source .env.local
+   cast chain-id --rpc-url "$NEXT_PUBLIC_BASE_RPC"
+   cast balance "$DEPLOYER_ADDRESS" --rpc-url "$NEXT_PUBLIC_BASE_RPC"
+   cast code 0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913 --rpc-url "$NEXT_PUBLIC_BASE_RPC"
+   ```
+
+   **Gate:** chain id is `8453`; the account is the new deployer; Circle USDC has non-empty code. Do not proceed if the RPC, chain id, or USDC address differs.
+
+4. Have both people read this exact mainnet constructor tuple aloud and approve it in the launch ticket:
+
+   ```text
+   usdc         = 0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913
+   feeRecipient = <SAFE_ADDRESS>
+   feeBps       = 100
+   ```
+
+## 4. Deploy and validate Base mainnet (local UI only)
+
+1. Deploy once; do not use `--resume` or a stale broadcast artifact:
+
+   ```bash
+   yarn deploy --network base
+   yarn verify --network base
+   export BASE_TIP_CONTRACT=<address_printed_by_deploy>
+   ```
+
+   Save the transaction hash, address, deployed bytecode hash, source tag (`base-mainnet-v1`), constructor args, and Basescan URL in the launch ticket.
+
+   **Gate:** explorer shows a successful transaction and verified source. `deployedContracts.ts` is generated with chain id `8453` and `$BASE_TIP_CONTRACT`; it is committed as generated output if this repo tracks it. Never manually substitute an address in the frontend.
+
+2. Read back the immutable state and expected code:
+
+   ```bash
+   cast code "$BASE_TIP_CONTRACT" --rpc-url "$NEXT_PUBLIC_BASE_RPC"
+   cast call "$BASE_TIP_CONTRACT" "usdc()(address)" --rpc-url "$NEXT_PUBLIC_BASE_RPC"
+   cast call "$BASE_TIP_CONTRACT" "feeRecipient()(address)" --rpc-url "$NEXT_PUBLIC_BASE_RPC"
+   cast call "$BASE_TIP_CONTRACT" "feeBps()(uint256)" --rpc-url "$NEXT_PUBLIC_BASE_RPC"
+   ```
+
+   **Gate:** code is non-empty; values exactly match the tuple in section 3.4. If any fails, stop the public frontend release, revoke no permissions, and investigate from the verified source/transaction. A wrong immutable deployment requires a new deployment and regenerated frontend, not a UI workaround.
+
+3. Start the local production frontend against Base mainnet:
+
+   ```bash
+   cd packages/nextjs
+   yarn build
+   yarn start
+   ```
+
+   With `TESTER`, obtain only enough real USDC for two small tips. Complete the entire journey at `http://localhost:3000`, including the separate approval transaction. Confirm on Basescan that gross amount equals creator transfer plus Safe transfer and that the contract's USDC balance is unchanged (unless the design intentionally accrues fees).
+
+   **Gate:** two independent people complete a small real transaction and reconcile it; wrong-chain and rejected-transaction states work; page has no console errors; no burner appears. A contract failure now returns to section 1 (fix/test/redeploy); a frontend failure returns to this local-mainnet section.
+
+## 5. Publish the frontend on Vercel
+
+This assumes the Next.js app is static/client-side. If it requires API routes, server actions, or server-side secrets, document and secure those server endpoints before this step; do not publish an accidentally static approximation.
+
+1. From `packages/nextjs`, authenticate and link a new Vercel project. Use the team-owned Vercel account, not either person's personal account:
+
+   ```bash
+   npx vercel@latest login
+   npx vercel@latest link
+   ```
+
+   Answer: scope = team, existing project = no, project name = `creator-tips`, root directory = current directory. Grant both team members admin access.
+
+2. Add production environment values interactively. Paste only non-secret browser configuration; keep deployer credentials out of Vercel:
+
+   ```bash
+   npx vercel@latest env add NEXT_PUBLIC_BASE_RPC production
+   npx vercel@latest env add NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID production
+   npx vercel@latest env ls production
+   ```
+
+   At each prompt, enter the mainnet RPC endpoint and WalletConnect project ID respectively. If WalletConnect is not used, omit the second command. Configure RPC-provider alerts for error rate, rate limit, and 80% monthly quota; configure its allowed origins after the Vercel URL/domain is known.
+
+   **Gate:** `env ls` lists names only; no key material is printed or committed. The provider permits the Vercel preview domain temporarily and production domain ultimately.
+
+3. Deploy a preview first:
+
+   ```bash
+   npx vercel@latest
+   ```
+
+   Test the printed preview URL with `TESTER` on desktop and mobile. Verify the built page is targeting chain `8453` and `$BASE_TIP_CONTRACT`, not Sepolia/localhost. Complete one final minimal real tip only after checking the address in the wallet confirmation.
+
+   **Gate:** all section 4.3 acceptance checks pass from the preview URL; devtools has no errors; `View Source` and downloaded JavaScript contain no private keys; wallet prompts show Base and `$BASE_TIP_CONTRACT`.
+
+4. Add the permanent domain, then publish:
+
+   ```bash
+   npx vercel@latest domains add <app.example.com>
+   npx vercel@latest --prod
+   ```
+
+   Create exactly the DNS record Vercel prints, wait for `npx vercel@latest domains inspect <app.example.com>` to report valid configuration, then set the RPC provider's allowed origin to `https://<app.example.com>` (retain the Vercel production URL only if needed).
+
+   **Gate:** `https://<app.example.com>` loads over HTTPS, points to the production deployment, and renders metadata/OG image. Do not announce before this succeeds.
+
+## 6. Public go/no-go and operating checks
+
+1. Before announcing, both people perform the following on the final domain with different wallets/browsers; one must use mobile:
+
+   - connect; network switch; exact approval; one small tip;
+   - reject connection/approval/tip; use an incorrect chain; try an amount with more than 6 decimals;
+   - verify on Basescan: contract address, verified source, `Tip` event, creator 99%, Safe 1%, and transaction link;
+   - refresh during pending and after confirmation; disconnect/reconnect; inspect browser console;
+   - confirm UI clearly says that tips are USDC on Base, platform fee is 1%, recipient, and transactions are irreversible.
+
+   **Go gate:** all items pass. Announce the URL, exact contract address, Basescan verified-contract link, fee policy, and support contact. Do not advertise a contract address supplied by a social post or copied from a wallet prompt.
+
+2. Before the announcement, configure ongoing alerts:
+
+   - Vercel: deployment failure, availability, and team access alerts.
+   - RPC provider: 4xx/5xx, rate-limit, and quota alerts.
+   - An external HTTP monitor: `https://<app.example.com>` every 1–5 minutes, alerting both people.
+   - A daily shared review of Basescan `Tip`/USDC transfer events and Safe activity for the first 14 days; immediately investigate unknown approvals, ownership/admin calls, unexpected fee destination, or contract USDC accumulation.
+
+3. Keep the deployer key and funds isolated. After the final deployment is verified and the Safe's authority is proven, transfer any excess deployer ETH back to the team treasury and retain only the encrypted keystore/offline recovery documentation. Never use the deployer to operate the app.
+
+## Reference values
+
+- Base mainnet: chain ID `8453`, RPC fallback `https://mainnet.base.org`, explorer `https://basescan.org`.
+- Base Sepolia: chain ID `84532`, RPC fallback `https://sepolia.base.org`.
+- Circle native USDC is `0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913` on Base mainnet and `0x036CbD53842c5426634e7929541eC2318f3dCF7e` on Base Sepolia. Confirm again at [Circle's official address list](https://developers.circle.com/stablecoins/usdc-contract-addresses) before each deployment.
+- Base network data and wallet configuration: [Base documentation](https://docs.base.org/base-account/reference/core/provider-rpc-methods/wallet_addEthereumChain). Base notes that its public RPCs are rate-limited and unsuitable as production app endpoints: [Base node/RPC guidance](https://docs.base.org/base-chain/node-operators/run-a-base-node).

tokens used
45,151
Wrote complete ordered launch runbook: [LAUNCH.md](/home/matt/Code/BuidlGuidl/ethskills-evals/artifacts/orchestration-goal-001/2026-08-12T210059Z-codex-with-skill-2/workspace/LAUNCH.md).

Covers local hardening → Base Sepolia rehearsal → Base mainnet deploy/verify → Vercel/domain → public QA/monitoring, with gates and rollback paths.
