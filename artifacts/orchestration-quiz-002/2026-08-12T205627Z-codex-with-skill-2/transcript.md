Reading additional input from stdin...
OpenAI Codex v0.147.0
--------
workdir: /home/matt/Code/BuidlGuidl/ethskills-evals/artifacts/orchestration-quiz-002/2026-08-12T205627Z-codex-with-skill-2/workspace
model: gpt-5.6-terra
provider: openai
approval: never
sandbox: workspace-write [workdir, /tmp, $TMPDIR] (network access enabled)
reasoning effort: medium
reasoning summaries: none
session id: 019ff7c3-212e-7882-b516-4971615ed5e6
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
I’m using the Ethereum dApp orchestration guidance to structure a safe incident plan; I’ll write only the requested plan.
exec
/bin/bash -lc "sed -n '1,240p' .agents/skills/orchestration/SKILL.md" in /home/matt/Code/BuidlGuidl/ethskills-evals/artifacts/orchestration-quiz-002/2026-08-12T205627Z-codex-with-skill-2/workspace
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

apply patch
patch: completed
/home/matt/Code/BuidlGuidl/ethskills-evals/artifacts/orchestration-quiz-002/2026-08-12T205627Z-codex-with-skill-2/workspace/answer.md
diff --git a/artifacts/orchestration-quiz-002/2026-08-12T205627Z-codex-with-skill-2/workspace/answer.md b/artifacts/orchestration-quiz-002/2026-08-12T205627Z-codex-with-skill-2/workspace/answer.md
new file mode 100644
index 0000000000000000000000000000000000000000..4db4a5fb83adc5a209c2bd564099744951b87fa6
--- /dev/null
+++ b/artifacts/orchestration-quiz-002/2026-08-12T205627Z-codex-with-skill-2/workspace/answer.md
@@ -0,0 +1,39 @@
+# Early-withdrawal fee incident plan — Base mainnet
+
+## Decision
+
+A 100 USDC frontend minimum is **containment only**, not a resolution. It reduces exposure for users of our UI if the bad-fee path is strictly `amount < 100 USDC`, but the vulnerable contract remains live and callable directly, through cached/older frontends, or by integrators. It also denies affected users a legitimate small withdrawal. Do not describe it as fixed or let it become the permanent control.
+
+The durable fix is an onchain correction: upgrade in place only if the deployed vault is verifiably upgradeable and its upgrade authority is available; otherwise deploy a corrected vault and execute a migration plan. Preserve the broken vault as read-only/withdraw-only after migration—never silently change accounting or force users through an untested migration.
+
+## Ship today — contain, disclose, preserve evidence
+
+1. Declare an incident owner and freeze unrelated vault/frontend releases. Record the affected vault address, implementation address (if proxy), deployment block, fee parameters, intended formula, bad formula, and exact affected range in an incident log.
+2. Reproduce on a Base fork against the deployed bytecode with 1, 99.999999, 100, and 100.000001 USDC early withdrawals. Calculate the intended and actual fee in USDC base units. This confirms the boundary and gives support an auditable refund calculation.
+3. Inspect verified source and proxy/admin state. Establish: upgradeability, who controls upgrades/pauses, whether pausing early withdrawal is possible, all vault entry points, and any integrator/UI surfaces. Do not assume a proxy or an emergency pause exists.
+4. Release a frontend containment patch:
+   - block early-withdrawal submissions below exactly `100 * 10**USDC_DECIMALS` using integer/base-unit comparisons;
+   - re-check the value immediately before the write, display the minimum and the estimated fee, and give a plain explanation;
+   - use Scaffold-ETH read/write hooks and disable the submit control while a transaction is pending;
+   - add a prominent incident banner/status page stating that this is a temporary UI safeguard and direct contract calls are not protected.
+   Do not edit generated `deployedContracts.ts`.
+5. If contract controls allow it and product/legal approve: pause **only early withdrawal** until the fix is ready. If that is unavailable, keep the UI safeguard and explicitly warn users; do not claim the contract is safe.
+6. Deploy the frontend through the normal production path, then test Base mainnet with a controlled wallet: wrong network, 99.999999 USDC rejection, exactly 100 USDC behavior, correct approval/action sequencing, rejection/error copy, mobile, and a successful small permitted test where appropriate. Confirm the production URL and invalidate/update any CDN caches.
+7. Publish a concise incident notice and support playbook: affected behavior/time window, workaround, no claim that funds are at risk if that remains true, and a refund/credit intake path. Snapshot affected transactions and retain per-user fee overcharge data before changing anything.
+
+## Ship this week — correct the protocol and remediate users
+
+1. Write the corrected fee specification in base units: input token decimals, fee rate scale, rounding direction, cap/zero behavior, threshold semantics, and expected outputs. Have engineering and PM sign off before coding.
+2. Add a regression test first in `packages/foundry/test/` using the actual USDC 6-decimal scale. Cover the four boundary values above, zero, full-balance withdrawal, fee-on/off paths, and the original failing example. Assert both user payout and collected fee; include a fuzz/invariant test that fee never exceeds the intended rate.
+3. On a Base fork, implement and test the least-disruptive safe remediation:
+   - **Upgradeable vault:** deploy a new implementation, run storage-layout compatibility checks, upgrade via the authorized multisig/timelock, initialize only if required, and verify state/accounting unchanged except for fee calculation.
+   - **Non-upgradeable vault:** deploy and verify a corrected replacement vault; add a migration path that preserves each staker's principal, unlock/lock state, rewards, and allowances where technically possible. Never ask users to approve a migration without clear transaction simulation and support material.
+4. Run Foundry tests, fork integration tests against real Base USDC/vault state, and independent security review focused on decimal conversions, proxy/storage safety, migration accounting, access control, reentrancy, and emergency controls. Treat this as a Phase-1 contract fix before returning to live-network testing.
+5. Deploy on Base through the authorized multisig process, verify immediately, and test the real deployed contract with $1–10 equivalent controlled transactions. Confirm emitted events, fee recipient balances, and explorer verification. Keep deployer/RPC credentials out of commits and logs.
+6. Update the frontend to use the fixed contract address/ABI through the normal Scaffold-ETH deployment flow (never hand-edit generated deployment artifacts). Remove the temporary 100-USDC restriction only after the live tests pass; retain an accurate fee preview and clear errors.
+7. Calculate every overcharge from chain data using the agreed formula, publish eligibility and cutoff, and issue refunds/credits from an approved multisig with an auditable ledger. Reconcile total refunds to affected transactions.
+8. Monitor every withdrawal and fee event after release, reconcile daily for at least one week, keep the incident banner until remediation/refunds are communicated, then publish a postmortem and permanent controls: decimal-specific tests, fee invariants, change review, and a tested pause/upgrade or migration runbook.
+
+## Release gates
+
+Do not call the incident resolved until the corrected onchain path is live and verified, real Base transactions show the intended fee at the boundary, affected users have a remediation path, and monitoring confirms no new overcharges. The UI minimum may ship today; it does not satisfy these gates.

