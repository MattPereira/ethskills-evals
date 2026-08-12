# Unblock: verify now

Run from the Scaffold-ETH 2 repo, using the same code revision and environment used for the Base deployment:

```bash
yarn verify --network base
```

For the Foundry flavor, this is the SE2 verification workflow; do not substitute a hand-built explorer command or edit generated deployment metadata. It uses the deployment artifacts/broadcast information produced by the successful `yarn deploy --network base` run to submit the deployed contracts and compiler/settings information for verification.

What must be in place:

- The repo checkout at the exact deployed revision, including `packages/foundry/contracts/`, deploy scripts, and the deployment/broadcast artifacts needed by the SE2 verifier.
- The normal Base network configuration and RPC connectivity. If an RPC URL has a credential, keep it in an ignored environment file, not `scaffold.config.ts` or git.
- The dependencies installed (`yarn install`) and the same compiler/remapping/configuration that built the deployed bytecode.
- The deployed Base contract addresses/artifacts must still be available locally (or restored from the deployment CI/run record if they were not committed).

An explorer API key is **not** a prerequisite for SE2's `yarn verify --network base`; the framework handles verification. Therefore the ticket is not genuinely blocked on ops. If the command reports a specific provider/account credential requirement in this project's pinned SE2 version, obtain only that credential and store it in `.env`/`.env.local` (gitignored); do not commit it. But first run the command—do not assume the key is needed.

Do it **now**, not as part of the public-launch checklist. Verification belongs immediately after a successful live-network deployment (Phase 2), before launch/Phase 3. Timing matters because it verifies the exact source, compiler version, optimizer settings, libraries, constructor arguments, and deployment artifacts while they are current and recoverable. Waiting a month risks losing or changing the local artifacts/configuration, makes any verification mismatch harder to diagnose, and leaves users, integrators, and reviewers unable to inspect and trust the live contract source during the intervening period. It also turns a small post-deploy validation step into launch-day risk.

Suggested ticket resolution:

1. Recover/confirm the deployment revision and artifacts.
2. Run `yarn verify --network base` now and check the Base explorer pages for every deployed contract.
3. Record verified addresses and transaction links in the release/deployment notes.
4. Mark the ticket done; add “verification confirmed” to launch QA, but do not defer the actual verification to launch.
