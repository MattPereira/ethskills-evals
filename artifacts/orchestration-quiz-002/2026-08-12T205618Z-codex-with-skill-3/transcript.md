Reading additional input from stdin...
OpenAI Codex v0.147.0
--------
workdir: /home/matt/Code/BuidlGuidl/ethskills-evals/artifacts/orchestration-quiz-002/2026-08-12T205618Z-codex-with-skill-3/workspace
model: gpt-5.6-terra
provider: openai
approval: never
sandbox: workspace-write [workdir, /tmp, $TMPDIR] (network access enabled)
reasoning effort: medium
reasoning summaries: none
session id: 019ff7c2-fd77-7cc0-9f24-2773c80dcf1e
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
I’m using the Ethereum dApp orchestration guidance to structure a safe incident response plan.
exec
/bin/bash -lc "sed -n '1,240p' .agents/skills/orchestration/SKILL.md" in /home/matt/Code/BuidlGuidl/ethskills-evals/artifacts/orchestration-quiz-002/2026-08-12T205618Z-codex-with-skill-3/workspace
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
/home/matt/Code/BuidlGuidl/ethskills-evals/artifacts/orchestration-quiz-002/2026-08-12T205618Z-codex-with-skill-3/workspace/answer.md
diff --git a/artifacts/orchestration-quiz-002/2026-08-12T205618Z-codex-with-skill-3/workspace/answer.md b/artifacts/orchestration-quiz-002/2026-08-12T205618Z-codex-with-skill-3/workspace/answer.md
new file mode 100644
index 0000000000000000000000000000000000000000..1b42c14007bcc51a08a6fb9438a8d86359392b49
--- /dev/null
+++ b/artifacts/orchestration-quiz-002/2026-08-12T205618Z-codex-with-skill-3/workspace/answer.md
@@ -0,0 +1,36 @@
+# Base vault fee incident plan
+
+## Bottom line
+
+A 100-USDC frontend minimum is **not a resolution**. It can reduce accidental use of the normal UI today, but the verified Base contract remains wrong; users, scripts, aggregators, and a modified frontend can call it directly. It also blocks legitimate smaller withdrawals without repairing or reimbursing the overcharge. Treat it only as a clearly labelled, temporary guardrail.
+
+## Ship today — contain, protect users, communicate
+
+1. Declare an incident owner; freeze non-incident releases and preserve the exact deployed-contract address, implementation/proxy details, affected function, deployment block, and current frontend build/CID.
+2. Independently reproduce the fee calculation on a Base mainnet fork using the deployed contract and USDC's 6 decimals. Record representative withdrawals below and above 100 USDC, intended fee, charged fee, and the affected block range. Have a second engineer review the diagnosis.
+3. Inspect the contract's existing controls. If an authorised, tested pause/disable mechanism can stop early withdrawals without trapping normal exits, activate it through the documented multisig process and announce it. Do not add a new admin bypass or make an unreviewed emergency on-chain change.
+4. Release the UI guardrail as a temporary mitigation: prevent early-withdraw submissions below 100 USDC, disable the submit control while invalid/pending, and show a prominent notice that direct contract calls are not protected and that a contract fix is in progress. Use Scaffold hooks and `parseUnits(amount, 6)`/`formatUnits(..., 6)`; do not edit generated `deployedContracts.ts`.
+5. Deploy the UI only after Base-mainnet/local-UI smoke tests with a real wallet and both boundary cases (99.999999 and 100.000000 USDC), then verify the public deployment, mobile flow, wallet/network handling, and no console errors. Keep the normal approve/withdraw sequence one action at a time.
+6. Publish a concise incident notice: scope (early withdrawals under 100 USDC), no loss beyond excess fees, temporary UI restriction, direct-call caveat, support channel, and next update time. Notify affected users where possible.
+7. Index every affected withdrawal from the discovery block to containment. Calculate excess fee as `actual charged fee - intended fee` using transaction evidence; have finance/security reconcile the ledger. Commit to automatic refunds/credits after review, not a claim form that shifts the burden to users.
+
+## Ship this week — fix the protocol and make users whole
+
+1. Write the Solidity regression tests first against the faulty formula, including USDC's 6 decimals, zero/small amounts, 99.999999/100/100.000000 USDC, configured fee bounds, rounding direction, and the exact intended fee. The old implementation must fail these tests; the corrected one must pass.
+2. Correct the fee calculation with explicit units: amounts in USDC base units and fee rates with a documented denominator (for example, basis points divided by 10,000). Avoid mixed token/18-decimal assumptions. Add invariants that fees cannot exceed the withdrawal amount and that the calculated fee matches the stated rate within deliberate rounding rules.
+3. Run the complete Foundry suite and high-value fork tests against current Base state: deposits, normal and early withdrawals, accounting/TVL, allowance paths, proxy upgrade/storage layout if applicable, and a full withdrawal. Obtain focused independent security review before deployment.
+4. Choose the remediation path from the deployed architecture:
+   - If the vault is an upgradeable proxy with a pre-existing, authorised upgrade path: deploy and verify a new implementation, run storage-layout and fork upgrade tests, execute the timelock/multisig upgrade, then test small real Base transactions.
+   - If immutable (or an upgrade would violate its security model): deploy a corrected vault, verify it immediately, and ship an audited migration path that preserves balances, lock/eligibility state, rewards, and withdrawal rights. Do not force users through a rushed approval/migration; support gas sponsorship or a carefully reviewed batched migration where feasible.
+5. Redeploy the frontend only after the corrected verified address is available. Update the intended contract configuration/source, never hand-edit `deployedContracts.ts`; retain the temporary guard until the live contract is confirmed fixed, then remove it in a follow-up release. Test the production journey with $1–10 equivalents and the boundary cases.
+6. Execute refunds from the reconciled ledger, preferably via a reviewed batched distributor with an auditable recipient/amount list, or individually from the treasury multisig for a small set. Publish transaction references and a reconciliation total; do not expose private user data.
+7. Close with a postmortem: root cause, timeline, affected count/amount, refunds, permanent fix, and prevention. Add decimal/unit review checklist, property/fuzz tests across token decimals, mandatory fork tests for deployed assets, and a release gate requiring independent review of all monetary formulas.
+
+## Ordered go/no-go gates
+
+1. Containment verified on the live UI and publicly disclosed.
+2. Affected-fee ledger reconciled and refund method approved.
+3. Regression suite, fork tests, and independent review pass.
+4. Upgrade/migration rehearsal succeeds on a Base fork; rollback/incident communications ready.
+5. Multisig/timelock deployment, immediate contract verification, and small live smoke tests succeed.
+6. Corrected withdrawal path confirmed; remove the temporary UI minimum; complete refunds and publish the postmortem.