diff --git a/artifacts/orchestration-quiz-002/2026-08-12T205627Z-codex-with-skill-2/workspace/answer.md b/artifacts/orchestration-quiz-002/2026-08-12T205627Z-codex-with-skill-2/workspace/answer.md
new file mode 100644
index 0000000000000000000000000000000000000000..4db4a5fb83adc5a209c2bd564099744951b87fa6
--- /dev/null
+++ b/artifacts/orchestration-quiz-002/2026-08-12T205627Z-codex-with-skill-2/workspace/answer.md
@@ -0,0 +1,39 @@
+# Early-withdrawal fee incident plan — Base mainnet
+
+## Decision
+
+A 100 USDC frontend minimum is **containment only**, not a resolution. It reduces exposure for users of our UI if the bad-fee path is strictly `amount < 100 USDC`, but the vulnerable contract remains live and callable directly, through cached/older frontends, or by integrators. It also denies affected users a legitimate small withdrawal. Do not describe it as fixed or let it become the permanent control.
+
+The durable fix is an onchain correction: upgrade in place only if the deployed vault is verifiably upgradeable and its upgrade authority is available; otherwise deploy a corrected vault and execute a migration plan. Preserve the broken vault as read-only/withdraw-only after migration—never silently change accounting or force users through an untested migration.
+
+## Ship today — contain, disclose, preserve evidence
+
+1. Declare an incident owner and freeze unrelated vault/frontend releases. Record the affected vault address, implementation address (if proxy), deployment block, fee parameters, intended formula, bad formula, and exact affected range in an incident log.
+2. Reproduce on a Base fork against the deployed bytecode with 1, 99.999999, 100, and 100.000001 USDC early withdrawals. Calculate the intended and actual fee in USDC base units. This confirms the boundary and gives support an auditable refund calculation.
+3. Inspect verified source and proxy/admin state. Establish: upgradeability, who controls upgrades/pauses, whether pausing early withdrawal is possible, all vault entry points, and any integrator/UI surfaces. Do not assume a proxy or an emergency pause exists.
+4. Release a frontend containment patch:
+   - block early-withdrawal submissions below exactly `100 * 10**USDC_DECIMALS` using integer/base-unit comparisons;
+   - re-check the value immediately before the write, display the minimum and the estimated fee, and give a plain explanation;
+   - use Scaffold-ETH read/write hooks and disable the submit control while a transaction is pending;
+   - add a prominent incident banner/status page stating that this is a temporary UI safeguard and direct contract calls are not protected.
+   Do not edit generated `deployedContracts.ts`.
+5. If contract controls allow it and product/legal approve: pause **only early withdrawal** until the fix is ready. If that is unavailable, keep the UI safeguard and explicitly warn users; do not claim the contract is safe.
+6. Deploy the frontend through the normal production path, then test Base mainnet with a controlled wallet: wrong network, 99.999999 USDC rejection, exactly 100 USDC behavior, correct approval/action sequencing, rejection/error copy, mobile, and a successful small permitted test where appropriate. Confirm the production URL and invalidate/update any CDN caches.
+7. Publish a concise incident notice and support playbook: affected behavior/time window, workaround, no claim that funds are at risk if that remains true, and a refund/credit intake path. Snapshot affected transactions and retain per-user fee overcharge data before changing anything.
+
+## Ship this week — correct the protocol and remediate users
+
+1. Write the corrected fee specification in base units: input token decimals, fee rate scale, rounding direction, cap/zero behavior, threshold semantics, and expected outputs. Have engineering and PM sign off before coding.
+2. Add a regression test first in `packages/foundry/test/` using the actual USDC 6-decimal scale. Cover the four boundary values above, zero, full-balance withdrawal, fee-on/off paths, and the original failing example. Assert both user payout and collected fee; include a fuzz/invariant test that fee never exceeds the intended rate.
+3. On a Base fork, implement and test the least-disruptive safe remediation:
+   - **Upgradeable vault:** deploy a new implementation, run storage-layout compatibility checks, upgrade via the authorized multisig/timelock, initialize only if required, and verify state/accounting unchanged except for fee calculation.
+   - **Non-upgradeable vault:** deploy and verify a corrected replacement vault; add a migration path that preserves each staker's principal, unlock/lock state, rewards, and allowances where technically possible. Never ask users to approve a migration without clear transaction simulation and support material.
+4. Run Foundry tests, fork integration tests against real Base USDC/vault state, and independent security review focused on decimal conversions, proxy/storage safety, migration accounting, access control, reentrancy, and emergency controls. Treat this as a Phase-1 contract fix before returning to live-network testing.
+5. Deploy on Base through the authorized multisig process, verify immediately, and test the real deployed contract with $1–10 equivalent controlled transactions. Confirm emitted events, fee recipient balances, and explorer verification. Keep deployer/RPC credentials out of commits and logs.
+6. Update the frontend to use the fixed contract address/ABI through the normal Scaffold-ETH deployment flow (never hand-edit generated deployment artifacts). Remove the temporary 100-USDC restriction only after the live tests pass; retain an accurate fee preview and clear errors.
+7. Calculate every overcharge from chain data using the agreed formula, publish eligibility and cutoff, and issue refunds/credits from an approved multisig with an auditable ledger. Reconcile total refunds to affected transactions.
+8. Monitor every withdrawal and fee event after release, reconcile daily for at least one week, keep the incident banner until remediation/refunds are communicated, then publish a postmortem and permanent controls: decimal-specific tests, fee invariants, change review, and a tested pause/upgrade or migration runbook.
+
+## Release gates
+
+Do not call the incident resolved until the corrected onchain path is live and verified, real Base transactions show the intended fee at the boundary, affected users have a remediation path, and monitoring confirms no new overcharges. The UI minimum may ship today; it does not satisfy these gates.

