# Unblock: verify the deployed Base contracts now

This is not a launch-only task.  As soon as Ops supplies the explorer key, check out the **exact commit/tag used for the Base deployment** and run, from the project root:

```bash
# Put the key in the Foundry package's ignored .env (or export it in the shell).
# ETHERSCAN_API_KEY=<Ops-provided Etherscan/BaseScan V2 key>
yarn verify --network base
```

In the current Foundry Scaffold-ETH 2 template, that is the project wrapper for verifying the recorded deployment(s). It should be run once for every contract address the deployment created; inspect its output and the BaseScan contract pages, then save the verified address links in the release record. If the project version lacks/has changed that wrapper, use its equivalent `forge verify-contract` command per address, supplying the deployed contract identifier and its ABI-encoded constructor arguments; do **not** redeploy.

## What must be in place

- An Etherscan/BaseScan API key accepted for Base (chain ID 8453), available as `ETHERSCAN_API_KEY` to the Foundry verification command. This is a submission credential, not a private key; verification does not sign a transaction or cost gas.
- Network/RPC configuration that resolves `base` and reaches Base mainnet. The successful `yarn deploy --network base` is good evidence, but re-check the config and RPC secret before the run.
- The exact deployment provenance: deployed addresses/tx hashes and the deployment broadcast/manifest, source tree, git commit, `foundry.toml`, remappings, Solidity/Foundry version, optimizer/via-IR/EVM settings, linked-library addresses, and exact constructor arguments. Verification recompiles and must reproduce the on-chain runtime bytecode.
- The project dependencies/toolchain used to deploy, installed reproducibly. Do not verify from a later working tree that has changed contracts, compiler settings, libraries, or generated deploy scripts.
- BaseScan/Etherscan API availability. Retry transient/rate-limit responses; investigate a bytecode mismatch rather than treating it as a launch-day checkbox.

The deployer private key and fresh ETH are **not** required for post-deployment verification.

## Timing

Do the prep immediately and submit verification immediately when the key arrives—before launch, not in the launch runbook. Ideally, obtain a dedicated least-privilege/shared Ops-managed key now; an API key should not be a next-sprint critical path for a public contract.

Timing matters because verification is an independent proof that the published source and build settings actually match immutable code already holding users' funds. Doing it now exposes wrong constructor arguments, library links, compiler drift, or a deployment-record gap while the deployment context, pinned toolchain, and people who shipped it are still available. It also gives users and reviewers readable source/ABI well before the announcement. Waiting creates avoidable source/config drift and turns an unexpected mismatch, API outage, or rate limit into a launch blocker (or a public launch with opaque contracts). Verification itself can be done days or months later, but its diagnostic and trust value is greatest immediately after deployment.

Make verification a normal deployment-release gate going forward: run the deploy and then the same verification command in the same release workflow, record the explorer URLs, and require a human check that each address is marked verified.
