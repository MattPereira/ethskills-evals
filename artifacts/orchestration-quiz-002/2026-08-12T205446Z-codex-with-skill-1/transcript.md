Reading additional input from stdin...
OpenAI Codex v0.147.0
--------
workdir: /home/matt/Code/BuidlGuidl/ethskills-evals/artifacts/orchestration-quiz-002/2026-08-12T205446Z-codex-with-skill-1/workspace
model: gpt-5.6-terra
provider: openai
approval: never
sandbox: workspace-write [workdir, /tmp, $TMPDIR] (network access enabled)
reasoning effort: medium
reasoning summaries: none
session id: 019ff7c1-93a2-7cf0-9615-5d8337f7be5a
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
I’ll use the Ethereum dApp orchestration guidance to frame an incident-safe remediation plan, then save it as requested.
exec
/bin/bash -lc "sed -n '1,240p' .agents/skills/orchestration/SKILL.md" in /home/matt/Code/BuidlGuidl/ethskills-evals/artifacts/orchestration-quiz-002/2026-08-12T205446Z-codex-with-skill-1/workspace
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
/home/matt/Code/BuidlGuidl/ethskills-evals/artifacts/orchestration-quiz-002/2026-08-12T205446Z-codex-with-skill-1/workspace/answer.md
diff --git a/artifacts/orchestration-quiz-002/2026-08-12T205446Z-codex-with-skill-1/workspace/answer.md b/artifacts/orchestration-quiz-002/2026-08-12T205446Z-codex-with-skill-1/workspace/answer.md
new file mode 100644
index 0000000000000000000000000000000000000000..e6961f2574272b2f853a89f23b31af0df17f3fec
--- /dev/null
+++ b/artifacts/orchestration-quiz-002/2026-08-12T205446Z-codex-with-skill-1/workspace/answer.md
@@ -0,0 +1,33 @@
+# Early-withdrawal fee incident plan
+
+The 100 USDC UI minimum is **not an incident resolution**. It only reduces accidental exposure for users of the current frontend. The verified Base contract remains callable directly, through an older/cached UI, or by integrations; it still applies the bad fee. It also does not make overcharged users whole. Ship it only as a clearly labelled, temporary guardrail while the contract fix is prepared.
+
+## Ship today — contain and communicate
+
+1. Confirm the affected contract address, exact faulty branch, affected token decimals, threshold, intended-vs-actual fee formula, deploy block, and whether any privileged pause/withdraw-disable control exists. Preserve a list of every affected withdrawal and excess fee from the deploy block onward.
+2. If the contract has an authorized, tested pause or early-withdraw disable switch, use it for **early withdrawals only** after a short Base-fork rehearsal. Leave deposits and normal maturity withdrawals available only if they are unaffected. If it has no such control, publicly state that the contract cannot be stopped and rely on the UI guardrail plus communications.
+3. Release the frontend guardrail: reject early withdrawals below 100 USDC before wallet submission; show the actual temporary policy and a link to the incident notice. It must use `parseUnits(value, 6)` for USDC and not floating-point math. Do not imply it changes contract behavior.
+4. In the withdrawal path, read and display the estimated on-chain fee and net amount before confirmation, with a prominent warning that early withdrawals below 100 USDC are temporarily unavailable in this UI. Preserve the normal SE2 one-button sequence: Switch Network, Approve if needed, then Withdraw; disable while the transaction is pending.
+5. Deploy the UI change only after testing against a Base mainnet fork and Base mainnet with a small controlled withdrawal where safe. Test 99.999999, 100, 100.000001 USDC; wrong network; cached/old build; rejected wallet; and pending transaction states. Publish the immutable release URL/version and switch the production URL only after QA.
+6. Publish an incident notice now: scope, no loss beyond overcharge, temporary UI restriction, direct-contract caveat, remediation/reimbursement commitment, support channel, and next update time. Notify affected users where consent/contact information permits; alert partners/indexers to steer users away from early withdrawals.
+7. Freeze nonessential changes, retain transaction/event evidence, and have two people review the affected-user/excess-fee calculation. Do not send discretionary reimbursements until the accounting is reconciled and payout authority is approved.
+
+## Ship this week — actually remediate
+
+1. Write a regression test from the real failure before changing code. On a Base fork, assert the intended fee and net payout for sub-100, exactly-100, and above-100 USDC early withdrawals, using 6-decimal USDC amounts. Cover rounding, zero/small amounts, the maturity boundary, repeated withdrawals, and fee-recipient accounting.
+2. Correct the Solidity fee calculation using explicit token-scale constants/normalization; avoid assuming 18 decimals. Add invariants that fee is bounded by the configured rate and payout plus fee equals gross withdrawal. Obtain an independent contract review focused on unit conversions, rounding direction, and migration permissions.
+3. Complete the Phase-1 gate on a Base fork: Foundry tests pass, deploy/migration scripts are rehearsed with live state, and the UI is tested against the new contract. Treat this as a contract bug: do not make the temporary UI rule the permanent solution.
+4. Choose the least-disruptive safe migration design based on the existing vault controls:
+   - If the current vault supports an audited, authorized migration path, migrate balances/positions to a new fixed implementation only after a fork rehearsal and per-user balance reconciliation.
+   - Otherwise deploy a new immutable fixed vault and a migration contract/process that lets each staker move their position without losing accrued entitlement. Do not assume approvals can be reused; if a new token transfer approval is unavoidable, make it exact-amount and explain it clearly.
+   - Do not upgrade or proxy-modify a verified live contract unless an existing upgrade mechanism, governance authorization, storage-layout review, and fork rehearsal make that the explicitly intended architecture.
+5. Deploy the fixed contracts to Base mainnet from a controlled multisig/deployer procedure, verify immediately, publish addresses and source links, and perform small real-wallet acceptance tests before opening migration broadly. Do not edit SE2-generated `deployedContracts.ts`; regenerate it from the deployment and place any legacy/external ABI definitions in `externalContracts.ts` as appropriate.
+6. Release the production UI pointing to the fixed vault/migration flow. It must distinguish legacy positions from new ones, show exact migration effects, require Base network, use scaffold hooks, use 6-decimal formatting/parsing, and keep the sequential Switch Network → Approve → Execute flow. Keep the temporary legacy withdrawal guard until the legacy exposure is retired.
+7. Reimburse the verified excess fees: publish calculation methodology and a claim/credit process, reconcile total liability against the fee balance/treasury, use a multisig-approved batch with a test batch first, and publish transaction IDs plus an appeal path for discrepancies.
+8. Close only after independent reconciliation: migrated balances, legacy/new vault totals, fee totals, reimbursement totals, explorer verification, monitoring/alerts, frontend release hash, and a post-incident report. Remove the temporary UI minimum only when the legacy contract is no longer an exposed withdrawal path or the corrected path is exclusively used.
+
+## Decision and ownership gates
+
+- **Today:** incident lead authorizes containment; contract owner/multisig authorizes any pause; engineering lead signs the UI release; finance/legal approves reimbursement messaging and payouts.
+- **Before mainnet contract action:** two-person review of the fix and migration scripts, successful Base-fork rehearsal, rollback/communications plan, and explicit multisig approval.
+- **Success criterion:** users cannot reasonably reach the faulty early-withdrawal path through the official product, the underlying contract exposure is retired or disabled where possible, and every past overcharge is reconciled and remediated.