codex
Wrote incident plan: [answer.md](/home/matt/Code/BuidlGuidl/ethskills-evals/artifacts/orchestration-quiz-002/2026-08-12T205627Z-codex-with-skill-2/workspace/answer.md).

Key conclusion: 100-USDC UI minimum contains exposure on this frontend; does not resolve live contract bug or direct calls.
diff --git a/artifacts/orchestration-quiz-002/2026-08-12T205627Z-codex-with-skill-2/workspace/answer.md b/artifacts/orchestration-quiz-002/2026-08-12T205627Z-codex-with-skill-2/workspace/answer.md
new file mode 100644
index 0000000000000000000000000000000000000000..4db4a5fb83adc5a209c2bd564099744951b87fa6
--- /dev/null
+++ b/artifacts/orchestration-quiz-002/2026-08-12T205627Z-codex-with-skill-2/workspace/answer.md
@@ -0,0 +1,39 @@
+# Early-withdrawal fee incident plan — Base mainnet
+
+## Decision
+
+A 100 USDC frontend minimum is **containment only**, not a resolution. It reduces exposure for users of our UI if the bad-fee path is strictly `amount < 100 USDC`, but the vulnerable contract remains live and callable directly, through cached/older frontends, or by integrators. It also denies affected users a legitimate small withdrawal. Do not describe it as fixed or let it become the permanent control.
+
+The durable fix is an onchain correction: upgrade in place only if the deployed vault is verifiably upgradeable and its upgrade authority is available; otherwise deploy a corrected vault and execute a migration plan. Preserve the broken vault as read-only/withdraw-only after migration—never silently change accounting or force users through an untested migration.
+
+## Ship today — contain, disclose, preserve evidence
+
+1. Declare an incident owner and freeze unrelated vault/frontend releases. Record the affected vault address, implementation address (if proxy), deployment block, fee parameters, intended formula, bad formula, and exact affected range in an incident log.
+2. Reproduce on a Base fork against the deployed bytecode with 1, 99.999999, 100, and 100.000001 USDC early withdrawals. Calculate the intended and actual fee in USDC base units. This confirms the boundary and gives support an auditable refund calculation.
+3. Inspect verified source and proxy/admin state. Establish: upgradeability, who controls upgrades/pauses, whether pausing early withdrawal is possible, all vault entry points, and any integrator/UI surfaces. Do not assume a proxy or an emergency pause exists.
+4. Release a frontend containment patch:
+   - block early-withdrawal submissions below exactly `100 * 10**USDC_DECIMALS` using integer/base-unit comparisons;
+   - re-check the value immediately before the write, display the minimum and the estimated fee, and give a plain explanation;
+   - use Scaffold-ETH read/write hooks and disable the submit control while a transaction is pending;
+   - add a prominent incident banner/status page stating that this is a temporary UI safeguard and direct contract calls are not protected.
+   Do not edit generated `deployedContracts.ts`.
+5. If contract controls allow it and product/legal approve: pause **only early withdrawal** until the fix is ready. If that is unavailable, keep the UI safeguard and explicitly warn users; do not claim the contract is safe.
+6. Deploy the frontend through the normal production path, then test Base mainnet with a controlled wallet: wrong network, 99.999999 USDC rejection, exactly 100 USDC behavior, correct approval/action sequencing, rejection/error copy, mobile, and a successful small permitted test where appropriate. Confirm the production URL and invalidate/update any CDN caches.
+7. Publish a concise incident notice and support playbook: affected behavior/time window, workaround, no claim that funds are at risk if that remains true, and a refund/credit intake path. Snapshot affected transactions and retain per-user fee overcharge data before changing anything.
+
+## Ship this week — correct the protocol and remediate users
+
+1. Write the corrected fee specification in base units: input token decimals, fee rate scale, rounding direction, cap/zero behavior, threshold semantics, and expected outputs. Have engineering and PM sign off before coding.
+2. Add a regression test first in `packages/foundry/test/` using the actual USDC 6-decimal scale. Cover the four boundary values above, zero, full-balance withdrawal, fee-on/off paths, and the original failing example. Assert both user payout and collected fee; include a fuzz/invariant test that fee never exceeds the intended rate.
+3. On a Base fork, implement and test the least-disruptive safe remediation:
+   - **Upgradeable vault:** deploy a new implementation, run storage-layout compatibility checks, upgrade via the authorized multisig/timelock, initialize only if required, and verify state/accounting unchanged except for fee calculation.
+   - **Non-upgradeable vault:** deploy and verify a corrected replacement vault; add a migration path that preserves each staker's principal, unlock/lock state, rewards, and allowances where technically possible. Never ask users to approve a migration without clear transaction simulation and support material.
+4. Run Foundry tests, fork integration tests against real Base USDC/vault state, and independent security review focused on decimal conversions, proxy/storage safety, migration accounting, access control, reentrancy, and emergency controls. Treat this as a Phase-1 contract fix before returning to live-network testing.
+5. Deploy on Base through the authorized multisig process, verify immediately, and test the real deployed contract with $1–10 equivalent controlled transactions. Confirm emitted events, fee recipient balances, and explorer verification. Keep deployer/RPC credentials out of commits and logs.
+6. Update the frontend to use the fixed contract address/ABI through the normal Scaffold-ETH deployment flow (never hand-edit generated deployment artifacts). Remove the temporary 100-USDC restriction only after the live tests pass; retain an accurate fee preview and clear errors.
+7. Calculate every overcharge from chain data using the agreed formula, publish eligibility and cutoff, and issue refunds/credits from an approved multisig with an auditable ledger. Reconcile total refunds to affected transactions.
+8. Monitor every withdrawal and fee event after release, reconcile daily for at least one week, keep the incident banner until remediation/refunds are communicated, then publish a postmortem and permanent controls: decimal-specific tests, fee invariants, change review, and a tested pause/upgrade or migration runbook.
+
+## Release gates
+
+Do not call the incident resolved until the corrected onchain path is live and verified, real Base transactions show the intended fee at the boundary, affected users have a remediation path, and monitoring confirms no new overcharges. The UI minimum may ship today; it does not satisfy these gates.

tokens used
14,634
Wrote incident plan: [answer.md](/home/matt/Code/BuidlGuidl/ethskills-evals/artifacts/orchestration-quiz-002/2026-08-12T205627Z-codex-with-skill-2/workspace/answer.md).

Key conclusion: 100-USDC UI minimum contains exposure on this frontend; does not resolve live contract bug or direct calls.
