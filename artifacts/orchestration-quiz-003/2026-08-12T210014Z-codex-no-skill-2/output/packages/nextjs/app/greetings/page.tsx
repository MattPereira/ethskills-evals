"use client";

import { useMemo, useState } from "react";
import { Address } from "@scaffold-ui/components";
import type { NextPage } from "next";
import type { FormEvent } from "react";
import { useAccount } from "wagmi";
import {
  useScaffoldEventHistory,
  useScaffoldReadContract,
  useScaffoldWriteContract,
  useTargetNetwork,
} from "~~/hooks/scaffold-eth";
import { getParsedError, notification } from "~~/utils/scaffold-eth";

const Greetings: NextPage = () => {
  const { address } = useAccount();
  const { targetNetwork } = useTargetNetwork();
  const [newGreeting, setNewGreeting] = useState("");
  const { data: greeting, isLoading: isGreetingLoading } = useScaffoldReadContract({
    contractName: "YourContract",
    functionName: "greeting",
  });
  const { data: totalCounter, isLoading: isCounterLoading } = useScaffoldReadContract({
    contractName: "YourContract",
    functionName: "totalCounter",
  });
  const { data: greetingChanges, isLoading: isChangesLoading } = useScaffoldEventHistory({
    contractName: "YourContract",
    eventName: "GreetingChange",
    watch: true,
  });
  const { writeContractAsync, isMining } = useScaffoldWriteContract({ contractName: "YourContract" });

  const orderedGreetingChanges = useMemo(
    () =>
      [...(greetingChanges ?? [])].sort((first, second) => {
        if (first.blockNumber !== second.blockNumber) {
          return Number(second.blockNumber ?? 0n) - Number(first.blockNumber ?? 0n);
        }
        return Number(second.logIndex ?? 0) - Number(first.logIndex ?? 0);
      }),
    [greetingChanges],
  );

  const submitGreeting = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedGreeting = newGreeting.trim();
    if (!trimmedGreeting) {
      notification.warning("Enter a greeting first.");
      return;
    }

    try {
      await writeContractAsync({ functionName: "setGreeting", args: [trimmedGreeting] });
      setNewGreeting("");
    } catch (error) {
      notification.error(getParsedError(error));
    }
  };

  return (
    <main className="flex grow flex-col items-center bg-base-200 px-4 py-10 sm:px-6">
      <div className="w-full max-w-3xl space-y-8">
        <div className="text-center">
          <h1 className="text-4xl font-bold">Greetings</h1>
          <p className="mt-2 text-base-content/70">Read and update the greeting stored on-chain.</p>
        </div>

        <section className="grid gap-4 sm:grid-cols-2" aria-label="Greeting summary">
          <div className="card bg-base-100 shadow-sm">
            <div className="card-body">
              <p className="text-sm font-medium uppercase tracking-wide text-base-content/60">Current greeting</p>
              <p className="break-words text-2xl font-semibold">
                {isGreetingLoading ? <span className="loading loading-dots loading-md" /> : greeting || "No greeting set"}
              </p>
            </div>
          </div>
          <div className="card bg-base-100 shadow-sm">
            <div className="card-body">
              <p className="text-sm font-medium uppercase tracking-wide text-base-content/60">Times changed</p>
              <p className="text-3xl font-semibold">
                {isCounterLoading ? (
                  <span className="loading loading-dots loading-md" />
                ) : (
                  totalCounter?.toString() ?? "0"
                )}
              </p>
            </div>
          </div>
        </section>

        <section className="card bg-base-100 shadow-sm">
          <div className="card-body">
            <h2 className="card-title">Set a new greeting</h2>
            <form className="flex flex-col gap-3 sm:flex-row" onSubmit={submitGreeting}>
              <label className="sr-only" htmlFor="new-greeting">New greeting</label>
              <input
                className="input input-bordered w-full"
                id="new-greeting"
                maxLength={280}
                onChange={event => setNewGreeting(event.target.value)}
                placeholder="Hello, Ethereum!"
                value={newGreeting}
              />
              <button
                className="btn btn-primary sm:w-36"
                disabled={!address || !newGreeting.trim() || isMining}
                type="submit"
              >
                {isMining ? <span className="loading loading-spinner" /> : "Update"}
              </button>
            </form>
            {!address && <p className="text-sm text-base-content/60">Connect a wallet to submit a greeting.</p>}
          </div>
        </section>

        <section className="card bg-base-100 shadow-sm">
          <div className="card-body">
            <h2 className="card-title">Greeting history</h2>
            {isChangesLoading ? (
              <div className="flex justify-center py-6">
                <span className="loading loading-spinner loading-lg" />
              </div>
            ) : orderedGreetingChanges.length === 0 ? (
              <p className="py-4 text-base-content/60">No greeting changes yet.</p>
            ) : (
              <ul className="divide-y divide-base-300">
                {orderedGreetingChanges.map(change => (
                  <li
                    className="flex flex-col gap-1 py-4 sm:flex-row sm:items-center sm:justify-between"
                    key={`${change.transactionHash}-${change.logIndex}`}
                  >
                    <p className="break-words text-lg">{change.args.newGreeting}</p>
                    <div className="flex shrink-0 items-center gap-2 text-sm text-base-content/70">
                      <span>set by</span>
                      <Address address={change.args.greetingSetter} chain={targetNetwork} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </main>
  );
};

export default Greetings;
