"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  createConnectOnboardingLinkAction,
  getStripeSetupStatusAction,
} from "@/app/settings/stripe/actions";
import { ConnectCardForm } from "@/components/connect-card-form";

type ConnectStripeWizardProps = {
  initialConnectComplete: boolean;
  initialPaymentMethodReady: boolean;
};

export function ConnectStripeWizard({
  initialConnectComplete,
  initialPaymentMethodReady,
}: ConnectStripeWizardProps) {
  const router = useRouter();
  const [connectComplete, setConnectComplete] = useState(
    initialConnectComplete
  );
  const [paymentMethodReady, setPaymentMethodReady] = useState(
    initialPaymentMethodReady
  );
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleConnectPayouts() {
    setPending(true);
    setError(null);

    try {
      const { url } = await createConnectOnboardingLinkAction();
      window.location.href = url;
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to start Stripe onboarding."
      );
      setPending(false);
    }
  }

  async function handleCardSaved() {
    const status = await getStripeSetupStatusAction();
    setPaymentMethodReady(status.paymentMethodReady);
    router.refresh();
  }

  const allComplete = connectComplete && paymentMethodReady;

  return (
    <div className="flex flex-col gap-6">
      {error && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      {allComplete && (
        <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          You&apos;re all set to pay and receive settlements.
        </p>
      )}

      <section className="rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-zinc-900">
              1. Set up payouts
            </h2>
            <p className="mt-1 text-sm text-zinc-500">
              Connect with Stripe so you can receive money when someone pays you.
            </p>
          </div>
          <span
            className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium ${
              connectComplete
                ? "bg-emerald-100 text-emerald-800"
                : "bg-zinc-100 text-zinc-600"
            }`}
          >
            {connectComplete ? "Complete" : "Required"}
          </span>
        </div>

        {!connectComplete && (
          <button
            type="button"
            onClick={handleConnectPayouts}
            disabled={pending}
            className="mt-4 rounded-full bg-zinc-900 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-zinc-700 disabled:opacity-50"
          >
            {pending ? "Redirecting..." : "Connect with Stripe"}
          </button>
        )}
      </section>

      <section className="rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-zinc-900">
              2. Add payment method
            </h2>
            <p className="mt-1 text-sm text-zinc-500">
              Save a card once so you can pay debts with one click.
            </p>
          </div>
          <span
            className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium ${
              paymentMethodReady
                ? "bg-emerald-100 text-emerald-800"
                : "bg-zinc-100 text-zinc-600"
            }`}
          >
            {paymentMethodReady ? "Complete" : "Required"}
          </span>
        </div>

        {!paymentMethodReady && (
          <div className="mt-4">
            <ConnectCardForm onComplete={handleCardSaved} />
          </div>
        )}
      </section>
    </div>
  );
}