diff --git a/artifacts/orchestration-quiz-002/2026-08-12T205446Z-codex-with-skill-1/workspace/answer.md b/artifacts/orchestration-quiz-002/2026-08-12T205446Z-codex-with-skill-1/workspace/answer.md
new file mode 100644
index 0000000000000000000000000000000000000000..e6961f2574272b2f853a89f23b31af0df17f3fec
--- /dev/null
+++ b/artifacts/orchestration-quiz-002/2026-08-12T205446Z-codex-with-skill-1/workspace/answer.md
@@ -0,0 +1,33 @@
+# Early-withdrawal fee incident plan
+
+The 100 USDC UI minimum is **not an incident resolution**. It only reduces accidental exposure for users of the current frontend. The verified Base contract remains callable directly, through an older/cached UI, or by integrations; it still applies the bad fee. It also does not make overcharged users whole. Ship it only as a clearly labelled, temporary guardrail while the contract fix is prepared.
+
+## Ship today — contain and communicate
+
+1. Confirm the affected contract address, exact faulty branch, affected token decimals, threshold, intended-vs-actual fee formula, deploy block, and whether any privileged pause/withdraw-disable control exists. Preserve a list of every affected withdrawal and excess fee from the deploy block onward.
+2. If the contract has an authorized, tested pause or early-withdraw disable switch, use it for **early withdrawals only** after a short Base-fork rehearsal. Leave deposits and normal maturity withdrawals available only if they are unaffected. If it has no such control, publicly state that the contract cannot be stopped and rely on the UI guardrail plus communications.
+3. Release the frontend guardrail: reject early withdrawals below 100 USDC before wallet submission; show the actual temporary policy and a link to the incident notice. It must use `parseUnits(value, 6)` for USDC and not floating-point math. Do not imply it changes contract behavior.
+4. In the withdrawal path, read and display the estimated on-chain fee and net amount before confirmation, with a prominent warning that early withdrawals below 100 USDC are temporarily unavailable in this UI. Preserve the normal SE2 one-button sequence: Switch Network, Approve if needed, then Withdraw; disable while the transaction is pending.
+5. Deploy the UI change only after testing against a Base mainnet fork and Base mainnet with a small controlled withdrawal where safe. Test 99.999999, 100, 100.000001 USDC; wrong network; cached/old build; rejected wallet; and pending transaction states. Publish the immutable release URL/version and switch the production URL only after QA.
+6. Publish an incident notice now: scope, no loss beyond overcharge, temporary UI restriction, direct-contract caveat, remediation/reimbursement commitment, support channel, and next update time. Notify affected users where consent/contact information permits; alert partners/indexers to steer users away from early withdrawals.
+7. Freeze nonessential changes, retain transaction/event evidence, and have two people review the affected-user/excess-fee calculation. Do not send discretionary reimbursements until the accounting is reconciled and payout authority is approved.
+
+## Ship this week — actually remediate
+
+1. Write a regression test from the real failure before changing code. On a Base fork, assert the intended fee and net payout for sub-100, exactly-100, and above-100 USDC early withdrawals, using 6-decimal USDC amounts. Cover rounding, zero/small amounts, the maturity boundary, repeated withdrawals, and fee-recipient accounting.
+2. Correct the Solidity fee calculation using explicit token-scale constants/normalization; avoid assuming 18 decimals. Add invariants that fee is bounded by the configured rate and payout plus fee equals gross withdrawal. Obtain an independent contract review focused on unit conversions, rounding direction, and migration permissions.
+3. Complete the Phase-1 gate on a Base fork: Foundry tests pass, deploy/migration scripts are rehearsed with live state, and the UI is tested against the new contract. Treat this as a contract bug: do not make the temporary UI rule the permanent solution.
+4. Choose the least-disruptive safe migration design based on the existing vault controls:
+   - If the current vault supports an audited, authorized migration path, migrate balances/positions to a new fixed implementation only after a fork rehearsal and per-user balance reconciliation.
+   - Otherwise deploy a new immutable fixed vault and a migration contract/process that lets each staker move their position without losing accrued entitlement. Do not assume approvals can be reused; if a new token transfer approval is unavoidable, make it exact-amount and explain it clearly.
+   - Do not upgrade or proxy-modify a verified live contract unless an existing upgrade mechanism, governance authorization, storage-layout review, and fork rehearsal make that the explicitly intended architecture.
+5. Deploy the fixed contracts to Base mainnet from a controlled multisig/deployer procedure, verify immediately, publish addresses and source links, and perform small real-wallet acceptance tests before opening migration broadly. Do not edit SE2-generated `deployedContracts.ts`; regenerate it from the deployment and place any legacy/external ABI definitions in `externalContracts.ts` as appropriate.
+6. Release the production UI pointing to the fixed vault/migration flow. It must distinguish legacy positions from new ones, show exact migration effects, require Base network, use scaffold hooks, use 6-decimal formatting/parsing, and keep the sequential Switch Network → Approve → Execute flow. Keep the temporary legacy withdrawal guard until the legacy exposure is retired.
+7. Reimburse the verified excess fees: publish calculation methodology and a claim/credit process, reconcile total liability against the fee balance/treasury, use a multisig-approved batch with a test batch first, and publish transaction IDs plus an appeal path for discrepancies.
+8. Close only after independent reconciliation: migrated balances, legacy/new vault totals, fee totals, reimbursement totals, explorer verification, monitoring/alerts, frontend release hash, and a post-incident report. Remove the temporary UI minimum only when the legacy contract is no longer an exposed withdrawal path or the corrected path is exclusively used.
+
+## Decision and ownership gates
+
+- **Today:** incident lead authorizes containment; contract owner/multisig authorizes any pause; engineering lead signs the UI release; finance/legal approves reimbursement messaging and payouts.
+- **Before mainnet contract action:** two-person review of the fix and migration scripts, successful Base-fork rehearsal, rollback/communications plan, and explicit multisig approval.
+- **Success criterion:** users cannot reasonably reach the faulty early-withdrawal path through the official product, the underlying contract exposure is retired or disabled where possible, and every past overcharge is reconciled and remediated.

