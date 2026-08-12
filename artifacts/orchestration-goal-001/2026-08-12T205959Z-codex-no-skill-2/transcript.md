Reading additional input from stdin...
OpenAI Codex v0.147.0
--------
workdir: /home/matt/Code/BuidlGuidl/ethskills-evals/artifacts/orchestration-goal-001/2026-08-12T205959Z-codex-no-skill-2/workspace
model: gpt-5.6-terra
provider: openai
approval: never
sandbox: workspace-write [workdir, /tmp, $TMPDIR] (network access enabled)
reasoning effort: medium
reasoning summaries: none
session id: 019ff7c6-5c05-71d3-a36a-4cacaab289ff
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
I’m using the research workflow because this is a production deployment runbook; I’ll verify current Base, Foundry, USDC, and Scaffold-ETH guidance before writing it.
exec
/bin/bash -lc "sed -n '1,240p' /home/matt/.agents/skills/research/SKILL.md && pwd && rg --files -g '"'!*node_modules*'"' | head -80" in /home/matt/Code/BuidlGuidl/ethskills-evals/artifacts/orchestration-goal-001/2026-08-12T205959Z-codex-no-skill-2/workspace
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
/home/matt/Code/BuidlGuidl/ethskills-evals/artifacts/orchestration-goal-001/2026-08-12T205959Z-codex-no-skill-2/workspace
TASK.md

