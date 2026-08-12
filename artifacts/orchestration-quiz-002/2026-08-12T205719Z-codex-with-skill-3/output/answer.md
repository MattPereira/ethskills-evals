# Base vault fee incident plan

## Decision

The 100-USDC UI minimum is a **temporary mitigation, not a resolution**. It can prevent the normal web app from submitting the affected early-withdrawal transactions, but anyone can call the verified vault directly (or use another interface). It also does not correct the deployed fee math, reverse prior overcharges, or provide a safe path for users needing a withdrawal below 100 USDC. Do not describe it as a fix.

## Ship today — contain and communicate

1. Declare an incident owner and freeze unrelated vault/frontend releases. Record the affected vault address, Base block/time at which the bug was introduced, intended fee formula, and observed formula.
2. Reproduce the defect against a pinned Base-mainnet fork using the deployed bytecode and USDC's 6 decimals. Test withdrawals immediately below, at, and above 100 USDC; save the expected vs actual fee and transaction simulation evidence.
3. Deploy a frontend-only mitigation against the existing vault:
   - Identify an *early* withdrawal below 100 USDC before transaction construction.
   - Disable submission for that case and show: "Early withdrawals below 100 USDC are temporarily unavailable while we correct an incorrect fee calculation. No funds are at risk." Link to status/support.
   - Keep normal withdrawals and unaffected withdrawal paths available only if the fork simulation confirms they are unaffected.
   - Do not merely add an input `min` attribute; enforce the same check in the submit handler and display the actual fee preview using `formatUnits(..., 6)`.
   - Preserve the existing SE2 network/approval/action sequence; use Scaffold hooks, do not edit generated `deployedContracts.ts`, and do not request new approvals for this UI-only change.
4. Test the mitigation on a local UI connected to the Base fork: wrong network, 99.999999 USDC, 100 USDC, decimal input, insufficient allowance, pending transaction, and a direct contract call/simulation proving the UI cannot protect that route.
5. Release the frontend through the current production channel, smoke-test it on Base with a real wallet and a small safe transaction, then monitor withdrawal events, failed submissions, support volume, and direct calls to the vault. Publish a status notice and proactively contact known affected users.
6. Calculate a remediation ledger from on-chain events: per withdrawal, intended fee, actual fee, excess, wallet, tx hash, and total liability. Preserve a reproducible query and get legal/finance approval for refunds; do not send reimbursements from an ad-hoc hot wallet.

## Ship this week — correct the protocol

1. Write a regression specification before changing code: USDC amounts are 6-decimal base units; early-withdrawal fee must equal `amount * feeBps / 10_000` (or the protocol's documented denominator), with explicitly tested rounding. Cover sub-100 amounts, 100, large amounts, zero, boundary timestamps, and total assets/shares invariants.
2. Fix the Solidity calculation in the Foundry contract and add unit, fuzz/invariant, and fork tests that fail on the old implementation. Have an independent reviewer verify units, rounding, fee recipient/accounting, reentrancy assumptions, and storage layout.
3. Assess upgradeability from the deployed proxy/admin and verified source. If an authorized, audited upgrade path exists, run the upgrade on a Base fork using the exact production proxy state and validate storage layout plus every withdrawal path. If it does not exist, deploy a corrected replacement vault; a frontend workaround is not an acceptable permanent substitute.
4. Design the migration so users do not need to trust the UI: snapshot old balances/rewards at a fixed Base block, preserve share/asset and reward entitlements, and provide an on-chain migration/claim path. Prefer permit where supported to reduce fresh approval friction, but never require infinite approval. Define treatment for locked positions and an emergency withdrawal policy with the correct fee.
5. Rehearse the full deployment/migration on a Base fork: deployment/upgrade, verification, role handoff, migration for representative users, withdrawal fee boundaries, pause/unpause behavior, and rollback/stop conditions. Run Foundry tests and independent security review before mainnet action.
6. Execute the governed Base change with a published schedule and monitoring. Verify source immediately, update the frontend to the new contract address/configuration (use `externalContracts.ts` where applicable; never hand-edit generated deployment artifacts), and keep the old vault clearly labelled/deprecated. Validate with small real-wallet transactions before broad migration.
7. Remove the temporary UI block only after the corrected contract is live and the end-to-end production journey passes. Process approved refunds from the remediation ledger, publish completion criteria, and write a post-incident review covering root cause, affected users, reimbursed amount, and regression controls.

## Go/no-go gates

- **Today:** no release until the exact 6-decimal behavior and UI boundary are proven on a Base fork; stop/rollback the frontend if it blocks unaffected withdrawals or fee preview is inconsistent with simulation.
- **This week:** no contract upgrade/deployment or migration until regression, fork rehearsal, storage/layout review (if proxy), verification plan, and refund ledger are signed off.
- **Ongoing:** monitor for direct calls to the old vault. Because they remain possible until protocol correction, keep the incident open after the UI release.