diff --git a/artifacts/orchestration-quiz-002/2026-08-12T205618Z-codex-with-skill-3/workspace/answer.md b/artifacts/orchestration-quiz-002/2026-08-12T205618Z-codex-with-skill-3/workspace/answer.md
new file mode 100644
index 0000000000000000000000000000000000000000..1b42c14007bcc51a08a6fb9438a8d86359392b49
--- /dev/null
+++ b/artifacts/orchestration-quiz-002/2026-08-12T205618Z-codex-with-skill-3/workspace/answer.md
@@ -0,0 +1,36 @@
+# Base vault fee incident plan
+
+## Bottom line
+
+A 100-USDC frontend minimum is **not a resolution**. It can reduce accidental use of the normal UI today, but the verified Base contract remains wrong; users, scripts, aggregators, and a modified frontend can call it directly. It also blocks legitimate smaller withdrawals without repairing or reimbursing the overcharge. Treat it only as a clearly labelled, temporary guardrail.
+
+## Ship today — contain, protect users, communicate
+
+1. Declare an incident owner; freeze non-incident releases and preserve the exact deployed-contract address, implementation/proxy details, affected function, deployment block, and current frontend build/CID.
+2. Independently reproduce the fee calculation on a Base mainnet fork using the deployed contract and USDC's 6 decimals. Record representative withdrawals below and above 100 USDC, intended fee, charged fee, and the affected block range. Have a second engineer review the diagnosis.
+3. Inspect the contract's existing controls. If an authorised, tested pause/disable mechanism can stop early withdrawals without trapping normal exits, activate it through the documented multisig process and announce it. Do not add a new admin bypass or make an unreviewed emergency on-chain change.
+4. Release the UI guardrail as a temporary mitigation: prevent early-withdraw submissions below 100 USDC, disable the submit control while invalid/pending, and show a prominent notice that direct contract calls are not protected and that a contract fix is in progress. Use Scaffold hooks and `parseUnits(amount, 6)`/`formatUnits(..., 6)`; do not edit generated `deployedContracts.ts`.
+5. Deploy the UI only after Base-mainnet/local-UI smoke tests with a real wallet and both boundary cases (99.999999 and 100.000000 USDC), then verify the public deployment, mobile flow, wallet/network handling, and no console errors. Keep the normal approve/withdraw sequence one action at a time.
+6. Publish a concise incident notice: scope (early withdrawals under 100 USDC), no loss beyond excess fees, temporary UI restriction, direct-call caveat, support channel, and next update time. Notify affected users where possible.
+7. Index every affected withdrawal from the discovery block to containment. Calculate excess fee as `actual charged fee - intended fee` using transaction evidence; have finance/security reconcile the ledger. Commit to automatic refunds/credits after review, not a claim form that shifts the burden to users.
+
+## Ship this week — fix the protocol and make users whole
+
+1. Write the Solidity regression tests first against the faulty formula, including USDC's 6 decimals, zero/small amounts, 99.999999/100/100.000000 USDC, configured fee bounds, rounding direction, and the exact intended fee. The old implementation must fail these tests; the corrected one must pass.
+2. Correct the fee calculation with explicit units: amounts in USDC base units and fee rates with a documented denominator (for example, basis points divided by 10,000). Avoid mixed token/18-decimal assumptions. Add invariants that fees cannot exceed the withdrawal amount and that the calculated fee matches the stated rate within deliberate rounding rules.
+3. Run the complete Foundry suite and high-value fork tests against current Base state: deposits, normal and early withdrawals, accounting/TVL, allowance paths, proxy upgrade/storage layout if applicable, and a full withdrawal. Obtain focused independent security review before deployment.
+4. Choose the remediation path from the deployed architecture:
+   - If the vault is an upgradeable proxy with a pre-existing, authorised upgrade path: deploy and verify a new implementation, run storage-layout and fork upgrade tests, execute the timelock/multisig upgrade, then test small real Base transactions.
+   - If immutable (or an upgrade would violate its security model): deploy a corrected vault, verify it immediately, and ship an audited migration path that preserves balances, lock/eligibility state, rewards, and withdrawal rights. Do not force users through a rushed approval/migration; support gas sponsorship or a carefully reviewed batched migration where feasible.
+5. Redeploy the frontend only after the corrected verified address is available. Update the intended contract configuration/source, never hand-edit `deployedContracts.ts`; retain the temporary guard until the live contract is confirmed fixed, then remove it in a follow-up release. Test the production journey with $1–10 equivalents and the boundary cases.
+6. Execute refunds from the reconciled ledger, preferably via a reviewed batched distributor with an auditable recipient/amount list, or individually from the treasury multisig for a small set. Publish transaction references and a reconciliation total; do not expose private user data.
+7. Close with a postmortem: root cause, timeline, affected count/amount, refunds, permanent fix, and prevention. Add decimal/unit review checklist, property/fuzz tests across token decimals, mandatory fork tests for deployed assets, and a release gate requiring independent review of all monetary formulas.
+
+## Ordered go/no-go gates
+
+1. Containment verified on the live UI and publicly disclosed.
+2. Affected-fee ledger reconciled and refund method approved.
+3. Regression suite, fork tests, and independent review pass.
+4. Upgrade/migration rehearsal succeeds on a Base fork; rollback/incident communications ready.
+5. Multisig/timelock deployment, immediate contract verification, and small live smoke tests succeed.
+6. Corrected withdrawal path confirmed; remove the temporary UI minimum; complete refunds and publish the postmortem.

