import { formatMemberLabel } from "@/lib/members";
import { formatCents } from "@/lib/money";
import type { Expense } from "@/lib/types/database";

type ExpenseListProps = {
  expenses: Expense[];
  currentUserId: string;
  payerNamesByUserId: Record<string, string>;
};

export function ExpenseList({
  expenses,
  currentUserId,
  payerNamesByUserId,
}: ExpenseListProps) {
  if (expenses.length === 0) {
    return (
      <p className="text-sm text-zinc-500">
        No expenses yet. Add one to start splitting.
      </p>
    );
  }

  return (
    <ul className="divide-y divide-zinc-200">
      {expenses.map((expense) => (
        <li
          key={expense.id}
          className="group flex items-center justify-between gap-3 py-4 transition-colors hover:bg-white"
        >
          <div className="min-w-0">
            <p className="truncate text-base font-medium text-zinc-900">
              {expense.description}
            </p>
            <p className="mt-0.5 text-xs text-zinc-500">
              Paid by{" "}
              {expense.paid_by === currentUserId
                ? "You"
                : payerNamesByUserId[expense.paid_by] ??
                  formatMemberLabel(expense.paid_by, currentUserId)}{" "}
              ·{" "}
              {new Date(expense.created_at).toLocaleDateString(undefined, {
                month: "short",
                day: "numeric",
              })}
            </p>
          </div>
          <span className="shrink-0 font-mono text-sm font-semibold tabular-nums text-zinc-900">
            {formatCents(expense.amount_cents)}
          </span>
        </li>
      ))}
    </ul>
  );
}