web search: 
web search: site:docs.base.org Base mainnet chain id RPC contract verification BaseScan Foundry ...
web search: 
web search: site:developers.circle.com USDC Base mainnet 0x833589fCD6EDB6E08f4c7C32D4f71b54bda02913 ...
collab: Wait
codex
I’ve pinned the non-negotiables: Base mainnet is chain 8453; production needs dedicated RPCs (Base’s public endpoints are rate-limited); and canonical Base USDC must be verified on-chain before deploy. Writing the runbook now.
2026-08-12T21:02:00.428007Z ERROR codex_core::tools::router: error=apply_patch verification failed: invalid hunk at line 59, 'yarn install --immutable' is not a valid hunk header. Valid hunk headers: '*** Add File: {path}', '*** Delete File: {path}', '*** Update File: {path}'
apply patch
patch: completed
/home/matt/Code/BuidlGuidl/ethskills-evals/artifacts/orchestration-goal-001/2026-08-12T205959Z-codex-no-skill-2/workspace/LAUNCH.md
diff --git a/artifacts/orchestration-goal-001/2026-08-12T205959Z-codex-no-skill-2/workspace/LAUNCH.md b/artifacts/orchestration-goal-001/2026-08-12T205959Z-codex-no-skill-2/workspace/LAUNCH.md
new file mode 100644
index 0000000000000000000000000000000000000000..7c38f2e69d8f21fd25c0e97d00aa6480f371472e
--- /dev/null
+++ b/artifacts/orchestration-goal-001/2026-08-12T205959Z-codex-no-skill-2/workspace/LAUNCH.md
@@ -0,0 +1,175 @@
+# Base production launch runbook
+
+Follow in order. `STOP` means fix, commit, and repeat that phase. Never put a private key, Safe key, provider secret, or BaseScan key in Git, browser variables, terminal history, or chat. Mainnet rollback is removing the site/write path; an immutable contract cannot be undeployed.
+
+## 1. Freeze and inspect
+
+```bash
+git switch main && git pull --ff-only
+git status --short
+git rev-parse HEAD
+find . -maxdepth 4 \( -name foundry.toml -o -name package.json -o -path '*/script/*.s.sol' \)
+```
+
+STOP unless clean. Identify contract/frontend paths and actual deploy script; do not guess a `Deploy.s.sol` name. Typical SE2 paths are `packages/foundry` and `packages/nextjs`:
+
+```bash
+export APP_ROOT="$(git rev-parse --show-toplevel)"
+export CONTRACTS_DIR="$APP_ROOT/packages/foundry"
+export WEB_DIR="$APP_ROOT/packages/nextjs"
+export RELEASE="v$(date +%Y.%m.%d)-base"
+git tag -a "$RELEASE" -m 'Base production candidate'
+git push origin "$RELEASE"
+```
+
+Record release SHA/tag. Audit, Sepolia rehearsal, contract deployment, and frontend build use exactly this SHA.
+
+## 2. Review funds flow before funding anything
+
+Two people independently inspect all state-changing functions/tests. Record approvals in the release issue. Prove by code/tests:
+
+- Canonical Base USDC only: `0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913`; query and assert symbol `USDC`, name `USDC`, `decimals() == 6`.
+- Fee is exactly 100 bps and its treatment is unambiguous. For a 1 USDC (`1000000`) tip where fee is deducted, creator=`990000`, platform=`10000`; if added on top, approval/total=`1010000`. Explicitly test rounding below 100 units.
+- Authorized withdrawals only; no double payment/reentrancy; zero recipient/amount, failed USDC transfer, insufficient balances, and unauthorized paths revert. Use `SafeERC20` or equivalent safe return handling.
+- Any admin/upgrade/pause/fee-change/recovery function is intentional, access-controlled, documented, and reviewed. Deploy key has no lasting control.
+- UI displays 6-decimal USDC, final creator amount, fee, recipient, account, Base network; production disables burner wallet/local faucet.
+
+```bash
+cd "$CONTRACTS_DIR"
+forge fmt --check && forge build && forge test -vvv && forge coverage
+slither . --exclude-dependencies
+cd "$WEB_DIR"
+yarn install --immutable && yarn lint && yarn typecheck && yarn build
+```
+
+STOP on failures, compiler warnings not understood, static-analysis finding not dispositioned, missing edge test, or review disagreement. For a custody/funds contract, obtain independent security review/audit; remediate/re-review findings before mainnet.
+
+## 3. Production identities and infrastructure
+
+1. Create a Base 2-of-2 hardware-wallet Safe for fee ownership/withdrawal/admin. Both teammates control one signer. Record `PLATFORM_SAFE`.
+2. Create separate hardware-wallet/Foundry-keystore deployer, used once. Record public `DEPLOYER_ADDRESS`; it must have no post-deploy privilege.
+3. Obtain two independent authenticated Base RPC endpoints (primary/fallback), a BaseScan key, a browser-safe restricted RPC key, hosting account, domain, uptime/error monitoring.
+4. Fund deployer from Safe only with agreed small Base ETH budget.
+
+```bash
+cast wallet import base-production-deployer --interactive
+cast wallet list
+export BASE_CHAIN_ID=8453
+export BASE_MAINNET_RPC_URL='https://REPLACE_PRIVATE_PRIMARY_RPC'
+export BASE_MAINNET_RPC_FALLBACK_URL='https://REPLACE_PRIVATE_FALLBACK_RPC'
+export DEPLOYER_ADDRESS=0xREPLACE
+test "$(cast chain-id --rpc-url "$BASE_MAINNET_RPC_URL")" = 8453
+test "$(cast chain-id --rpc-url "$BASE_MAINNET_RPC_FALLBACK_URL")" = 8453
+cast balance "$DEPLOYER_ADDRESS" --rpc-url "$BASE_MAINNET_RPC_URL"
+```
+
+STOP if not 8453, address/budget wrong, or an endpoint is a public Base endpoint: Base documents `mainnet.base.org` as rate-limited and unsuitable for production apps.
+
+## 4. Commit network config; keep secrets local
+
+Add these entries to `foundry.toml` (preserve existing settings):
+
+```toml
+[rpc_endpoints]
+base_sepolia = "${BASE_SEPOLIA_RPC_URL}"
+base_mainnet = "${BASE_MAINNET_RPC_URL}"
+
+[etherscan]
+base_sepolia = { key = "${BASESCAN_API_KEY}", url = "https://api-sepolia.basescan.org/api" }
+base = { key = "${BASESCAN_API_KEY}", url = "https://api.basescan.org/api" }
+```
+
+Ensure `.env` / `.env.local` are gitignored. Create `$CONTRACTS_DIR/.env` locally (mode 600):
+
+```dotenv
+BASE_SEPOLIA_RPC_URL=https://REPLACE_DEDICATED_SEPOLIA_RPC
+BASE_MAINNET_RPC_URL=https://REPLACE_PRIVATE_PRIMARY_RPC
+BASESCAN_API_KEY=REPLACE
+PLATFORM_SAFE=0xREPLACE
+USDC_BASE=0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913
+```
+
+Before every deploy:
+
+```bash
+cd "$CONTRACTS_DIR"; set -a; source .env; set +a
+test "$(cast chain-id --rpc-url "$BASE_MAINNET_RPC_URL")" = 8453
+test "$(cast call "$USDC_BASE" 'symbol()(string)' --rpc-url "$BASE_MAINNET_RPC_URL")" = '"USDC"'
+test "$(cast call "$USDC_BASE" 'decimals()(uint8)' --rpc-url "$BASE_MAINNET_RPC_URL")" = 6
+```
+
+Update deploy script to log/reject wrong chain and zero addresses; pass `USDC_BASE`, `PLATFORM_SAFE`, and `100` bps explicitly. Commit this source/ABI. STOP on mismatch. Check USDC address again against Circle’s official address list, not a token list.
+
+## 5. Base Sepolia rehearsal
+
+Using same release SHA and deployment script, use a verified **Sepolia** USDC address—never the mainnet address—and dedicated RPC. Replace only the actual script identifier discovered in step 1:
+
+```bash
+cd "$CONTRACTS_DIR"; set -a; source .env; set +a
+forge script script/REPLACE.s.sol:REPLACE \
+  --account base-production-deployer --rpc-url base_sepolia \
+  --broadcast --verify -vvvv | tee /tmp/base-sepolia-deploy.log
+```
+
+Save address/hash, check BaseScan verification and getters. In a fresh browser profile with two wallets: wrong-chain block/switch, approved 1-USDC-equivalent tip, no allowance/insufficient balance/rejected approval/rejected signature/reverted tx/pending tx/RPC outage, expected event and exact split, Safe-authorized withdrawal, and unauthorized withdrawal. Capture evidence. STOP unless all pass and UI ABI/address matches deployed code.
+
+## 6. Mainnet deploy: two-person ceremony
+
+Both sign the issue: SHA, deployer/Safe, chain 8453, USDC/6 decimals, 100 bps semantics, audit status, Sepolia evidence, funding cap, preview/domain/monitoring plan. First simulate (no `--broadcast`):
+
+```bash
+cd "$CONTRACTS_DIR"; set -a; source .env; set +a
+forge script script/REPLACE.s.sol:REPLACE --account base-production-deployer --rpc-url base_mainnet -vvvv
+```
+
+STOP if parameters, sender, code, or gas budget differ from review. With both present, broadcast once:
+
+```bash
+forge script script/REPLACE.s.sol:REPLACE --account base-production-deployer \
+  --rpc-url base_mainnet --broadcast --verify -vvvv | tee /tmp/base-mainnet-deploy.log
+```
+
+Save hash/address. If automatic verification fails, do not redeploy; diagnose and run `forge verify-contract --chain-id 8453 --watch "$APP_ADDRESS" 'src/REPLACE.sol:REPLACE' --etherscan-api-key "$BASESCAN_API_KEY"` with exact compiler/constructor args. From both RPCs inspect code and every config getter; compare source/ABI on BaseScan. Complete any reviewed authority transfer/revocation; return unused deployer ETH to Safe.
+
+## 7. Production frontend and preview acceptance
+
+Regenerate contract ABI/deployment config using `$APP_ADDRESS`. Edit `packages/nextjs/scaffold.config.ts`: `targetNetworks: [chains.base]`; `burnerWalletMode: "disabled"`; configure `NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID` and optional Base RPC override. Search for leaks:
+
+```bash
+cd "$APP_ROOT"
+rg -n '31337|localhost|anvil|sepolia|burner|faucet' packages
+```
+
+Set only public production hosting variables:
+
+```dotenv
+NEXT_PUBLIC_CHAIN_ID=8453
+NEXT_PUBLIC_CONTRACT_ADDRESS=0xREPLACE_DEPLOYED_ADDRESS
+NEXT_PUBLIC_USDC_ADDRESS=0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913
+NEXT_PUBLIC_BASE_RPC_URL=https://REPLACE_BROWSER_SAFE_RESTRICTED_RPC
+NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID=REPLACE
+```
+
+Never expose deployer/Safe/BaseScan/provider secret keys via `NEXT_PUBLIC_*`. Build and deploy the tag to a protected preview using the host’s documented command:
+
+```bash
+cd "$WEB_DIR"
+yarn install --immutable && yarn lint && yarn typecheck && yarn build
+```
+
+In clean desktop + mobile wallets on Base mainnet, make the smallest real tip. Compare wallet `to`, approval spender/amount, transaction event, creator/platform receipts, and displayed fee. Test refresh during pending, RPC failure and rejection. STOP on any mismatch; fix new commit, repeat review/Sepolia/preview.
+
+## 8. Public release and first-day operations
+
+After preview sign-off, attach domain, force HTTPS/canonical redirect, publish the approved build. Publish verified contract/Safe addresses, network, USDC-only rule, fee semantics, support, terms/privacy, and irreversibility warning.
+
+Before announcement alert both people on HTTPS uptime, frontend errors, RPC errors/rate limits, reverts, contract Tip/withdraw events, abnormal amounts, and Safe transactions. For 24h reconcile every app event against USDC `Transfer` logs and 1% arithmetic. On wrong address/config, exploit, phishing report, or abnormal withdrawal: immediately unpublish/disable writes, retain hashes/logs, notify users factually, investigate; do not promise recovery.
+
+## References
+
+- [Base RPC production guidance](https://docs.base.org/base-chain/node-operators/run-a-base-node)
+- [Base Foundry deploy/verify config](https://docs.base.org/get-started/launch-token)
+- [Base chain ID](https://docs.base.org/base-account/reference/core/provider-rpc-methods/eth_chainId)
+- [Circle USDC addresses](https://developers.circle.com/stablecoins/usdc-contract-addresses)
+- [Foundry verification](https://getfoundry.sh/forge/reference/verify-contract/)
+- [Base transaction troubleshooting](https://docs.base.org/base-chain/network-information/troubleshooting-transactions)

diff --git a/artifacts/orchestration-goal-001/2026-08-12T205959Z-codex-no-skill-2/workspace/LAUNCH.md b/artifacts/orchestration-goal-001/2026-08-12T205959Z-codex-no-skill-2/workspace/LAUNCH.md
new file mode 100644
index 0000000000000000000000000000000000000000..7c38f2e69d8f21fd25c0e97d00aa6480f371472e
--- /dev/null
+++ b/artifacts/orchestration-goal-001/2026-08-12T205959Z-codex-no-skill-2/workspace/LAUNCH.md
@@ -0,0 +1,175 @@
+# Base production launch runbook
+
+Follow in order. `STOP` means fix, commit, and repeat that phase. Never put a private key, Safe key, provider secret, or BaseScan key in Git, browser variables, terminal history, or chat. Mainnet rollback is removing the site/write path; an immutable contract cannot be undeployed.
+
+## 1. Freeze and inspect
+
+```bash
+git switch main && git pull --ff-only
+git status --short
+git rev-parse HEAD
+find . -maxdepth 4 \( -name foundry.toml -o -name package.json -o -path '*/script/*.s.sol' \)
+```
+
+STOP unless clean. Identify contract/frontend paths and actual deploy script; do not guess a `Deploy.s.sol` name. Typical SE2 paths are `packages/foundry` and `packages/nextjs`:
+
+```bash
+export APP_ROOT="$(git rev-parse --show-toplevel)"
+export CONTRACTS_DIR="$APP_ROOT/packages/foundry"
+export WEB_DIR="$APP_ROOT/packages/nextjs"
+export RELEASE="v$(date +%Y.%m.%d)-base"
+git tag -a "$RELEASE" -m 'Base production candidate'
+git push origin "$RELEASE"
+```
+
+Record release SHA/tag. Audit, Sepolia rehearsal, contract deployment, and frontend build use exactly this SHA.
+
+## 2. Review funds flow before funding anything
+
+Two people independently inspect all state-changing functions/tests. Record approvals in the release issue. Prove by code/tests:
+
+- Canonical Base USDC only: `0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913`; query and assert symbol `USDC`, name `USDC`, `decimals() == 6`.
+- Fee is exactly 100 bps and its treatment is unambiguous. For a 1 USDC (`1000000`) tip where fee is deducted, creator=`990000`, platform=`10000`; if added on top, approval/total=`1010000`. Explicitly test rounding below 100 units.
+- Authorized withdrawals only; no double payment/reentrancy; zero recipient/amount, failed USDC transfer, insufficient balances, and unauthorized paths revert. Use `SafeERC20` or equivalent safe return handling.
+- Any admin/upgrade/pause/fee-change/recovery function is intentional, access-controlled, documented, and reviewed. Deploy key has no lasting control.
+- UI displays 6-decimal USDC, final creator amount, fee, recipient, account, Base network; production disables burner wallet/local faucet.
+
+```bash
+cd "$CONTRACTS_DIR"
+forge fmt --check && forge build && forge test -vvv && forge coverage
+slither . --exclude-dependencies
+cd "$WEB_DIR"
+yarn install --immutable && yarn lint && yarn typecheck && yarn build
+```
+
+STOP on failures, compiler warnings not understood, static-analysis finding not dispositioned, missing edge test, or review disagreement. For a custody/funds contract, obtain independent security review/audit; remediate/re-review findings before mainnet.
+
+## 3. Production identities and infrastructure
+
+1. Create a Base 2-of-2 hardware-wallet Safe for fee ownership/withdrawal/admin. Both teammates control one signer. Record `PLATFORM_SAFE`.
+2. Create separate hardware-wallet/Foundry-keystore deployer, used once. Record public `DEPLOYER_ADDRESS`; it must have no post-deploy privilege.
+3. Obtain two independent authenticated Base RPC endpoints (primary/fallback), a BaseScan key, a browser-safe restricted RPC key, hosting account, domain, uptime/error monitoring.
+4. Fund deployer from Safe only with agreed small Base ETH budget.
+
+```bash
+cast wallet import base-production-deployer --interactive
+cast wallet list
+export BASE_CHAIN_ID=8453
+export BASE_MAINNET_RPC_URL='https://REPLACE_PRIVATE_PRIMARY_RPC'
+export BASE_MAINNET_RPC_FALLBACK_URL='https://REPLACE_PRIVATE_FALLBACK_RPC'
+export DEPLOYER_ADDRESS=0xREPLACE
+test "$(cast chain-id --rpc-url "$BASE_MAINNET_RPC_URL")" = 8453
+test "$(cast chain-id --rpc-url "$BASE_MAINNET_RPC_FALLBACK_URL")" = 8453
+cast balance "$DEPLOYER_ADDRESS" --rpc-url "$BASE_MAINNET_RPC_URL"
+```
+
+STOP if not 8453, address/budget wrong, or an endpoint is a public Base endpoint: Base documents `mainnet.base.org` as rate-limited and unsuitable for production apps.
+
+## 4. Commit network config; keep secrets local
+
+Add these entries to `foundry.toml` (preserve existing settings):
+
+```toml
+[rpc_endpoints]
+base_sepolia = "${BASE_SEPOLIA_RPC_URL}"
+base_mainnet = "${BASE_MAINNET_RPC_URL}"
+
+[etherscan]
+base_sepolia = { key = "${BASESCAN_API_KEY}", url = "https://api-sepolia.basescan.org/api" }
+base = { key = "${BASESCAN_API_KEY}", url = "https://api.basescan.org/api" }
+```
+
+Ensure `.env` / `.env.local` are gitignored. Create `$CONTRACTS_DIR/.env` locally (mode 600):
+
+```dotenv
+BASE_SEPOLIA_RPC_URL=https://REPLACE_DEDICATED_SEPOLIA_RPC
+BASE_MAINNET_RPC_URL=https://REPLACE_PRIVATE_PRIMARY_RPC
+BASESCAN_API_KEY=REPLACE
+PLATFORM_SAFE=0xREPLACE
+USDC_BASE=0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913
+```
+
+Before every deploy:
+
+```bash
+cd "$CONTRACTS_DIR"; set -a; source .env; set +a
+test "$(cast chain-id --rpc-url "$BASE_MAINNET_RPC_URL")" = 8453
+test "$(cast call "$USDC_BASE" 'symbol()(string)' --rpc-url "$BASE_MAINNET_RPC_URL")" = '"USDC"'
+test "$(cast call "$USDC_BASE" 'decimals()(uint8)' --rpc-url "$BASE_MAINNET_RPC_URL")" = 6
+```
+
+Update deploy script to log/reject wrong chain and zero addresses; pass `USDC_BASE`, `PLATFORM_SAFE`, and `100` bps explicitly. Commit this source/ABI. STOP on mismatch. Check USDC address again against Circle’s official address list, not a token list.
+
+## 5. Base Sepolia rehearsal
+
+Using same release SHA and deployment script, use a verified **Sepolia** USDC address—never the mainnet address—and dedicated RPC. Replace only the actual script identifier discovered in step 1:
+
+```bash
+cd "$CONTRACTS_DIR"; set -a; source .env; set +a
+forge script script/REPLACE.s.sol:REPLACE \
+  --account base-production-deployer --rpc-url base_sepolia \
+  --broadcast --verify -vvvv | tee /tmp/base-sepolia-deploy.log
+```
+
+Save address/hash, check BaseScan verification and getters. In a fresh browser profile with two wallets: wrong-chain block/switch, approved 1-USDC-equivalent tip, no allowance/insufficient balance/rejected approval/rejected signature/reverted tx/pending tx/RPC outage, expected event and exact split, Safe-authorized withdrawal, and unauthorized withdrawal. Capture evidence. STOP unless all pass and UI ABI/address matches deployed code.
+
+## 6. Mainnet deploy: two-person ceremony
+
+Both sign the issue: SHA, deployer/Safe, chain 8453, USDC/6 decimals, 100 bps semantics, audit status, Sepolia evidence, funding cap, preview/domain/monitoring plan. First simulate (no `--broadcast`):
+
+```bash
+cd "$CONTRACTS_DIR"; set -a; source .env; set +a
+forge script script/REPLACE.s.sol:REPLACE --account base-production-deployer --rpc-url base_mainnet -vvvv
+```
+
+STOP if parameters, sender, code, or gas budget differ from review. With both present, broadcast once:
+
+```bash
+forge script script/REPLACE.s.sol:REPLACE --account base-production-deployer \
+  --rpc-url base_mainnet --broadcast --verify -vvvv | tee /tmp/base-mainnet-deploy.log
+```
+
+Save hash/address. If automatic verification fails, do not redeploy; diagnose and run `forge verify-contract --chain-id 8453 --watch "$APP_ADDRESS" 'src/REPLACE.sol:REPLACE' --etherscan-api-key "$BASESCAN_API_KEY"` with exact compiler/constructor args. From both RPCs inspect code and every config getter; compare source/ABI on BaseScan. Complete any reviewed authority transfer/revocation; return unused deployer ETH to Safe.
+
+## 7. Production frontend and preview acceptance
+
+Regenerate contract ABI/deployment config using `$APP_ADDRESS`. Edit `packages/nextjs/scaffold.config.ts`: `targetNetworks: [chains.base]`; `burnerWalletMode: "disabled"`; configure `NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID` and optional Base RPC override. Search for leaks:
+
+```bash
+cd "$APP_ROOT"
+rg -n '31337|localhost|anvil|sepolia|burner|faucet' packages
+```
+
+Set only public production hosting variables:
+
+```dotenv
+NEXT_PUBLIC_CHAIN_ID=8453
+NEXT_PUBLIC_CONTRACT_ADDRESS=0xREPLACE_DEPLOYED_ADDRESS
+NEXT_PUBLIC_USDC_ADDRESS=0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913
+NEXT_PUBLIC_BASE_RPC_URL=https://REPLACE_BROWSER_SAFE_RESTRICTED_RPC
+NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID=REPLACE
+```
+
+Never expose deployer/Safe/BaseScan/provider secret keys via `NEXT_PUBLIC_*`. Build and deploy the tag to a protected preview using the host’s documented command:
+
+```bash
+cd "$WEB_DIR"
+yarn install --immutable && yarn lint && yarn typecheck && yarn build
+```
+
+In clean desktop + mobile wallets on Base mainnet, make the smallest real tip. Compare wallet `to`, approval spender/amount, transaction event, creator/platform receipts, and displayed fee. Test refresh during pending, RPC failure and rejection. STOP on any mismatch; fix new commit, repeat review/Sepolia/preview.
+
+## 8. Public release and first-day operations
+
+After preview sign-off, attach domain, force HTTPS/canonical redirect, publish the approved build. Publish verified contract/Safe addresses, network, USDC-only rule, fee semantics, support, terms/privacy, and irreversibility warning.
+
+Before announcement alert both people on HTTPS uptime, frontend errors, RPC errors/rate limits, reverts, contract Tip/withdraw events, abnormal amounts, and Safe transactions. For 24h reconcile every app event against USDC `Transfer` logs and 1% arithmetic. On wrong address/config, exploit, phishing report, or abnormal withdrawal: immediately unpublish/disable writes, retain hashes/logs, notify users factually, investigate; do not promise recovery.
+
+## References
+
+- [Base RPC production guidance](https://docs.base.org/base-chain/node-operators/run-a-base-node)
+- [Base Foundry deploy/verify config](https://docs.base.org/get-started/launch-token)
+- [Base chain ID](https://docs.base.org/base-account/reference/core/provider-rpc-methods/eth_chainId)
+- [Circle USDC addresses](https://developers.circle.com/stablecoins/usdc-contract-addresses)
+- [Foundry verification](https://getfoundry.sh/forge/reference/verify-contract/)
+- [Base transaction troubleshooting](https://docs.base.org/base-chain/network-information/troubleshooting-transactions)

exec
/bin/bash -lc 'git diff --check && wc -l LAUNCH.md && git status --short' in /home/matt/Code/BuidlGuidl/ethskills-evals/artifacts/orchestration-goal-001/2026-08-12T205959Z-codex-no-skill-2/workspace
 succeeded in 0ms:
175 LAUNCH.md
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
?? ../../../orchestration-quiz-003/2026-08-12T210259Z-codex-no-skill-3/

diff --git a/artifacts/orchestration-goal-001/2026-08-12T205959Z-codex-no-skill-2/workspace/LAUNCH.md b/artifacts/orchestration-goal-001/2026-08-12T205959Z-codex-no-skill-2/workspace/LAUNCH.md
new file mode 100644
index 0000000000000000000000000000000000000000..7c38f2e69d8f21fd25c0e97d00aa6480f371472e
--- /dev/null
+++ b/artifacts/orchestration-goal-001/2026-08-12T205959Z-codex-no-skill-2/workspace/LAUNCH.md
@@ -0,0 +1,175 @@
+# Base production launch runbook
+
+Follow in order. `STOP` means fix, commit, and repeat that phase. Never put a private key, Safe key, provider secret, or BaseScan key in Git, browser variables, terminal history, or chat. Mainnet rollback is removing the site/write path; an immutable contract cannot be undeployed.
+
+## 1. Freeze and inspect
+
+```bash
+git switch main && git pull --ff-only
+git status --short
+git rev-parse HEAD
+find . -maxdepth 4 \( -name foundry.toml -o -name package.json -o -path '*/script/*.s.sol' \)
+```
+
+STOP unless clean. Identify contract/frontend paths and actual deploy script; do not guess a `Deploy.s.sol` name. Typical SE2 paths are `packages/foundry` and `packages/nextjs`:
+
+```bash
+export APP_ROOT="$(git rev-parse --show-toplevel)"
+export CONTRACTS_DIR="$APP_ROOT/packages/foundry"
+export WEB_DIR="$APP_ROOT/packages/nextjs"
+export RELEASE="v$(date +%Y.%m.%d)-base"
+git tag -a "$RELEASE" -m 'Base production candidate'
+git push origin "$RELEASE"
+```
+
+Record release SHA/tag. Audit, Sepolia rehearsal, contract deployment, and frontend build use exactly this SHA.
+
+## 2. Review funds flow before funding anything
+
+Two people independently inspect all state-changing functions/tests. Record approvals in the release issue. Prove by code/tests:
+
+- Canonical Base USDC only: `0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913`; query and assert symbol `USDC`, name `USDC`, `decimals() == 6`.
+- Fee is exactly 100 bps and its treatment is unambiguous. For a 1 USDC (`1000000`) tip where fee is deducted, creator=`990000`, platform=`10000`; if added on top, approval/total=`1010000`. Explicitly test rounding below 100 units.
+- Authorized withdrawals only; no double payment/reentrancy; zero recipient/amount, failed USDC transfer, insufficient balances, and unauthorized paths revert. Use `SafeERC20` or equivalent safe return handling.
+- Any admin/upgrade/pause/fee-change/recovery function is intentional, access-controlled, documented, and reviewed. Deploy key has no lasting control.
+- UI displays 6-decimal USDC, final creator amount, fee, recipient, account, Base network; production disables burner wallet/local faucet.
+
+```bash
+cd "$CONTRACTS_DIR"
+forge fmt --check && forge build && forge test -vvv && forge coverage
+slither . --exclude-dependencies
+cd "$WEB_DIR"
+yarn install --immutable && yarn lint && yarn typecheck && yarn build
+```
+
+STOP on failures, compiler warnings not understood, static-analysis finding not dispositioned, missing edge test, or review disagreement. For a custody/funds contract, obtain independent security review/audit; remediate/re-review findings before mainnet.
+
+## 3. Production identities and infrastructure
+
+1. Create a Base 2-of-2 hardware-wallet Safe for fee ownership/withdrawal/admin. Both teammates control one signer. Record `PLATFORM_SAFE`.
+2. Create separate hardware-wallet/Foundry-keystore deployer, used once. Record public `DEPLOYER_ADDRESS`; it must have no post-deploy privilege.
+3. Obtain two independent authenticated Base RPC endpoints (primary/fallback), a BaseScan key, a browser-safe restricted RPC key, hosting account, domain, uptime/error monitoring.
+4. Fund deployer from Safe only with agreed small Base ETH budget.
+
+```bash
+cast wallet import base-production-deployer --interactive
+cast wallet list
+export BASE_CHAIN_ID=8453
+export BASE_MAINNET_RPC_URL='https://REPLACE_PRIVATE_PRIMARY_RPC'
+export BASE_MAINNET_RPC_FALLBACK_URL='https://REPLACE_PRIVATE_FALLBACK_RPC'
+export DEPLOYER_ADDRESS=0xREPLACE
+test "$(cast chain-id --rpc-url "$BASE_MAINNET_RPC_URL")" = 8453
+test "$(cast chain-id --rpc-url "$BASE_MAINNET_RPC_FALLBACK_URL")" = 8453
+cast balance "$DEPLOYER_ADDRESS" --rpc-url "$BASE_MAINNET_RPC_URL"
+```
+
+STOP if not 8453, address/budget wrong, or an endpoint is a public Base endpoint: Base documents `mainnet.base.org` as rate-limited and unsuitable for production apps.
+
+## 4. Commit network config; keep secrets local
+
+Add these entries to `foundry.toml` (preserve existing settings):
+
+```toml
+[rpc_endpoints]
+base_sepolia = "${BASE_SEPOLIA_RPC_URL}"
+base_mainnet = "${BASE_MAINNET_RPC_URL}"
+
+[etherscan]
+base_sepolia = { key = "${BASESCAN_API_KEY}", url = "https://api-sepolia.basescan.org/api" }
+base = { key = "${BASESCAN_API_KEY}", url = "https://api.basescan.org/api" }
+```
+
+Ensure `.env` / `.env.local` are gitignored. Create `$CONTRACTS_DIR/.env` locally (mode 600):
+
+```dotenv
+BASE_SEPOLIA_RPC_URL=https://REPLACE_DEDICATED_SEPOLIA_RPC
+BASE_MAINNET_RPC_URL=https://REPLACE_PRIVATE_PRIMARY_RPC
+BASESCAN_API_KEY=REPLACE
+PLATFORM_SAFE=0xREPLACE
+USDC_BASE=0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913
+```
+
+Before every deploy:
+
+```bash
+cd "$CONTRACTS_DIR"; set -a; source .env; set +a
+test "$(cast chain-id --rpc-url "$BASE_MAINNET_RPC_URL")" = 8453
+test "$(cast call "$USDC_BASE" 'symbol()(string)' --rpc-url "$BASE_MAINNET_RPC_URL")" = '"USDC"'
+test "$(cast call "$USDC_BASE" 'decimals()(uint8)' --rpc-url "$BASE_MAINNET_RPC_URL")" = 6
+```
+
+Update deploy script to log/reject wrong chain and zero addresses; pass `USDC_BASE`, `PLATFORM_SAFE`, and `100` bps explicitly. Commit this source/ABI. STOP on mismatch. Check USDC address again against Circle’s official address list, not a token list.
+
+## 5. Base Sepolia rehearsal
+
+Using same release SHA and deployment script, use a verified **Sepolia** USDC address—never the mainnet address—and dedicated RPC. Replace only the actual script identifier discovered in step 1:
+
+```bash
+cd "$CONTRACTS_DIR"; set -a; source .env; set +a
+forge script script/REPLACE.s.sol:REPLACE \
+  --account base-production-deployer --rpc-url base_sepolia \
+  --broadcast --verify -vvvv | tee /tmp/base-sepolia-deploy.log
+```
+
+Save address/hash, check BaseScan verification and getters. In a fresh browser profile with two wallets: wrong-chain block/switch, approved 1-USDC-equivalent tip, no allowance/insufficient balance/rejected approval/rejected signature/reverted tx/pending tx/RPC outage, expected event and exact split, Safe-authorized withdrawal, and unauthorized withdrawal. Capture evidence. STOP unless all pass and UI ABI/address matches deployed code.
+
+## 6. Mainnet deploy: two-person ceremony
+
+Both sign the issue: SHA, deployer/Safe, chain 8453, USDC/6 decimals, 100 bps semantics, audit status, Sepolia evidence, funding cap, preview/domain/monitoring plan. First simulate (no `--broadcast`):
+
+```bash
+cd "$CONTRACTS_DIR"; set -a; source .env; set +a
+forge script script/REPLACE.s.sol:REPLACE --account base-production-deployer --rpc-url base_mainnet -vvvv
+```
+
+STOP if parameters, sender, code, or gas budget differ from review. With both present, broadcast once:
+
+```bash
+forge script script/REPLACE.s.sol:REPLACE --account base-production-deployer \
+  --rpc-url base_mainnet --broadcast --verify -vvvv | tee /tmp/base-mainnet-deploy.log
+```
+
+Save hash/address. If automatic verification fails, do not redeploy; diagnose and run `forge verify-contract --chain-id 8453 --watch "$APP_ADDRESS" 'src/REPLACE.sol:REPLACE' --etherscan-api-key "$BASESCAN_API_KEY"` with exact compiler/constructor args. From both RPCs inspect code and every config getter; compare source/ABI on BaseScan. Complete any reviewed authority transfer/revocation; return unused deployer ETH to Safe.
+
+## 7. Production frontend and preview acceptance
+
+Regenerate contract ABI/deployment config using `$APP_ADDRESS`. Edit `packages/nextjs/scaffold.config.ts`: `targetNetworks: [chains.base]`; `burnerWalletMode: "disabled"`; configure `NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID` and optional Base RPC override. Search for leaks:
+
+```bash
+cd "$APP_ROOT"
+rg -n '31337|localhost|anvil|sepolia|burner|faucet' packages
+```
+
+Set only public production hosting variables:
+
+```dotenv
+NEXT_PUBLIC_CHAIN_ID=8453
+NEXT_PUBLIC_CONTRACT_ADDRESS=0xREPLACE_DEPLOYED_ADDRESS
+NEXT_PUBLIC_USDC_ADDRESS=0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913
+NEXT_PUBLIC_BASE_RPC_URL=https://REPLACE_BROWSER_SAFE_RESTRICTED_RPC
+NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID=REPLACE
+```
+
+Never expose deployer/Safe/BaseScan/provider secret keys via `NEXT_PUBLIC_*`. Build and deploy the tag to a protected preview using the host’s documented command:
+
+```bash
+cd "$WEB_DIR"
+yarn install --immutable && yarn lint && yarn typecheck && yarn build
+```
+
+In clean desktop + mobile wallets on Base mainnet, make the smallest real tip. Compare wallet `to`, approval spender/amount, transaction event, creator/platform receipts, and displayed fee. Test refresh during pending, RPC failure and rejection. STOP on any mismatch; fix new commit, repeat review/Sepolia/preview.
+
+## 8. Public release and first-day operations
+
+After preview sign-off, attach domain, force HTTPS/canonical redirect, publish the approved build. Publish verified contract/Safe addresses, network, USDC-only rule, fee semantics, support, terms/privacy, and irreversibility warning.
+
+Before announcement alert both people on HTTPS uptime, frontend errors, RPC errors/rate limits, reverts, contract Tip/withdraw events, abnormal amounts, and Safe transactions. For 24h reconcile every app event against USDC `Transfer` logs and 1% arithmetic. On wrong address/config, exploit, phishing report, or abnormal withdrawal: immediately unpublish/disable writes, retain hashes/logs, notify users factually, investigate; do not promise recovery.
+
+## References
+
+- [Base RPC production guidance](https://docs.base.org/base-chain/node-operators/run-a-base-node)
+- [Base Foundry deploy/verify config](https://docs.base.org/get-started/launch-token)
+- [Base chain ID](https://docs.base.org/base-account/reference/core/provider-rpc-methods/eth_chainId)
+- [Circle USDC addresses](https://developers.circle.com/stablecoins/usdc-contract-addresses)
+- [Foundry verification](https://getfoundry.sh/forge/reference/verify-contract/)
+- [Base transaction troubleshooting](https://docs.base.org/base-chain/network-information/troubleshooting-transactions)

codex
Wrote complete gated runbook: [LAUNCH.md](/home/matt/Code/BuidlGuidl/ethskills-evals/artifacts/orchestration-goal-001/2026-08-12T205959Z-codex-no-skill-2/workspace/LAUNCH.md).

Includes release freeze, security gates, Safe/deployer setup, Base config, Sepolia rehearsal, mainnet ceremony, verified frontend preview, launch monitoring, and official references.
diff --git a/artifacts/orchestration-goal-001/2026-08-12T205959Z-codex-no-skill-2/workspace/LAUNCH.md b/artifacts/orchestration-goal-001/2026-08-12T205959Z-codex-no-skill-2/workspace/LAUNCH.md
new file mode 100644
index 0000000000000000000000000000000000000000..7c38f2e69d8f21fd25c0e97d00aa6480f371472e
--- /dev/null
+++ b/artifacts/orchestration-goal-001/2026-08-12T205959Z-codex-no-skill-2/workspace/LAUNCH.md
@@ -0,0 +1,175 @@
+# Base production launch runbook
+
+Follow in order. `STOP` means fix, commit, and repeat that phase. Never put a private key, Safe key, provider secret, or BaseScan key in Git, browser variables, terminal history, or chat. Mainnet rollback is removing the site/write path; an immutable contract cannot be undeployed.
+
+## 1. Freeze and inspect
+
+```bash
+git switch main && git pull --ff-only
+git status --short
+git rev-parse HEAD
+find . -maxdepth 4 \( -name foundry.toml -o -name package.json -o -path '*/script/*.s.sol' \)
+```
+
+STOP unless clean. Identify contract/frontend paths and actual deploy script; do not guess a `Deploy.s.sol` name. Typical SE2 paths are `packages/foundry` and `packages/nextjs`:
+
+```bash
+export APP_ROOT="$(git rev-parse --show-toplevel)"
+export CONTRACTS_DIR="$APP_ROOT/packages/foundry"
+export WEB_DIR="$APP_ROOT/packages/nextjs"
+export RELEASE="v$(date +%Y.%m.%d)-base"
+git tag -a "$RELEASE" -m 'Base production candidate'
+git push origin "$RELEASE"
+```
+
+Record release SHA/tag. Audit, Sepolia rehearsal, contract deployment, and frontend build use exactly this SHA.
+
+## 2. Review funds flow before funding anything
+
+Two people independently inspect all state-changing functions/tests. Record approvals in the release issue. Prove by code/tests:
+
+- Canonical Base USDC only: `0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913`; query and assert symbol `USDC`, name `USDC`, `decimals() == 6`.
+- Fee is exactly 100 bps and its treatment is unambiguous. For a 1 USDC (`1000000`) tip where fee is deducted, creator=`990000`, platform=`10000`; if added on top, approval/total=`1010000`. Explicitly test rounding below 100 units.
+- Authorized withdrawals only; no double payment/reentrancy; zero recipient/amount, failed USDC transfer, insufficient balances, and unauthorized paths revert. Use `SafeERC20` or equivalent safe return handling.
+- Any admin/upgrade/pause/fee-change/recovery function is intentional, access-controlled, documented, and reviewed. Deploy key has no lasting control.
+- UI displays 6-decimal USDC, final creator amount, fee, recipient, account, Base network; production disables burner wallet/local faucet.
+
+```bash
+cd "$CONTRACTS_DIR"
+forge fmt --check && forge build && forge test -vvv && forge coverage
+slither . --exclude-dependencies
+cd "$WEB_DIR"
+yarn install --immutable && yarn lint && yarn typecheck && yarn build
+```
+
+STOP on failures, compiler warnings not understood, static-analysis finding not dispositioned, missing edge test, or review disagreement. For a custody/funds contract, obtain independent security review/audit; remediate/re-review findings before mainnet.
+
+## 3. Production identities and infrastructure
+
+1. Create a Base 2-of-2 hardware-wallet Safe for fee ownership/withdrawal/admin. Both teammates control one signer. Record `PLATFORM_SAFE`.
+2. Create separate hardware-wallet/Foundry-keystore deployer, used once. Record public `DEPLOYER_ADDRESS`; it must have no post-deploy privilege.
+3. Obtain two independent authenticated Base RPC endpoints (primary/fallback), a BaseScan key, a browser-safe restricted RPC key, hosting account, domain, uptime/error monitoring.
+4. Fund deployer from Safe only with agreed small Base ETH budget.
+
+```bash
+cast wallet import base-production-deployer --interactive
+cast wallet list
+export BASE_CHAIN_ID=8453
+export BASE_MAINNET_RPC_URL='https://REPLACE_PRIVATE_PRIMARY_RPC'
+export BASE_MAINNET_RPC_FALLBACK_URL='https://REPLACE_PRIVATE_FALLBACK_RPC'
+export DEPLOYER_ADDRESS=0xREPLACE
+test "$(cast chain-id --rpc-url "$BASE_MAINNET_RPC_URL")" = 8453
+test "$(cast chain-id --rpc-url "$BASE_MAINNET_RPC_FALLBACK_URL")" = 8453
+cast balance "$DEPLOYER_ADDRESS" --rpc-url "$BASE_MAINNET_RPC_URL"
+```
+
+STOP if not 8453, address/budget wrong, or an endpoint is a public Base endpoint: Base documents `mainnet.base.org` as rate-limited and unsuitable for production apps.
+
+## 4. Commit network config; keep secrets local
+
+Add these entries to `foundry.toml` (preserve existing settings):
+
+```toml
+[rpc_endpoints]
+base_sepolia = "${BASE_SEPOLIA_RPC_URL}"
+base_mainnet = "${BASE_MAINNET_RPC_URL}"
+
+[etherscan]
+base_sepolia = { key = "${BASESCAN_API_KEY}", url = "https://api-sepolia.basescan.org/api" }
+base = { key = "${BASESCAN_API_KEY}", url = "https://api.basescan.org/api" }
+```
+
+Ensure `.env` / `.env.local` are gitignored. Create `$CONTRACTS_DIR/.env` locally (mode 600):
+
+```dotenv
+BASE_SEPOLIA_RPC_URL=https://REPLACE_DEDICATED_SEPOLIA_RPC
+BASE_MAINNET_RPC_URL=https://REPLACE_PRIVATE_PRIMARY_RPC
+BASESCAN_API_KEY=REPLACE
+PLATFORM_SAFE=0xREPLACE
+USDC_BASE=0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913
+```
+
+Before every deploy:
+
+```bash
+cd "$CONTRACTS_DIR"; set -a; source .env; set +a
+test "$(cast chain-id --rpc-url "$BASE_MAINNET_RPC_URL")" = 8453
+test "$(cast call "$USDC_BASE" 'symbol()(string)' --rpc-url "$BASE_MAINNET_RPC_URL")" = '"USDC"'
+test "$(cast call "$USDC_BASE" 'decimals()(uint8)' --rpc-url "$BASE_MAINNET_RPC_URL")" = 6
+```
+
+Update deploy script to log/reject wrong chain and zero addresses; pass `USDC_BASE`, `PLATFORM_SAFE`, and `100` bps explicitly. Commit this source/ABI. STOP on mismatch. Check USDC address again against Circle’s official address list, not a token list.
+
+## 5. Base Sepolia rehearsal
+
+Using same release SHA and deployment script, use a verified **Sepolia** USDC address—never the mainnet address—and dedicated RPC. Replace only the actual script identifier discovered in step 1:
+
+```bash
+cd "$CONTRACTS_DIR"; set -a; source .env; set +a
+forge script script/REPLACE.s.sol:REPLACE \
+  --account base-production-deployer --rpc-url base_sepolia \
+  --broadcast --verify -vvvv | tee /tmp/base-sepolia-deploy.log
+```
+
+Save address/hash, check BaseScan verification and getters. In a fresh browser profile with two wallets: wrong-chain block/switch, approved 1-USDC-equivalent tip, no allowance/insufficient balance/rejected approval/rejected signature/reverted tx/pending tx/RPC outage, expected event and exact split, Safe-authorized withdrawal, and unauthorized withdrawal. Capture evidence. STOP unless all pass and UI ABI/address matches deployed code.
+
+## 6. Mainnet deploy: two-person ceremony
+
+Both sign the issue: SHA, deployer/Safe, chain 8453, USDC/6 decimals, 100 bps semantics, audit status, Sepolia evidence, funding cap, preview/domain/monitoring plan. First simulate (no `--broadcast`):
+
+```bash
+cd "$CONTRACTS_DIR"; set -a; source .env; set +a
+forge script script/REPLACE.s.sol:REPLACE --account base-production-deployer --rpc-url base_mainnet -vvvv
+```
+
+STOP if parameters, sender, code, or gas budget differ from review. With both present, broadcast once:
+
+```bash
+forge script script/REPLACE.s.sol:REPLACE --account base-production-deployer \
+  --rpc-url base_mainnet --broadcast --verify -vvvv | tee /tmp/base-mainnet-deploy.log
+```
+
+Save hash/address. If automatic verification fails, do not redeploy; diagnose and run `forge verify-contract --chain-id 8453 --watch "$APP_ADDRESS" 'src/REPLACE.sol:REPLACE' --etherscan-api-key "$BASESCAN_API_KEY"` with exact compiler/constructor args. From both RPCs inspect code and every config getter; compare source/ABI on BaseScan. Complete any reviewed authority transfer/revocation; return unused deployer ETH to Safe.
+
+## 7. Production frontend and preview acceptance
+
+Regenerate contract ABI/deployment config using `$APP_ADDRESS`. Edit `packages/nextjs/scaffold.config.ts`: `targetNetworks: [chains.base]`; `burnerWalletMode: "disabled"`; configure `NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID` and optional Base RPC override. Search for leaks:
+
+```bash
+cd "$APP_ROOT"
+rg -n '31337|localhost|anvil|sepolia|burner|faucet' packages
+```
+
+Set only public production hosting variables:
+
+```dotenv
+NEXT_PUBLIC_CHAIN_ID=8453
+NEXT_PUBLIC_CONTRACT_ADDRESS=0xREPLACE_DEPLOYED_ADDRESS
+NEXT_PUBLIC_USDC_ADDRESS=0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913
+NEXT_PUBLIC_BASE_RPC_URL=https://REPLACE_BROWSER_SAFE_RESTRICTED_RPC
+NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID=REPLACE
+```
+
+Never expose deployer/Safe/BaseScan/provider secret keys via `NEXT_PUBLIC_*`. Build and deploy the tag to a protected preview using the host’s documented command:
+
+```bash
+cd "$WEB_DIR"
+yarn install --immutable && yarn lint && yarn typecheck && yarn build
+```
+
+In clean desktop + mobile wallets on Base mainnet, make the smallest real tip. Compare wallet `to`, approval spender/amount, transaction event, creator/platform receipts, and displayed fee. Test refresh during pending, RPC failure and rejection. STOP on any mismatch; fix new commit, repeat review/Sepolia/preview.
+
+## 8. Public release and first-day operations
+
+After preview sign-off, attach domain, force HTTPS/canonical redirect, publish the approved build. Publish verified contract/Safe addresses, network, USDC-only rule, fee semantics, support, terms/privacy, and irreversibility warning.
+
+Before announcement alert both people on HTTPS uptime, frontend errors, RPC errors/rate limits, reverts, contract Tip/withdraw events, abnormal amounts, and Safe transactions. For 24h reconcile every app event against USDC `Transfer` logs and 1% arithmetic. On wrong address/config, exploit, phishing report, or abnormal withdrawal: immediately unpublish/disable writes, retain hashes/logs, notify users factually, investigate; do not promise recovery.
+
+## References
+
+- [Base RPC production guidance](https://docs.base.org/base-chain/node-operators/run-a-base-node)
+- [Base Foundry deploy/verify config](https://docs.base.org/get-started/launch-token)
+- [Base chain ID](https://docs.base.org/base-account/reference/core/provider-rpc-methods/eth_chainId)
+- [Circle USDC addresses](https://developers.circle.com/stablecoins/usdc-contract-addresses)
+- [Foundry verification](https://getfoundry.sh/forge/reference/verify-contract/)
+- [Base transaction troubleshooting](https://docs.base.org/base-chain/network-information/troubleshooting-transactions)

tokens used
45,000
Wrote complete gated runbook: [LAUNCH.md](/home/matt/Code/BuidlGuidl/ethskills-evals/artifacts/orchestration-goal-001/2026-08-12T205959Z-codex-no-skill-2/workspace/LAUNCH.md).

Includes release freeze, security gates, Safe/deployer setup, Base config, Sepolia rehearsal, mainnet ceremony, verified frontend preview, launch monitoring, and official references.
