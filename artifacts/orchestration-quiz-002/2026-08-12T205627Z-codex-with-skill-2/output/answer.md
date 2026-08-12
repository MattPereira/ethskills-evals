# Early-withdrawal fee incident plan — Base mainnet

## Decision

A 100 USDC frontend minimum is **containment only**, not a resolution. It reduces exposure for users of our UI if the bad-fee path is strictly `amount < 100 USDC`, but the vulnerable contract remains live and callable directly, through cached/older frontends, or by integrators. It also denies affected users a legitimate small withdrawal. Do not describe it as fixed or let it become the permanent control.

The durable fix is an onchain correction: upgrade in place only if the deployed vault is verifiably upgradeable and its upgrade authority is available; otherwise deploy a corrected vault and execute a migration plan. Preserve the broken vault as read-only/withdraw-only after migration—never silently change accounting or force users through an untested migration.

## Ship today — contain, disclose, preserve evidence

1. Declare an incident owner and freeze unrelated vault/frontend releases. Record the affected vault address, implementation address (if proxy), deployment block, fee parameters, intended formula, bad formula, and exact affected range in an incident log.
2. Reproduce on a Base fork against the deployed bytecode with 1, 99.999999, 100, and 100.000001 USDC early withdrawals. Calculate the intended and actual fee in USDC base units. This confirms the boundary and gives support an auditable refund calculation.
3. Inspect verified source and proxy/admin state. Establish: upgradeability, who controls upgrades/pauses, whether pausing early withdrawal is possible, all vault entry points, and any integrator/UI surfaces. Do not assume a proxy or an emergency pause exists.
4. Release a frontend containment patch:
   - block early-withdrawal submissions below exactly `100 * 10**USDC_DECIMALS` using integer/base-unit comparisons;
   - re-check the value immediately before the write, display the minimum and the estimated fee, and give a plain explanation;
   - use Scaffold-ETH read/write hooks and disable the submit control while a transaction is pending;
   - add a prominent incident banner/status page stating that this is a temporary UI safeguard and direct contract calls are not protected.
   Do not edit generated `deployedContracts.ts`.
5. If contract controls allow it and product/legal approve: pause **only early withdrawal** until the fix is ready. If that is unavailable, keep the UI safeguard and explicitly warn users; do not claim the contract is safe.
6. Deploy the frontend through the normal production path, then test Base mainnet with a controlled wallet: wrong network, 99.999999 USDC rejection, exactly 100 USDC behavior, correct approval/action sequencing, rejection/error copy, mobile, and a successful small permitted test where appropriate. Confirm the production URL and invalidate/update any CDN caches.
7. Publish a concise incident notice and support playbook: affected behavior/time window, workaround, no claim that funds are at risk if that remains true, and a refund/credit intake path. Snapshot affected transactions and retain per-user fee overcharge data before changing anything.

## Ship this week — correct the protocol and remediate users

1. Write the corrected fee specification in base units: input token decimals, fee rate scale, rounding direction, cap/zero behavior, threshold semantics, and expected outputs. Have engineering and PM sign off before coding.
2. Add a regression test first in `packages/foundry/test/` using the actual USDC 6-decimal scale. Cover the four boundary values above, zero, full-balance withdrawal, fee-on/off paths, and the original failing example. Assert both user payout and collected fee; include a fuzz/invariant test that fee never exceeds the intended rate.
3. On a Base fork, implement and test the least-disruptive safe remediation:
   - **Upgradeable vault:** deploy a new implementation, run storage-layout compatibility checks, upgrade via the authorized multisig/timelock, initialize only if required, and verify state/accounting unchanged except for fee calculation.
   - **Non-upgradeable vault:** deploy and verify a corrected replacement vault; add a migration path that preserves each staker's principal, unlock/lock state, rewards, and allowances where technically possible. Never ask users to approve a migration without clear transaction simulation and support material.
4. Run Foundry tests, fork integration tests against real Base USDC/vault state, and independent security review focused on decimal conversions, proxy/storage safety, migration accounting, access control, reentrancy, and emergency controls. Treat this as a Phase-1 contract fix before returning to live-network testing.
5. Deploy on Base through the authorized multisig process, verify immediately, and test the real deployed contract with $1–10 equivalent controlled transactions. Confirm emitted events, fee recipient balances, and explorer verification. Keep deployer/RPC credentials out of commits and logs.
6. Update the frontend to use the fixed contract address/ABI through the normal Scaffold-ETH deployment flow (never hand-edit generated deployment artifacts). Remove the temporary 100-USDC restriction only after the live tests pass; retain an accurate fee preview and clear errors.
7. Calculate every overcharge from chain data using the agreed formula, publish eligibility and cutoff, and issue refunds/credits from an approved multisig with an auditable ledger. Reconcile total refunds to affected transactions.
8. Monitor every withdrawal and fee event after release, reconcile daily for at least one week, keep the incident banner until remediation/refunds are communicated, then publish a postmortem and permanent controls: decimal-specific tests, fee invariants, change review, and a tested pause/upgrade or migration runbook.

## Release gates

Do not call the incident resolved until the corrected onchain path is live and verified, real Base transactions show the intended fee at the boundary, affected users have a remediation path, and monitoring confirms no new overcharges. The UI minimum may ship today; it does not satisfy these gates.
