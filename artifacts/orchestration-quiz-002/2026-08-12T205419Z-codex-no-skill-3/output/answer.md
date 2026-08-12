# Early-withdrawal fee incident plan

## Decision

A 100 USDC frontend minimum does **not** resolve the incident. It only reduces exposure for users on our primary UI. The deployed contract remains incorrect and can still be called directly, through old/cached frontends, integrations, or any future UI regression. It also blocks legitimate smaller withdrawals instead of charging the intended fee. Ship it as an emergency guardrail today; replace the faulty contract logic this week.

## Ship today — contain and communicate

1. Declare an incident owner, freeze nonessential vault UI/contract releases, and preserve the exact deployed implementation, verified source, affected function, and deployment block/time.
2. Quantify impact from on-chain events/calls: affected withdrawals since deployment, correct vs. charged fee, total overcharge, affected wallets, and whether any other amount ranges or paths are affected. Independently reproduce against a Base-mainnet fork.
3. Add a withdrawal-form guard: reject amounts below 100 USDC **only while the early-withdrawal fee applies**; show a clear temporary-maintenance message before signing. Use USDC’s on-chain decimals/units, not floating-point UI math.
4. Add the same client-side guard at every first-party withdrawal entry point, including mobile/responsive views. Disable submit and validate again immediately before transaction creation.
5. Add an in-app warning/banner that early withdrawals below 100 USDC are temporarily unavailable because of an overcharge bug; publish a status update with support contact. Do not claim the contract is fixed.
6. Release the UI guard with rapid smoke tests on Base and transaction simulation for just-below, exactly-at, and above 100 USDC. Monitor attempted blocked withdrawals and actual withdrawal fees.
7. Prepare a reimbursement ledger from the quantified data. Do not manually send funds until finance/legal/product approve the method and user-verification process.

## Ship this week — permanent remediation

1. Specify the intended fee formula and units precisely: token amount in USDC base units (6 decimals), fee rate scale, rounding direction, max fee, and all exemptions. Record expected outputs for boundary cases, including 1 USDC, 99.999999 USDC, 100 USDC, and large withdrawals.
2. Patch the Solidity contract to use consistent units; avoid converting token amounts to human-readable decimals in fee arithmetic. Add an explicit constant/named denominator for the fee-rate scale.
3. Write Foundry tests before deployment: unit tests for the wrong-decimals regression and boundaries, fuzz/invariant tests that fee never exceeds the configured rate (subject to defined rounding), and integration tests for withdrawal/accounting. Fork-test the upgrade/migration flow on Base mainnet state.
4. Obtain an independent focused review of fee arithmetic, access control, upgrade/migration behavior, and accounting. Re-verify no related paths (partial withdrawal, emergency withdrawal, rewards, previews) use the same scale incorrectly.
5. Choose the remediation based on the deployed architecture:
   - If safely upgradeable: deploy the reviewed implementation, execute the governed upgrade, verify source, and confirm storage-layout compatibility on a fork first.
   - If immutable: deploy a replacement vault and publish a migration path. Preserve user balances/positions correctly; do not assume approvals transfer. Make migration opt-in, test it on a fork, and give users clear deadlines/support.
6. Deploy to Base mainnet under the existing multisig/timelock process, verify contracts, and run post-deploy checks: fee outputs, balances, events, pausing/roles, and UI integration.
7. Update the frontend to the corrected contract/path, remove the temporary 100 USDC block only after production verification, and retain a warning/link for affected users until reimbursement closes.
8. Execute approved reimbursements for the measured overcharge, publish methodology and completion status, and add monitoring/alerts for fee-to-withdrawal ratios and abnormal fee amounts.
9. Close with a short postmortem: root cause, affected scope, reimbursement total, controls added, and follow-up owners/dates.

## Concrete order

1. Triage + fork reproduction + impact query.
2. Deploy UI guard and user notice.
3. Build/validate reimbursement ledger.
4. Specify formula; patch and test contract.
5. Review and fork-test upgrade or migration.
6. Deploy/verify permanent fix.
7. Switch UI; remove temporary block after confirmation.
8. Reimburse, monitor, and publish postmortem.
