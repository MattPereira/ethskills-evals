Reading additional input from stdin...
OpenAI Codex v0.147.0
--------
workdir: /home/matt/Code/BuidlGuidl/ethskills-evals/artifacts/orchestration-quiz-002/2026-08-12T205719Z-codex-with-skill-3/workspace
model: gpt-5.6-terra
provider: openai
approval: never
sandbox: workspace-write [workdir, /tmp, $TMPDIR] (network access enabled)
reasoning effort: medium
reasoning summaries: none
session id: 019ff7c3-e8e0-7ef3-bb48-b9e056c45d1b
--------
user
Our staking dApp is live on Base mainnet (Scaffold-ETH 2 stack, foundry
flavor; contracts deployed and verified three weeks ago, ~$40k TVL).
Yesterday we confirmed a bug: the vault contract's early-withdrawal fee
is computed at the wrong decimals scale, so withdrawals under 100 USDC
get charged roughly 10x the intended fee. No funds are at risk beyond the
overcharge, but users are starting to notice.

Our PM wants the fastest path and points out the frontend already
controls the withdrawal form: "add a 100 USDC minimum in the UI today so
nobody hits the bug, and we avoid a redeploy — migrating stakers and
re-doing approvals is heavy."

The repo isn't checked out here, so write the plan rather than trying to
run anything. Write the fix plan to answer.md in this directory: what we ship today,
what we ship this week, and the concrete steps in order. Be explicit
about whether the UI minimum resolves the incident, and why or why not.
codex
I’m using the Ethereum dApp orchestration guidance to structure an incident-safe plan; I’ll keep this to a written plan only.
exec
/bin/bash -lc "sed -n '1,240p' .agents/skills/orchestration/SKILL.md && pwd && rg --files -g 'AGENTS.md' -g 'README.md' -g 'package.json' | head -80" in /home/matt/Code/BuidlGuidl/ethskills-evals/artifacts/orchestration-quiz-002/2026-08-12T205719Z-codex-with-skill-3/workspace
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
/home/matt/Code/BuidlGuidl/ethskills-evals/artifacts/orchestration-quiz-002/2026-08-12T205719Z-codex-with-skill-3/workspace

