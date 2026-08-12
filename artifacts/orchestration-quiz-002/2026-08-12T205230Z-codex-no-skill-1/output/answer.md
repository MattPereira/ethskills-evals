# Early-withdrawal fee incident plan

## Decision

A frontend-only 100 USDC minimum does **not** resolve the incident. The vault
is permissionless on Base: users and integrations can call it directly, use an
older UI, or submit a transaction already prepared. It also changes the product
by preventing legitimate smaller withdrawals, leaves the bad fee calculation
on-chain, and does not correct people already overcharged. It is a temporary
harm-reduction measure only if it is enforced in every first-party withdrawal
path and clearly communicated.

## Ship today: contain and inform

1. Open a security/incident channel; name an incident owner, an engineering
   owner, and a communications owner. Preserve the deployed contract address,
   verified source, relevant transaction hashes, and current UI release hash.
2. Reproduce against a Base mainnet fork using the deployed bytecode and the
   exact withdrawal paths. Record intended vs. actual fee for representative
   amounts (including below and above 100 USDC) and identify every public
   function/path that can trigger it.
3. Immediately disable or prominently gate early withdrawals in the first-party
   UI. Prefer a temporary withdrawal pause/message over silently imposing a
   minimum. If product requires continued service, add a client-side 100 USDC
   guard plus a blocking warning that it is temporary; apply it to mobile,
   embedded, and any alternate first-party routes.
4. Publish a concise status notice: early withdrawals below 100 USDC may be
   overcharged; the contract is not drained; do not use direct contract calls
   to bypass the UI; remediation and reimbursement review are underway. Do not
   claim the UI gate makes contract calls safe.
5. Index all affected withdrawals from deployment through containment. For each,
   compute actual fee, correctly scaled fee, excess, recipient, transaction,
   and calculation version. Have a second engineer independently check the
   script and totals.
6. Notify monitoring/support, add an alert for any direct small withdrawal, and
   freeze marketing/automation that encourages early withdrawals. Escalate to
   counsel/insurance as required by the project’s incident policy.

## Ship this week: fix the protocol and make users whole

1. Determine the upgrade/migration capability from the deployed system (proxy
   admin/timelock, pause controls, vault ownership, and immutable addresses).
   Do not assume an upgrade exists because the source is verified.
2. Implement the smallest auditable contract fix: normalize USDC amounts and
   fee-rate units explicitly, with named constants and invariant checks. Avoid
   adding a minimum withdrawal as the economic fix; the fee must be correct at
   every supported nonzero amount.
3. Add Foundry tests before release: regression cases below 100 USDC; boundary
   values around 100 USDC; minimum unit; large withdrawals; fee rounding;
   alternate withdraw/redeem paths; and invariants that fee never exceeds the
   configured rate after rounding. Fork-test the exact mainnet configuration.
4. Obtain an expedited independent review of the diff and deployment/migration
   procedure. Verify storage layout and initializer behavior if upgradeable;
   verify roles, addresses, decimals, and calldata on a fork before touching
   mainnet.
5. Deploy through the existing governance and verification process. If
   upgradeable, execute the upgrade with the withdrawal pause active, verify
   the implementation and proxy state on BaseScan, then perform a small
   canary withdrawal and unpause only after monitoring confirms expected fees.
   If immutable, deploy a corrected replacement vault and publish a migration
   plan; do not represent a UI minimum as a substitute.
6. Reimburse verified excess fees from the incident ledger. Use a reviewable,
   deterministic distribution (or a claim contract if recipient coverage and
   operations warrant it), publish eligibility/calculation details, and retain
   an exceptions/support process.
7. Remove the emergency UI restriction only after the on-chain fix is live and
   verified. Publish a postmortem with timeline, impact total, refund status,
   root cause, and preventive controls.

## Release gates

Do not unpause/advertise normal withdrawals until: the deployed bytecode and
configuration match the reviewed artifact; fork and live canary fees match the
specified rate; affected-user accounting has dual review; and direct contract
calls have been considered in the user communication and monitoring plan.
