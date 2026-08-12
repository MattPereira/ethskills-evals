# Early-withdrawal fee incident plan

## Ship today: contain and communicate

1. **Declare an incident and freeze nonessential withdrawal UI changes.** Record affected contract address, deployment block, fee formula, intended fee, and the first known bad withdrawal. Assign an incident owner and a second reviewer.
2. **Confirm scope from on-chain data.** Reproduce the calculation against the verified Base-mainnet bytecode; identify every withdrawal amount and condition that overcharges. Quantify affected users/USDC and confirm whether the error applies only to early withdrawals below 100 USDC.
3. **Ship a frontend guard immediately, with serverless/API enforcement if the product has one.** Disable/reject early withdrawals below 100 USDC and show a clear message: “Early withdrawals below 100 USDC are temporarily unavailable while we correct a fee-calculation issue.”
4. **Do not represent the guard as a fix.** It only blocks one currently known amount range in the official UI. The vulnerable deployed contract remains callable directly, through old/cached frontends, alternative interfaces, bots, or a crafted transaction. It also does not correct fees for already affected withdrawals, and it could be bypassed if the true boundary/conditions are broader than assumed.
5. **Publish a concise status notice and support path.** State that no principal is at risk, early withdrawals under 100 USDC are temporarily disabled in the app, and affected users will be made whole. Avoid claiming the contract bug is resolved.
6. **Preserve evidence and start reimbursement accounting.** Export affected transaction hashes, wallet addresses, intended vs. charged fee, excess amount, timestamps, and calculation inputs. Have finance/legal/security approve the reimbursement method before sending funds.
7. **Monitor continuously.** Alert on direct vault withdrawals in the affected range and on frontend errors/rejections. Monitor the vault balance and Base explorer activity until the contract-level remediation is complete.

## Ship this week: permanently remediate

1. **Choose the contract remediation path today.** First verify whether the vault is upgradeable and whether a timelock/multisig controls upgrades.
   - If upgradeable: prepare a narrowly scoped implementation upgrade that fixes decimal normalization, with storage-layout review and a timelocked/multisig execution plan.
   - If immutable: deploy a corrected replacement vault and plan an opt-in migration. The UI minimum cannot remove the need for this if the goal is to resolve the contract defect.
2. **Write regression tests before deployment.** Cover USDC’s 6 decimals, fee token/value units, amounts just below/at/above 100 USDC, early and non-early withdrawals, rounding direction, zero/small amounts, and expected vault/user balances. Include a test proving the old behavior overcharges and the new implementation does not.
3. **Independently review the patch.** Require a second engineer/security reviewer to derive the fee formula from first principles and compare it with tests and deployed configuration. Run Foundry tests, fork tests against Base mainnet state, static analysis, and storage-layout checks for an upgrade.
4. **Deploy and verify the corrected contract/implementation on Base mainnet.** Use the production multisig/timelock procedure, verify source code, publish contract addresses and the exact effective block/transaction.
5. **Update the frontend for the permanent endpoint.** Point users to the corrected vault (or upgraded implementation), remove the temporary 100-USDC block only after on-chain verification, and show migration/approval steps only if a replacement vault is required. Validate using a small real transaction and a post-deploy smoke-test checklist.
6. **Make affected users whole.** Reimburse only the measured excess fee, using a documented snapshot/cutoff and a public transaction list or claim mechanism that protects user privacy as appropriate. Reconcile totals against on-chain events and provide support escalation for disputed calculations.
7. **Close the incident with prevention work.** Publish a postmortem, add invariant/property tests for token-decimal conversions and fee caps, require fork-based release checks for fee changes, and add monitoring for fee-rate deviations.

## Decision

Ship the UI minimum today because it reduces immediate harm for normal app users. It does **not** resolve the incident: the faulty contract remains live and directly callable, existing overcharges remain uncorrected, and a client-side threshold is neither an enforceable contract invariant nor a reliable long-term control. Permanent resolution requires correcting the on-chain fee logic through an upgrade or a replacement/migration, plus reimbursing excess fees.
