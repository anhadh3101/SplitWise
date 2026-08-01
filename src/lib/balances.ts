import { createAdminClient } from "./supabase/admin";
import type { SimplifiedDebt, UserBalance } from "./types/database";

export async function getGroupBalances(groupId: string): Promise<UserBalance[]> {
  const supabase = createAdminClient();

  const [
    { data: members, error: membersError },
    { data: expenses, error: expensesError },
    { data: settlements, error: settlementsError },
  ] = await Promise.all([
    supabase.from("group_members").select("user_id").eq("group_id", groupId),
    supabase.from("expenses").select("id, paid_by, amount_cents").eq("group_id", groupId),
    supabase
      .from("settlements")
      .select("from_user, to_user, amount_cents")
      .eq("group_id", groupId)
      .eq("status", "completed"),
  ]);

  if (membersError) throw membersError;
  if (expensesError) throw expensesError;
  if (settlementsError) throw settlementsError;

  const expenseIds = (expenses ?? []).map((expense) => expense.id);
  let splits: { user_id: string; share_cents: number }[] = [];

  if (expenseIds.length > 0) {
    const { data, error: splitsError } = await supabase
      .from("expense_splits")
      .select("user_id, share_cents")
      .in("expense_id", expenseIds);

    if (splitsError) throw splitsError;
    splits = data ?? [];
  }

  const balances = new Map<string, number>();
  for (const member of members ?? []) {
    balances.set(member.user_id, 0);
  }

  for (const expense of expenses ?? []) {
    balances.set(
      expense.paid_by,
      (balances.get(expense.paid_by) ?? 0) + expense.amount_cents
    );
  }

  for (const split of splits) {
    balances.set(
      split.user_id,
      (balances.get(split.user_id) ?? 0) - split.share_cents
    );
  }

  for (const settlement of settlements ?? []) {
    balances.set(
      settlement.from_user,
      (balances.get(settlement.from_user) ?? 0) + settlement.amount_cents
    );
    balances.set(
      settlement.to_user,
      (balances.get(settlement.to_user) ?? 0) - settlement.amount_cents
    );
  }

  return [...balances.entries()].map(([user_id, balance_cents]) => ({
    user_id,
    balance_cents,
  }));
}

export function simplifyDebts(balances: UserBalance[]): SimplifiedDebt[] {
  const creditors = balances
    .filter((balance) => balance.balance_cents > 0)
    .map((balance) => ({ ...balance }))
    .sort((a, b) => b.balance_cents - a.balance_cents);

  const debtors = balances
    .filter((balance) => balance.balance_cents < 0)
    .map((balance) => ({
      user_id: balance.user_id,
      balance_cents: -balance.balance_cents,
    }))
    .sort((a, b) => b.balance_cents - a.balance_cents);

  const debts: SimplifiedDebt[] = [];
  let debtorIndex = 0;
  let creditorIndex = 0;

  while (debtorIndex < debtors.length && creditorIndex < creditors.length) {
    const amount = Math.min(
      debtors[debtorIndex].balance_cents,
      creditors[creditorIndex].balance_cents
    );

    if (amount > 0) {
      debts.push({
        from_user: debtors[debtorIndex].user_id,
        to_user: creditors[creditorIndex].user_id,
        amount_cents: amount,
      });
    }

    debtors[debtorIndex].balance_cents -= amount;
    creditors[creditorIndex].balance_cents -= amount;

    if (debtors[debtorIndex].balance_cents === 0) debtorIndex++;
    if (creditors[creditorIndex].balance_cents === 0) creditorIndex++;
  }

  return debts;
}
