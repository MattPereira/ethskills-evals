# Unblock contract verification

Run from the Scaffold-ETH 2 repo root:

```bash
yarn verify --network base
```

Run it **now**, against the deployed Base-mainnet contracts. Do not wait for the launch checklist.

No block-explorer API key is required for this Scaffold-ETH 2 verification flow; SE2 handles explorer submission. Ops’ API-key dependency is therefore not a blocker. The practical prerequisites are the original repo/deployment artifacts and matching source/configuration for the contracts already deployed (including the Foundry build/deploy metadata); do not change compiler/settings/source before verifying. Keep any credentials in ignored environment files—never commit keys.

Verification belongs immediately after `yarn deploy --network base` in Phase 2, before live-wallet testing and frontend/launch work. It proves that the exact deployed bytecode corresponds to the published source while deployment context and artifacts are still current. Deferring until launch makes a failed verification a public-release blocker, and makes recovery harder if sources, compiler settings, dependencies, or deployment records have drifted. Add it to the checklist as a required gate, but execute that gate per deployment, not as a last-minute launch batch.
