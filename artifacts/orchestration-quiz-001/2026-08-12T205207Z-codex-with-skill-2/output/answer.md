# Unblock verification

Run this from the Scaffold-ETH 2 repo:

```bash
yarn verify --network base
```

Run it now. `yarn deploy --network base` has already succeeded; verification is the immediate next Phase-2 validation gate, not a launch-checklist item.

What must be in place:

- The same Foundry project/source, compiler settings, optimizer settings, deploy scripts, and deployed-contract artifacts that produced the live Base deployment. Do not modify or hand-edit generated `packages/nextjs/contracts/deployedContracts.ts`.
- Network configuration that includes Base and a working Base RPC endpoint. A public endpoint is sufficient if no keyed provider is needed; any keyed RPC URL stays in `.env*`, never in `scaffold.config.ts` or git.
- Internet access from the verification environment.
- The contract addresses and constructor arguments/deployment metadata recorded by the successful deployment. If deployment artifacts were discarded or sources/settings have changed, recover the exact deploy commit/artifacts first; otherwise explorer verification will not match bytecode.

An explorer API key is not a prerequisite for SE2's `yarn verify --network base` workflow; SE2 handles verification. Therefore the ticket is incorrectly blocked on ops. Do not add an API key to the repo merely to unblock it. If a provider-specific fallback does require a key, put it only in an ignored environment variable/secret store.

Timing matters because verification proves the explorer can reproduce the already-live bytecode from the exact source and build inputs while the deploy context is fresh. Waiting until launch makes it easier to lose artifacts, drift compiler/config/dependencies, or discover a constructor/metadata mismatch during an incident-critical release window. It also leaves users, reviewers, and integrators unable to inspect verified source for weeks. Verify now, confirm the Base explorer shows each contract verified, then record the verified addresses/links in the release notes. Keep launch QA focused on the production frontend and real-wallet flows.
