"use server";

import { revalidatePath } from "next/cache";
import Stripe from "stripe";
import { auth0 } from "@/lib/auth0";
import { getGroupBalances, simplifyDebts } from "@/lib/balances";
import { createExpense } from "@/lib/expenses";
import { getGroupForUser } from "@/lib/groups";
import { createGroupInvite } from "@/lib/invites";
import { parseDollarsToCents } from "@/lib/money";
import { getProfile } from "@/lib/stripe-profile";
import { getStripe } from "@/lib/stripe";
import {
  createPendingSettlement,
  deletePendingSettlement,
  finalizeSettlementFromPaymentIntent,
  recordSettlement,
} from "@/lib/settlements";

export async function generateInviteCodeAction(groupId: string) {
  const session = await auth0.getSession();
  if (!session?.user) {
    throw new Error("You must be signed in to invite members.");
  }

  const { code, expiresAt } = await createGroupInvite(groupId, session.user.sub);
  return { code, expiresAt };
}

export async function createExpenseAction(
  groupId: string,
  description: string,
  amount: string
) {
  const session = await auth0.getSession();
  if (!session?.user) {
    throw new Error("You must be signed in to add an expense.");
  }

  await createExpense(groupId, session.user.sub, {
    description,
    amountCents: parseDollarsToCents(amount),
    paidBy: session.user.sub,
  });

  revalidatePath(`/groups/${groupId}`);
}

export async function recordSettlementAction(
  groupId: string,
  fromUser: string,
  toUser: string,
  amountCents: number
) {
  const session = await auth0.getSession();
  if (!session?.user) {
    throw new Error("You must be signed in to record a payment.");
  }

  await recordSettlement(groupId, session.user.sub, {
    fromUser,
    toUser,
    amountCents,
  });

  revalidatePath(`/groups/${groupId}`);
}

export type PayDebtResult =
  | { status: "succeeded" }
  | { status: "requires_action"; clientSecret: string };

export async function payDebtAction(
  groupId: string,
  fromUser: string,
  toUser: string,
  amountCents: number
): Promise<PayDebtResult> {
  const session = await auth0.getSession();
  if (!session?.user) {
    throw new Error("You must be signed in to pay a debt.");
  }

  if (session.user.sub !== fromUser) {
    throw new Error("Only the person who owes can pay this debt.");
  }

  const membership = await getGroupForUser(groupId, fromUser);
  if (!membership) {
    throw new Error("You are not a member of this group.");
  }

  const debts = simplifyDebts(await getGroupBalances(groupId));
  const match = debts.find(
    (debt) =>
      debt.from_user === fromUser &&
      debt.to_user === toUser &&
      debt.amount_cents === amountCents
  );

  if (!match) {
    throw new Error("That payment does not match an outstanding debt.");
  }

  const [debtor, creditor] = await Promise.all([
    getProfile(fromUser),
    getProfile(toUser),
  ]);

  if (!debtor?.payment_method_ready || !debtor.default_payment_method_id) {
    throw new Error("Connect a payment method in settings before paying.");
  }

  if (
    !creditor?.connect_onboarding_complete ||
    !creditor.stripe_account_id
  ) {
    throw new Error("The person you owe has not finished Stripe setup yet.");
  }

  let settlementId: string | null = null;

  try {
    settlementId = await createPendingSettlement({
      groupId,
      fromUser,
      toUser,
      amountCents,
    });

    const paymentIntent = await getStripe().paymentIntents.create({
      amount: amountCents,
      currency: "usd",
      customer: debtor.stripe_customer_id!,
      payment_method: debtor.default_payment_method_id,
      off_session: true,
      confirm: true,
      transfer_data: {
        destination: creditor.stripe_account_id,
      },
      metadata: {
        settlement_id: settlementId,
        group_id: groupId,
        from_user: fromUser,
        to_user: toUser,
        amount_cents: String(amountCents),
      },
    });

    if (paymentIntent.status === "succeeded") {
      await finalizeSettlementFromPaymentIntent({
        id: paymentIntent.id,
        metadata: metadataToRecord(paymentIntent.metadata),
      });
      revalidatePath(`/groups/${groupId}`);
      return { status: "succeeded" };
    }

    if (
      paymentIntent.status === "requires_action" &&
      paymentIntent.client_secret
    ) {
      return {
        status: "requires_action",
        clientSecret: paymentIntent.client_secret,
      };
    }

    throw new Error("Payment could not be completed.");
  } catch (error) {
    if (error instanceof Stripe.errors.StripeCardError) {
      const paymentIntent = error.payment_intent;
      if (
        error.code === "authentication_required" &&
        paymentIntent &&
        typeof paymentIntent !== "string" &&
        paymentIntent.client_secret
      ) {
        return {
          status: "requires_action",
          clientSecret: paymentIntent.client_secret,
        };
      }
    }

    if (settlementId) {
      await deletePendingSettlement(settlementId);
    }

    throw error;
  }
}

function metadataToRecord(
  metadata: Stripe.Metadata
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(metadata).filter(
      (entry): entry is [string, string] => typeof entry[1] === "string"
    )
  );
}