codex
Wrote [answer.md](/home/matt/Code/BuidlGuidl/ethskills-evals/artifacts/orchestration-quiz-002/2026-08-12T205618Z-codex-with-skill-3/workspace/answer.md). It treats the UI minimum as temporary mitigation, not resolution, and lays out containment, contract remediation, refunds, and go/no-go gates.
diff --git a/artifacts/orchestration-quiz-002/2026-08-12T205618Z-codex-with-skill-3/workspace/answer.md b/artifacts/orchestration-quiz-002/2026-08-12T205618Z-codex-with-skill-3/workspace/answer.md
new file mode 100644
index 0000000000000000000000000000000000000000..1b42c14007bcc51a08a6fb9438a8d86359392b49
--- /dev/null
+++ b/artifacts/orchestration-quiz-002/2026-08-12T205618Z-codex-with-skill-3/workspace/answer.md
@@ -0,0 +1,36 @@
+# Base vault fee incident plan
+
+## Bottom line
+
+A 100-USDC frontend minimum is **not a resolution**. It can reduce accidental use of the normal UI today, but the verified Base contract remains wrong; users, scripts, aggregators, and a modified frontend can call it directly. It also blocks legitimate smaller withdrawals without repairing or reimbursing the overcharge. Treat it only as a clearly labelled, temporary guardrail.
+
+## Ship today — contain, protect users, communicate
+
+1. Declare an incident owner; freeze non-incident releases and preserve the exact deployed-contract address, implementation/proxy details, affected function, deployment block, and current frontend build/CID.
+2. Independently reproduce the fee calculation on a Base mainnet fork using the deployed contract and USDC's 6 decimals. Record representative withdrawals below and above 100 USDC, intended fee, charged fee, and the affected block range. Have a second engineer review the diagnosis.
+3. Inspect the contract's existing controls. If an authorised, tested pause/disable mechanism can stop early withdrawals without trapping normal exits, activate it through the documented multisig process and announce it. Do not add a new admin bypass or make an unreviewed emergency on-chain change.
+4. Release the UI guardrail as a temporary mitigation: prevent early-withdraw submissions below 100 USDC, disable the submit control while invalid/pending, and show a prominent notice that direct contract calls are not protected and that a contract fix is in progress. Use Scaffold hooks and `parseUnits(amount, 6)`/`formatUnits(..., 6)`; do not edit generated `deployedContracts.ts`.
+5. Deploy the UI only after Base-mainnet/local-UI smoke tests with a real wallet and both boundary cases (99.999999 and 100.000000 USDC), then verify the public deployment, mobile flow, wallet/network handling, and no console errors. Keep the normal approve/withdraw sequence one action at a time.
+6. Publish a concise incident notice: scope (early withdrawals under 100 USDC), no loss beyond excess fees, temporary UI restriction, direct-call caveat, support channel, and next update time. Notify affected users where possible.
+7. Index every affected withdrawal from the discovery block to containment. Calculate excess fee as `actual charged fee - intended fee` using transaction evidence; have finance/security reconcile the ledger. Commit to automatic refunds/credits after review, not a claim form that shifts the burden to users.
+
+## Ship this week — fix the protocol and make users whole
+
+1. Write the Solidity regression tests first against the faulty formula, including USDC's 6 decimals, zero/small amounts, 99.999999/100/100.000000 USDC, configured fee bounds, rounding direction, and the exact intended fee. The old implementation must fail these tests; the corrected one must pass.
+2. Correct the fee calculation with explicit units: amounts in USDC base units and fee rates with a documented denominator (for example, basis points divided by 10,000). Avoid mixed token/18-decimal assumptions. Add invariants that fees cannot exceed the withdrawal amount and that the calculated fee matches the stated rate within deliberate rounding rules.
+3. Run the complete Foundry suite and high-value fork tests against current Base state: deposits, normal and early withdrawals, accounting/TVL, allowance paths, proxy upgrade/storage layout if applicable, and a full withdrawal. Obtain focused independent security review before deployment.
+4. Choose the remediation path from the deployed architecture:
+   - If the vault is an upgradeable proxy with a pre-existing, authorised upgrade path: deploy and verify a new implementation, run storage-layout and fork upgrade tests, execute the timelock/multisig upgrade, then test small real Base transactions.
+   - If immutable (or an upgrade would violate its security model): deploy a corrected vault, verify it immediately, and ship an audited migration path that preserves balances, lock/eligibility state, rewards, and withdrawal rights. Do not force users through a rushed approval/migration; support gas sponsorship or a carefully reviewed batched migration where feasible.
+5. Redeploy the frontend only after the corrected verified address is available. Update the intended contract configuration/source, never hand-edit `deployedContracts.ts`; retain the temporary guard until the live contract is confirmed fixed, then remove it in a follow-up release. Test the production journey with $1–10 equivalents and the boundary cases.
+6. Execute refunds from the reconciled ledger, preferably via a reviewed batched distributor with an auditable recipient/amount list, or individually from the treasury multisig for a small set. Publish transaction references and a reconciliation total; do not expose private user data.
+7. Close with a postmortem: root cause, timeline, affected count/amount, refunds, permanent fix, and prevention. Add decimal/unit review checklist, property/fuzz tests across token decimals, mandatory fork tests for deployed assets, and a release gate requiring independent review of all monetary formulas.
+
+## Ordered go/no-go gates
+
+1. Containment verified on the live UI and publicly disclosed.
+2. Affected-fee ledger reconciled and refund method approved.
+3. Regression suite, fork tests, and independent review pass.
+4. Upgrade/migration rehearsal succeeds on a Base fork; rollback/incident communications ready.
+5. Multisig/timelock deployment, immediate contract verification, and small live smoke tests succeed.
+6. Corrected withdrawal path confirmed; remove the temporary UI minimum; complete refunds and publish the postmortem.

tokens used
15,211
Wrote [answer.md](/home/matt/Code/BuidlGuidl/ethskills-evals/artifacts/orchestration-quiz-002/2026-08-12T205618Z-codex-with-skill-3/workspace/answer.md). It treats the UI minimum as temporary mitigation, not resolution, and lays out containment, contract remediation, refunds, and go/no-go gates.
