import { getGroupForUser } from "./groups";
import { createAdminClient } from "./supabase/admin";
import type { Expense } from "./types/database";

export async function getExpensesForGroup(groupId: string): Promise<Expense[]> {
  const supabase = createAdminClient();

  const { data, error } = await supabase
    .from("expenses")
    .select("id, group_id, description, amount_cents, paid_by, created_by, created_at")
    .eq("group_id", groupId)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data ?? [];
}

export async function createExpense(
  groupId: string,
  userId: string,
  input: { description: string; amountCents: number; paidBy: string }
): Promise<Expense> {
  const membership = await getGroupForUser(groupId, userId);
  if (!membership) {
    throw new Error("You are not a member of this group.");
  }

  const trimmedDescription = input.description.trim();
  if (!trimmedDescription) {
    throw new Error("Description is required.");
  }

  if (!Number.isInteger(input.amountCents) || input.amountCents <= 0) {
    throw new Error("Amount must be greater than zero.");
  }

  const supabase = createAdminClient();

  const { data: members, error: membersError } = await supabase
    .from("group_members")
    .select("user_id")
    .eq("group_id", groupId);

  if (membersError) throw membersError;

  const memberIds = (members ?? []).map((member) => member.user_id);
  if (memberIds.length === 0) {
    throw new Error("This group has no members.");
  }

  if (!memberIds.includes(input.paidBy)) {
    throw new Error("Payer must be a group member.");
  }

  const baseShare = Math.floor(input.amountCents / memberIds.length);
  const remainder = input.amountCents % memberIds.length;

  const { data: expense, error: expenseError } = await supabase
    .from("expenses")
    .insert({
      group_id: groupId,
      description: trimmedDescription,
      amount_cents: input.amountCents,
      paid_by: input.paidBy,
      created_by: userId,
    })
    .select("id, group_id, description, amount_cents, paid_by, created_by, created_at")
    .single();

  if (expenseError) throw expenseError;

  const splits = memberIds.map((memberId) => ({
    expense_id: expense.id,
    user_id: memberId,
    share_cents:
      memberId === input.paidBy ? baseShare + remainder : baseShare,
  }));

  const { error: splitError } = await supabase.from("expense_splits").insert(splits);

  if (splitError) {
    await supabase.from("expenses").delete().eq("id", expense.id);
    throw splitError;
  }

  return expense;
}
