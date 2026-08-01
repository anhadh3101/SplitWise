import { formatMemberLabel } from "@/lib/members";
import { formatCents } from "@/lib/money";
import type { Expense } from "@/lib/types/database";

type ExpenseListProps = {
  expenses: Expense[];
  currentUserId: string;
};

export function ExpenseList({ expenses, currentUserId }: ExpenseListProps) {
  if (expenses.length === 0) {
    return (
      <p className="text-sm text-zinc-500">
        No expenses yet. Add one to start splitting.
      </p>
    );
  }

  return (
    <ul className="flex flex-col gap-2">
      {expenses.map((expense) => (
        <li
          key={expense.id}
          className="flex items-center justify-between gap-3 rounded-xl border border-zinc-100 bg-zinc-50 px-4 py-3"
        >
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-zinc-900">
              {expense.description}
            </p>
            <p className="mt-0.5 text-xs text-zinc-500">
              Paid by {formatMemberLabel(expense.paid_by, currentUserId)} ·{" "}
              {new Date(expense.created_at).toLocaleDateString(undefined, {
                month: "short",
                day: "numeric",
              })}
            </p>
          </div>
          <span className="shrink-0 text-sm font-semibold text-zinc-900">
            {formatCents(expense.amount_cents)}
          </span>
        </li>
      ))}
    </ul>
  );
}