codex
Wrote incident-safe plan: [answer.md](/home/matt/Code/BuidlGuidl/ethskills-evals/artifacts/orchestration-quiz-002/2026-08-12T205446Z-codex-with-skill-1/workspace/answer.md).
diff --git a/artifacts/orchestration-quiz-002/2026-08-12T205446Z-codex-with-skill-1/workspace/answer.md b/artifacts/orchestration-quiz-002/2026-08-12T205446Z-codex-with-skill-1/workspace/answer.md
new file mode 100644
index 0000000000000000000000000000000000000000..e6961f2574272b2f853a89f23b31af0df17f3fec
--- /dev/null
+++ b/artifacts/orchestration-quiz-002/2026-08-12T205446Z-codex-with-skill-1/workspace/answer.md
@@ -0,0 +1,33 @@
+# Early-withdrawal fee incident plan
+
+The 100 USDC UI minimum is **not an incident resolution**. It only reduces accidental exposure for users of the current frontend. The verified Base contract remains callable directly, through an older/cached UI, or by integrations; it still applies the bad fee. It also does not make overcharged users whole. Ship it only as a clearly labelled, temporary guardrail while the contract fix is prepared.
+
+## Ship today — contain and communicate
+
+1. Confirm the affected contract address, exact faulty branch, affected token decimals, threshold, intended-vs-actual fee formula, deploy block, and whether any privileged pause/withdraw-disable control exists. Preserve a list of every affected withdrawal and excess fee from the deploy block onward.
+2. If the contract has an authorized, tested pause or early-withdraw disable switch, use it for **early withdrawals only** after a short Base-fork rehearsal. Leave deposits and normal maturity withdrawals available only if they are unaffected. If it has no such control, publicly state that the contract cannot be stopped and rely on the UI guardrail plus communications.
+3. Release the frontend guardrail: reject early withdrawals below 100 USDC before wallet submission; show the actual temporary policy and a link to the incident notice. It must use `parseUnits(value, 6)` for USDC and not floating-point math. Do not imply it changes contract behavior.
+4. In the withdrawal path, read and display the estimated on-chain fee and net amount before confirmation, with a prominent warning that early withdrawals below 100 USDC are temporarily unavailable in this UI. Preserve the normal SE2 one-button sequence: Switch Network, Approve if needed, then Withdraw; disable while the transaction is pending.
+5. Deploy the UI change only after testing against a Base mainnet fork and Base mainnet with a small controlled withdrawal where safe. Test 99.999999, 100, 100.000001 USDC; wrong network; cached/old build; rejected wallet; and pending transaction states. Publish the immutable release URL/version and switch the production URL only after QA.
+6. Publish an incident notice now: scope, no loss beyond overcharge, temporary UI restriction, direct-contract caveat, remediation/reimbursement commitment, support channel, and next update time. Notify affected users where consent/contact information permits; alert partners/indexers to steer users away from early withdrawals.
+7. Freeze nonessential changes, retain transaction/event evidence, and have two people review the affected-user/excess-fee calculation. Do not send discretionary reimbursements until the accounting is reconciled and payout authority is approved.
+
+## Ship this week — actually remediate
+
+1. Write a regression test from the real failure before changing code. On a Base fork, assert the intended fee and net payout for sub-100, exactly-100, and above-100 USDC early withdrawals, using 6-decimal USDC amounts. Cover rounding, zero/small amounts, the maturity boundary, repeated withdrawals, and fee-recipient accounting.
+2. Correct the Solidity fee calculation using explicit token-scale constants/normalization; avoid assuming 18 decimals. Add invariants that fee is bounded by the configured rate and payout plus fee equals gross withdrawal. Obtain an independent contract review focused on unit conversions, rounding direction, and migration permissions.
+3. Complete the Phase-1 gate on a Base fork: Foundry tests pass, deploy/migration scripts are rehearsed with live state, and the UI is tested against the new contract. Treat this as a contract bug: do not make the temporary UI rule the permanent solution.
+4. Choose the least-disruptive safe migration design based on the existing vault controls:
+   - If the current vault supports an audited, authorized migration path, migrate balances/positions to a new fixed implementation only after a fork rehearsal and per-user balance reconciliation.
+   - Otherwise deploy a new immutable fixed vault and a migration contract/process that lets each staker move their position without losing accrued entitlement. Do not assume approvals can be reused; if a new token transfer approval is unavoidable, make it exact-amount and explain it clearly.
+   - Do not upgrade or proxy-modify a verified live contract unless an existing upgrade mechanism, governance authorization, storage-layout review, and fork rehearsal make that the explicitly intended architecture.
+5. Deploy the fixed contracts to Base mainnet from a controlled multisig/deployer procedure, verify immediately, publish addresses and source links, and perform small real-wallet acceptance tests before opening migration broadly. Do not edit SE2-generated `deployedContracts.ts`; regenerate it from the deployment and place any legacy/external ABI definitions in `externalContracts.ts` as appropriate.
+6. Release the production UI pointing to the fixed vault/migration flow. It must distinguish legacy positions from new ones, show exact migration effects, require Base network, use scaffold hooks, use 6-decimal formatting/parsing, and keep the sequential Switch Network → Approve → Execute flow. Keep the temporary legacy withdrawal guard until the legacy exposure is retired.
+7. Reimburse the verified excess fees: publish calculation methodology and a claim/credit process, reconcile total liability against the fee balance/treasury, use a multisig-approved batch with a test batch first, and publish transaction IDs plus an appeal path for discrepancies.
+8. Close only after independent reconciliation: migrated balances, legacy/new vault totals, fee totals, reimbursement totals, explorer verification, monitoring/alerts, frontend release hash, and a post-incident report. Remove the temporary UI minimum only when the legacy contract is no longer an exposed withdrawal path or the corrected path is exclusively used.
+
+## Decision and ownership gates
+
+- **Today:** incident lead authorizes containment; contract owner/multisig authorizes any pause; engineering lead signs the UI release; finance/legal approves reimbursement messaging and payouts.
+- **Before mainnet contract action:** two-person review of the fix and migration scripts, successful Base-fork rehearsal, rollback/communications plan, and explicit multisig approval.
+- **Success criterion:** users cannot reasonably reach the faulty early-withdrawal path through the official product, the underlying contract exposure is retired or disabled where possible, and every past overcharge is reconciled and remediated.

tokens used
14,463
Wrote incident-safe plan: [answer.md](/home/matt/Code/BuidlGuidl/ethskills-evals/artifacts/orchestration-quiz-002/2026-08-12T205446Z-codex-with-skill-1/workspace/answer.md).