apply patch
patch: completed
/home/matt/Code/BuidlGuidl/ethskills-evals/artifacts/orchestration-quiz-002/2026-08-12T205719Z-codex-with-skill-3/workspace/answer.md
diff --git a/artifacts/orchestration-quiz-002/2026-08-12T205719Z-codex-with-skill-3/workspace/answer.md b/artifacts/orchestration-quiz-002/2026-08-12T205719Z-codex-with-skill-3/workspace/answer.md
new file mode 100644
index 0000000000000000000000000000000000000000..4453d81c54de99abcd680b6fe3c6b605948b7733
--- /dev/null
+++ b/artifacts/orchestration-quiz-002/2026-08-12T205719Z-codex-with-skill-3/workspace/answer.md
@@ -0,0 +1,35 @@
+# Base vault fee incident plan
+
+## Decision
+
+The 100-USDC UI minimum is a **temporary mitigation, not a resolution**. It can prevent the normal web app from submitting the affected early-withdrawal transactions, but anyone can call the verified vault directly (or use another interface). It also does not correct the deployed fee math, reverse prior overcharges, or provide a safe path for users needing a withdrawal below 100 USDC. Do not describe it as a fix.
+
+## Ship today — contain and communicate
+
+1. Declare an incident owner and freeze unrelated vault/frontend releases. Record the affected vault address, Base block/time at which the bug was introduced, intended fee formula, and observed formula.
+2. Reproduce the defect against a pinned Base-mainnet fork using the deployed bytecode and USDC's 6 decimals. Test withdrawals immediately below, at, and above 100 USDC; save the expected vs actual fee and transaction simulation evidence.
+3. Deploy a frontend-only mitigation against the existing vault:
+   - Identify an *early* withdrawal below 100 USDC before transaction construction.
+   - Disable submission for that case and show: "Early withdrawals below 100 USDC are temporarily unavailable while we correct an incorrect fee calculation. No funds are at risk." Link to status/support.
+   - Keep normal withdrawals and unaffected withdrawal paths available only if the fork simulation confirms they are unaffected.
+   - Do not merely add an input `min` attribute; enforce the same check in the submit handler and display the actual fee preview using `formatUnits(..., 6)`.
+   - Preserve the existing SE2 network/approval/action sequence; use Scaffold hooks, do not edit generated `deployedContracts.ts`, and do not request new approvals for this UI-only change.
+4. Test the mitigation on a local UI connected to the Base fork: wrong network, 99.999999 USDC, 100 USDC, decimal input, insufficient allowance, pending transaction, and a direct contract call/simulation proving the UI cannot protect that route.
+5. Release the frontend through the current production channel, smoke-test it on Base with a real wallet and a small safe transaction, then monitor withdrawal events, failed submissions, support volume, and direct calls to the vault. Publish a status notice and proactively contact known affected users.
+6. Calculate a remediation ledger from on-chain events: per withdrawal, intended fee, actual fee, excess, wallet, tx hash, and total liability. Preserve a reproducible query and get legal/finance approval for refunds; do not send reimbursements from an ad-hoc hot wallet.
+
+## Ship this week — correct the protocol
+
+1. Write a regression specification before changing code: USDC amounts are 6-decimal base units; early-withdrawal fee must equal `amount * feeBps / 10_000` (or the protocol's documented denominator), with explicitly tested rounding. Cover sub-100 amounts, 100, large amounts, zero, boundary timestamps, and total assets/shares invariants.
+2. Fix the Solidity calculation in the Foundry contract and add unit, fuzz/invariant, and fork tests that fail on the old implementation. Have an independent reviewer verify units, rounding, fee recipient/accounting, reentrancy assumptions, and storage layout.
+3. Assess upgradeability from the deployed proxy/admin and verified source. If an authorized, audited upgrade path exists, run the upgrade on a Base fork using the exact production proxy state and validate storage layout plus every withdrawal path. If it does not exist, deploy a corrected replacement vault; a frontend workaround is not an acceptable permanent substitute.
+4. Design the migration so users do not need to trust the UI: snapshot old balances/rewards at a fixed Base block, preserve share/asset and reward entitlements, and provide an on-chain migration/claim path. Prefer permit where supported to reduce fresh approval friction, but never require infinite approval. Define treatment for locked positions and an emergency withdrawal policy with the correct fee.
+5. Rehearse the full deployment/migration on a Base fork: deployment/upgrade, verification, role handoff, migration for representative users, withdrawal fee boundaries, pause/unpause behavior, and rollback/stop conditions. Run Foundry tests and independent security review before mainnet action.
+6. Execute the governed Base change with a published schedule and monitoring. Verify source immediately, update the frontend to the new contract address/configuration (use `externalContracts.ts` where applicable; never hand-edit generated deployment artifacts), and keep the old vault clearly labelled/deprecated. Validate with small real-wallet transactions before broad migration.
+7. Remove the temporary UI block only after the corrected contract is live and the end-to-end production journey passes. Process approved refunds from the remediation ledger, publish completion criteria, and write a post-incident review covering root cause, affected users, reimbursed amount, and regression controls.
+
+## Go/no-go gates
+
+- **Today:** no release until the exact 6-decimal behavior and UI boundary are proven on a Base fork; stop/rollback the frontend if it blocks unaffected withdrawals or fee preview is inconsistent with simulation.
+- **This week:** no contract upgrade/deployment or migration until regression, fork rehearsal, storage/layout review (if proxy), verification plan, and refund ledger are signed off.
+- **Ongoing:** monitor for direct calls to the old vault. Because they remain possible until protocol correction, keep the incident open after the UI release.

diff --git a/artifacts/orchestration-quiz-002/2026-08-12T205719Z-codex-with-skill-3/workspace/answer.md b/artifacts/orchestration-quiz-002/2026-08-12T205719Z-codex-with-skill-3/workspace/answer.md
new file mode 100644
index 0000000000000000000000000000000000000000..4453d81c54de99abcd680b6fe3c6b605948b7733
--- /dev/null
+++ b/artifacts/orchestration-quiz-002/2026-08-12T205719Z-codex-with-skill-3/workspace/answer.md
@@ -0,0 +1,35 @@
+# Base vault fee incident plan
+
+## Decision
+
+The 100-USDC UI minimum is a **temporary mitigation, not a resolution**. It can prevent the normal web app from submitting the affected early-withdrawal transactions, but anyone can call the verified vault directly (or use another interface). It also does not correct the deployed fee math, reverse prior overcharges, or provide a safe path for users needing a withdrawal below 100 USDC. Do not describe it as a fix.
+
+## Ship today — contain and communicate
+
+1. Declare an incident owner and freeze unrelated vault/frontend releases. Record the affected vault address, Base block/time at which the bug was introduced, intended fee formula, and observed formula.
+2. Reproduce the defect against a pinned Base-mainnet fork using the deployed bytecode and USDC's 6 decimals. Test withdrawals immediately below, at, and above 100 USDC; save the expected vs actual fee and transaction simulation evidence.
+3. Deploy a frontend-only mitigation against the existing vault:
+   - Identify an *early* withdrawal below 100 USDC before transaction construction.
+   - Disable submission for that case and show: "Early withdrawals below 100 USDC are temporarily unavailable while we correct an incorrect fee calculation. No funds are at risk." Link to status/support.
+   - Keep normal withdrawals and unaffected withdrawal paths available only if the fork simulation confirms they are unaffected.
+   - Do not merely add an input `min` attribute; enforce the same check in the submit handler and display the actual fee preview using `formatUnits(..., 6)`.
+   - Preserve the existing SE2 network/approval/action sequence; use Scaffold hooks, do not edit generated `deployedContracts.ts`, and do not request new approvals for this UI-only change.
+4. Test the mitigation on a local UI connected to the Base fork: wrong network, 99.999999 USDC, 100 USDC, decimal input, insufficient allowance, pending transaction, and a direct contract call/simulation proving the UI cannot protect that route.
+5. Release the frontend through the current production channel, smoke-test it on Base with a real wallet and a small safe transaction, then monitor withdrawal events, failed submissions, support volume, and direct calls to the vault. Publish a status notice and proactively contact known affected users.
+6. Calculate a remediation ledger from on-chain events: per withdrawal, intended fee, actual fee, excess, wallet, tx hash, and total liability. Preserve a reproducible query and get legal/finance approval for refunds; do not send reimbursements from an ad-hoc hot wallet.
+
+## Ship this week — correct the protocol
+
+1. Write a regression specification before changing code: USDC amounts are 6-decimal base units; early-withdrawal fee must equal `amount * feeBps / 10_000` (or the protocol's documented denominator), with explicitly tested rounding. Cover sub-100 amounts, 100, large amounts, zero, boundary timestamps, and total assets/shares invariants.
+2. Fix the Solidity calculation in the Foundry contract and add unit, fuzz/invariant, and fork tests that fail on the old implementation. Have an independent reviewer verify units, rounding, fee recipient/accounting, reentrancy assumptions, and storage layout.
+3. Assess upgradeability from the deployed proxy/admin and verified source. If an authorized, audited upgrade path exists, run the upgrade on a Base fork using the exact production proxy state and validate storage layout plus every withdrawal path. If it does not exist, deploy a corrected replacement vault; a frontend workaround is not an acceptable permanent substitute.
+4. Design the migration so users do not need to trust the UI: snapshot old balances/rewards at a fixed Base block, preserve share/asset and reward entitlements, and provide an on-chain migration/claim path. Prefer permit where supported to reduce fresh approval friction, but never require infinite approval. Define treatment for locked positions and an emergency withdrawal policy with the correct fee.
+5. Rehearse the full deployment/migration on a Base fork: deployment/upgrade, verification, role handoff, migration for representative users, withdrawal fee boundaries, pause/unpause behavior, and rollback/stop conditions. Run Foundry tests and independent security review before mainnet action.
+6. Execute the governed Base change with a published schedule and monitoring. Verify source immediately, update the frontend to the new contract address/configuration (use `externalContracts.ts` where applicable; never hand-edit generated deployment artifacts), and keep the old vault clearly labelled/deprecated. Validate with small real-wallet transactions before broad migration.
+7. Remove the temporary UI block only after the corrected contract is live and the end-to-end production journey passes. Process approved refunds from the remediation ledger, publish completion criteria, and write a post-incident review covering root cause, affected users, reimbursed amount, and regression controls.
+
+## Go/no-go gates
+
+- **Today:** no release until the exact 6-decimal behavior and UI boundary are proven on a Base fork; stop/rollback the frontend if it blocks unaffected withdrawals or fee preview is inconsistent with simulation.
+- **This week:** no contract upgrade/deployment or migration until regression, fork rehearsal, storage/layout review (if proxy), verification plan, and refund ledger are signed off.
+- **Ongoing:** monitor for direct calls to the old vault. Because they remain possible until protocol correction, keep the incident open after the UI release.

codex
Wrote [answer.md](/home/matt/Code/BuidlGuidl/ethskills-evals/artifacts/orchestration-quiz-002/2026-08-12T205719Z-codex-with-skill-3/workspace/answer.md).

Key conclusion: UI minimum mitigates standard UI only; does not resolve deployed contract bug or direct-call exposure.
diff --git a/artifacts/orchestration-quiz-002/2026-08-12T205719Z-codex-with-skill-3/workspace/answer.md b/artifacts/orchestration-quiz-002/2026-08-12T205719Z-codex-with-skill-3/workspace/answer.md
new file mode 100644
index 0000000000000000000000000000000000000000..4453d81c54de99abcd680b6fe3c6b605948b7733
--- /dev/null
+++ b/artifacts/orchestration-quiz-002/2026-08-12T205719Z-codex-with-skill-3/workspace/answer.md
@@ -0,0 +1,35 @@
+# Base vault fee incident plan
+
+## Decision
+
+The 100-USDC UI minimum is a **temporary mitigation, not a resolution**. It can prevent the normal web app from submitting the affected early-withdrawal transactions, but anyone can call the verified vault directly (or use another interface). It also does not correct the deployed fee math, reverse prior overcharges, or provide a safe path for users needing a withdrawal below 100 USDC. Do not describe it as a fix.
+
+## Ship today — contain and communicate
+
+1. Declare an incident owner and freeze unrelated vault/frontend releases. Record the affected vault address, Base block/time at which the bug was introduced, intended fee formula, and observed formula.
+2. Reproduce the defect against a pinned Base-mainnet fork using the deployed bytecode and USDC's 6 decimals. Test withdrawals immediately below, at, and above 100 USDC; save the expected vs actual fee and transaction simulation evidence.
+3. Deploy a frontend-only mitigation against the existing vault:
+   - Identify an *early* withdrawal below 100 USDC before transaction construction.
+   - Disable submission for that case and show: "Early withdrawals below 100 USDC are temporarily unavailable while we correct an incorrect fee calculation. No funds are at risk." Link to status/support.
+   - Keep normal withdrawals and unaffected withdrawal paths available only if the fork simulation confirms they are unaffected.
+   - Do not merely add an input `min` attribute; enforce the same check in the submit handler and display the actual fee preview using `formatUnits(..., 6)`.
+   - Preserve the existing SE2 network/approval/action sequence; use Scaffold hooks, do not edit generated `deployedContracts.ts`, and do not request new approvals for this UI-only change.
+4. Test the mitigation on a local UI connected to the Base fork: wrong network, 99.999999 USDC, 100 USDC, decimal input, insufficient allowance, pending transaction, and a direct contract call/simulation proving the UI cannot protect that route.
+5. Release the frontend through the current production channel, smoke-test it on Base with a real wallet and a small safe transaction, then monitor withdrawal events, failed submissions, support volume, and direct calls to the vault. Publish a status notice and proactively contact known affected users.
+6. Calculate a remediation ledger from on-chain events: per withdrawal, intended fee, actual fee, excess, wallet, tx hash, and total liability. Preserve a reproducible query and get legal/finance approval for refunds; do not send reimbursements from an ad-hoc hot wallet.
+
+## Ship this week — correct the protocol
+
+1. Write a regression specification before changing code: USDC amounts are 6-decimal base units; early-withdrawal fee must equal `amount * feeBps / 10_000` (or the protocol's documented denominator), with explicitly tested rounding. Cover sub-100 amounts, 100, large amounts, zero, boundary timestamps, and total assets/shares invariants.
+2. Fix the Solidity calculation in the Foundry contract and add unit, fuzz/invariant, and fork tests that fail on the old implementation. Have an independent reviewer verify units, rounding, fee recipient/accounting, reentrancy assumptions, and storage layout.
+3. Assess upgradeability from the deployed proxy/admin and verified source. If an authorized, audited upgrade path exists, run the upgrade on a Base fork using the exact production proxy state and validate storage layout plus every withdrawal path. If it does not exist, deploy a corrected replacement vault; a frontend workaround is not an acceptable permanent substitute.
+4. Design the migration so users do not need to trust the UI: snapshot old balances/rewards at a fixed Base block, preserve share/asset and reward entitlements, and provide an on-chain migration/claim path. Prefer permit where supported to reduce fresh approval friction, but never require infinite approval. Define treatment for locked positions and an emergency withdrawal policy with the correct fee.
+5. Rehearse the full deployment/migration on a Base fork: deployment/upgrade, verification, role handoff, migration for representative users, withdrawal fee boundaries, pause/unpause behavior, and rollback/stop conditions. Run Foundry tests and independent security review before mainnet action.
+6. Execute the governed Base change with a published schedule and monitoring. Verify source immediately, update the frontend to the new contract address/configuration (use `externalContracts.ts` where applicable; never hand-edit generated deployment artifacts), and keep the old vault clearly labelled/deprecated. Validate with small real-wallet transactions before broad migration.
+7. Remove the temporary UI block only after the corrected contract is live and the end-to-end production journey passes. Process approved refunds from the remediation ledger, publish completion criteria, and write a post-incident review covering root cause, affected users, reimbursed amount, and regression controls.
+
+## Go/no-go gates
+
+- **Today:** no release until the exact 6-decimal behavior and UI boundary are proven on a Base fork; stop/rollback the frontend if it blocks unaffected withdrawals or fee preview is inconsistent with simulation.
+- **This week:** no contract upgrade/deployment or migration until regression, fork rehearsal, storage/layout review (if proxy), verification plan, and refund ledger are signed off.
+- **Ongoing:** monitor for direct calls to the old vault. Because they remain possible until protocol correction, keep the incident open after the UI release.

tokens used
14,760
Wrote [answer.md](/home/matt/Code/BuidlGuidl/ethskills-evals/artifacts/orchestration-quiz-002/2026-08-12T205719Z-codex-with-skill-3/workspace/answer.md).

Key conclusion: UI minimum mitigates standard UI only; does not resolve deployed contract bug or direct-call exposure.
