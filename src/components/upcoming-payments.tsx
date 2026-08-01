"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { loadStripe } from "@stripe/stripe-js";
import { payDebtAction } from "@/app/groups/[groupId]/actions";
import { formatMemberLabel } from "@/lib/members";
import { formatCents } from "@/lib/money";
import type { SimplifiedDebt } from "@/lib/types/database";

type UpcomingPaymentsProps = {
  groupId: string;
  debts: SimplifiedDebt[];
  currentUserId: string;
  paymentMethodReady: boolean;
  creditorReadyByUserId: Record<string, boolean>;
};

export function UpcomingPayments({
  groupId,
  debts,
  currentUserId,
  paymentMethodReady,
  creditorReadyByUserId,
}: UpcomingPaymentsProps) {
  const router = useRouter();
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (debts.length === 0) {
    return (
      <p className="text-sm text-zinc-500">All settled up — no payments due.</p>
    );
  }

  async function handlePay(debt: SimplifiedDebt) {
    const key = `${debt.from_user}-${debt.to_user}-${debt.amount_cents}`;
    setPendingKey(key);
    setError(null);

    try {
      const result = await payDebtAction(
        groupId,
        debt.from_user,
        debt.to_user,
        debt.amount_cents
      );

      if (result.status === "requires_action") {
        const stripe = await loadStripe(
          process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY!
        );
        if (!stripe) {
          throw new Error("Stripe failed to load.");
        }

        const { error: confirmError, paymentIntent } =
          await stripe.confirmCardPayment(result.clientSecret);

        if (confirmError) {
          throw new Error(
            confirmError.message ?? "Payment confirmation failed."
          );
        }

        if (paymentIntent?.status !== "succeeded") {
          throw new Error("Payment could not be completed.");
        }
      }

      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to process payment.");
    } finally {
      setPendingKey(null);
    }
  }

  function describeDebt(debt: SimplifiedDebt): string {
    const fromLabel = formatMemberLabel(debt.from_user, currentUserId);
    const toLabel = formatMemberLabel(debt.to_user, currentUserId);

    if (debt.from_user === currentUserId) {
      return `You owe ${toLabel}`;
    }

    if (debt.to_user === currentUserId) {
      return `${fromLabel} owes you`;
    }

    return `${fromLabel} owes ${toLabel}`;
  }

  function renderAction(debt: SimplifiedDebt, isPending: boolean) {
    if (debt.from_user !== currentUserId) {
      return null;
    }

    if (!paymentMethodReady) {
      return (
        <Link
          href="/settings/stripe"
          className="shrink-0 rounded-full border border-zinc-200 bg-white px-4 py-2 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100"
        >
          Connect Stripe
        </Link>
      );
    }

    if (!creditorReadyByUserId[debt.to_user]) {
      return (
        <span className="shrink-0 text-right text-xs text-zinc-500">
          {formatMemberLabel(debt.to_user, currentUserId)} must connect Stripe
        </span>
      );
    }

    return (
      <button
        type="button"
        onClick={() => handlePay(debt)}
        disabled={isPending}
        className="shrink-0 rounded-full bg-zinc-900 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-zinc-700 disabled:opacity-50"
      >
        {isPending ? "Paying..." : "Pay"}
      </button>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {error && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <ul className="flex flex-col gap-2">
        {debts.map((debt) => {
          const key = `${debt.from_user}-${debt.to_user}-${debt.amount_cents}`;
          const isPending = pendingKey === key;

          return (
            <li
              key={key}
              className="flex items-center justify-between gap-3 rounded-xl border border-zinc-100 bg-zinc-50 px-4 py-3"
            >
              <div className="min-w-0">
                <p className="text-sm font-medium text-zinc-900">
                  {describeDebt(debt)}
                </p>
                <p className="mt-0.5 text-xs text-zinc-500">
                  {formatCents(debt.amount_cents)}
                </p>
              </div>
              {renderAction(debt, isPending)}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
