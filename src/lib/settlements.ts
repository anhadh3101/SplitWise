import { getGroupBalances, simplifyDebts } from "./balances";
import { getGroupForUser } from "./groups";
import { createAdminClient } from "./supabase/admin";
import type { Settlement } from "./types/database";

export async function getSettlementsForGroup(groupId: string): Promise<Settlement[]> {
  const supabase = createAdminClient();

  const { data, error } = await supabase
    .from("settlements")
    .select(
      "id, group_id, from_user, to_user, amount_cents, created_by, created_at, stripe_payment_intent_id, status"
    )
    .eq("group_id", groupId)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data ?? [];
}

async function findOutstandingDebt(
  groupId: string,
  fromUser: string,
  toUser: string,
  amountCents: number
) {
  const debts = simplifyDebts(await getGroupBalances(groupId));
  return debts.find(
    (debt) =>
      debt.from_user === fromUser &&
      debt.to_user === toUser &&
      debt.amount_cents === amountCents
  );
}

export async function recordSettlement(
  groupId: string,
  userId: string,
  input: { fromUser: string; toUser: string; amountCents: number }
): Promise<void> {
  const membership = await getGroupForUser(groupId, userId);
  if (!membership) {
    throw new Error("You are not a member of this group.");
  }

  if (!Number.isInteger(input.amountCents) || input.amountCents <= 0) {
    throw new Error("Amount must be greater than zero.");
  }

  const match = await findOutstandingDebt(
    groupId,
    input.fromUser,
    input.toUser,
    input.amountCents
  );

  if (!match) {
    throw new Error("That payment does not match an outstanding debt.");
  }

  const supabase = createAdminClient();
  const { error } = await supabase.from("settlements").insert({
    group_id: groupId,
    from_user: input.fromUser,
    to_user: input.toUser,
    amount_cents: input.amountCents,
    created_by: userId,
    status: "completed",
  });

  if (error) throw error;
}

export async function createPendingSettlement(input: {
  groupId: string;
  fromUser: string;
  toUser: string;
  amountCents: number;
}): Promise<string> {
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("settlements")
    .insert({
      group_id: input.groupId,
      from_user: input.fromUser,
      to_user: input.toUser,
      amount_cents: input.amountCents,
      created_by: input.fromUser,
      status: "pending",
    })
    .select("id")
    .single();

  if (error) throw error;
  return data.id;
}

export async function deletePendingSettlement(settlementId: string): Promise<void> {
  const supabase = createAdminClient();
  const { error } = await supabase
    .from("settlements")
    .delete()
    .eq("id", settlementId)
    .eq("status", "pending");

  if (error) throw error;
}

export async function finalizeSettlementFromPaymentIntent(paymentIntent: {
  id: string;
  metadata: Record<string, string>;
}): Promise<void> {
  const supabase = createAdminClient();
  const { settlement_id, group_id, from_user, to_user, amount_cents } =
    paymentIntent.metadata;

  if (settlement_id) {
    const { error } = await supabase
      .from("settlements")
      .update({
        status: "completed",
        stripe_payment_intent_id: paymentIntent.id,
      })
      .eq("id", settlement_id)
      .eq("status", "pending");

    if (error) throw error;
    return;
  }

  const { data: existing } = await supabase
    .from("settlements")
    .select("id")
    .eq("stripe_payment_intent_id", paymentIntent.id)
    .maybeSingle();

  if (existing) return;

  if (!group_id || !from_user || !to_user || !amount_cents) {
    return;
  }

  const amountCents = Number.parseInt(amount_cents, 10);
  if (!Number.isInteger(amountCents) || amountCents <= 0) {
    return;
  }

  const { error } = await supabase.from("settlements").insert({
    group_id,
    from_user,
    to_user,
    amount_cents: amountCents,
    created_by: from_user,
    status: "completed",
    stripe_payment_intent_id: paymentIntent.id,
  });

  if (error) throw error;
}

export async function failSettlementFromPaymentIntent(paymentIntent: {
  metadata: Record<string, string>;
}): Promise<void> {
  const { settlement_id } = paymentIntent.metadata;
  if (!settlement_id) return;

  const supabase = createAdminClient();
  const { error } = await supabase
    .from("settlements")
    .delete()
    .eq("id", settlement_id)
    .eq("status", "pending");

  if (error) throw error;
}
