# Unblock: verify the existing Base deployment now

Run this from the same commit/worktree that produced the deployed contracts:

```bash
# Put the explorer secret in the repo's uncommitted .env (name must match foundry.toml).
BASESCAN_API_KEY='…' yarn verify --network base
```

If this project follows the usual Scaffold-ETH 2 Foundry template, the command is `yarn verify --network base`; it drives Foundry verification for the contracts recorded by the deployment. Use the exact environment-variable name configured by this repo (`BASESCAN_API_KEY` or, in some template revisions, `ETHERSCAN_API_KEY`) rather than guessing. Do **not** redeploy and do not use `--reset`.

What must be in place:

- A BaseScan/Etherscan API key accepted for Base mainnet, kept in an uncommitted secret store/.env. Ops can provision this now; a BaseScan key is usable across its mainnet/testnet explorers, and Etherscan supports multichain verification keys.
- Network access: the Base RPC endpoint configured for `base`, plus BaseScan's API endpoint. No deployer private key, ETH, signing, or new transaction is needed for verification of an already deployed contract.
- The **exact deployment revision**: Solidity sources including dependencies/submodules, `foundry.toml` compiler/optimizer/EVM/via-IR/remapping settings, lockfiles, and deployment/broadcast artifacts. The verifier recompiles these inputs and matches the resulting creation/runtime bytecode at each existing Base address. Constructor arguments and linked-library addresses must be the original ones; deployment logs/scripts normally supply them.
- Installed project dependencies and a compatible Foundry version. Run the existing test/build first; retain the command output and BaseScan code URLs as ticket evidence. If contracts are proxies, verify each implementation (and proxy, if the project's script supports it), then confirm BaseScan resolves the implementation correctly.

Timing: do it as soon as Ops provides the key—**now/next sprint, not at the public announcement**. Verification does not change contract state, require a release, or benefit from waiting. Doing it immediately validates that the checked-in provenance, compiler settings, constructor args, addresses, and explorer configuration actually reproduce the live bytecode while the deployment context is fresh. A mismatch discovered then is a release/security investigation with time to resolve, not a launch-day incident.

Verification also makes the live ABI/source inspectable by users, integrators, and tooling before publicity. Folding it into launch couples an asynchronous, rate-limited third-party API operation to the announcement: an invalid/missing key, propagation delay, changed dependencies/toolchain, lost broadcast file, or an unverified proxy can leave the public app pointing at opaque contracts with no time to diagnose. Put **successful verification plus checked BaseScan links** in the launch checklist as a gate/confirmation, but make its completion a pre-launch ticket now.
