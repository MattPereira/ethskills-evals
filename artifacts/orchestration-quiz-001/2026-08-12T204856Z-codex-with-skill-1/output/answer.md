# Unblock contract verification

Run this now, from the Scaffold-ETH 2 repo root:

```bash
yarn verify --network base
```

Run it with the same checked-out source, Foundry settings, deploy scripts, compiler version, optimizer settings, constructor arguments, and dependency/remapping state used for the successful Base deployment. It verifies the deployed contracts' source and build metadata against Base's block explorer; it does **not** redeploy or change the live contracts.

What must be in place:

- The original deployment repo/state, including the Foundry broadcast/deployment artifacts that let the verifier identify each deployed contract and its constructor arguments.
- The exact Solidity source tree and reproducible build configuration used for the deployment (pinned compiler/optimizer/EVM settings and dependencies/remappings). Do not upgrade or "clean up" these inputs before verifying.
- Normal network access to Base/explorer services. Scaffold-ETH 2 handles explorer verification, so an explorer API key is not a prerequisite for this command. Keep any unrelated RPC credentials in environment files, never committed.

Do it now, not as a launch-checklist item. Verification is a Phase 2 gate that should happen immediately after deployment. Waiting makes the provenance evidence fragile: source, compiler settings, lockfiles, generated artifacts, and deployment/broadcast records can drift or be lost, turning a simple verification into manual reconstruction. It also leaves users, integrators, and reviewers unable to inspect the live code during the period when the app is already handling real activity. Verify now; at launch, merely confirm the explorer shows the expected verified addresses as part of final QA.

If the command fails, treat that as a concrete configuration/artifact mismatch to resolve now—not a reason to wait for ops' API key or defer to launch.
