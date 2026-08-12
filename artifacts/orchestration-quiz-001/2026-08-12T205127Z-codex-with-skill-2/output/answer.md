# Unblock verification

Run this from the Scaffold-ETH 2 repo, using the same Foundry build/deployment configuration that produced the Base-mainnet contracts:

```bash
yarn verify --network base
```

This is a Phase-2 (live-contract) release step, not a frontend-launch step. Scaffold-ETH 2 handles explorer verification; an explorer API key is **not** a prerequisite for this command. The ticket is therefore incorrectly blocked on Ops.

What must be in place:

- The repo at the exact deployment revision, with the original Solidity sources, imports/libraries, compiler version, optimizer/EVM settings, and constructor arguments available. Do not “clean up” or upgrade the toolchain before verification.
- The deployment artifacts/broadcast data and configured `base` network must still identify the deployed addresses. If those files are absent, recover the deployment transaction, addresses, constructor arguments, and exact Foundry settings first.
- Network/RPC access to Base. Keep RPC credentials, if used, only in ignored environment files; no secret belongs in `scaffold.config.ts`, source, or Git.
- A normal working Foundry/SE2 install. No deployer private key is required merely to verify already-deployed bytecode.

Run it **now**, then confirm every deployed contract shows verified source on the Base explorer and exercise the app once more against those addresses. If it fails, fix the concrete reproducibility issue immediately while the deploy commit, artifacts, dependencies, and team memory are fresh; rerun the same command.

Do not defer it to the public announcement or fold it into a single launch-day checklist. Verification is an independent post-deploy validation gate: it proves the published source/settings reproduce the live bytecode, makes contract behavior inspectable before users arrive, and exposes missing artifacts/configuration while remediation is low-risk. Waiting a month increases drift (source/toolchain/dependencies/artifacts), makes failures harder to diagnose, and turns a routine release check into launch risk. The launch checklist should only assert that verification is already complete.
