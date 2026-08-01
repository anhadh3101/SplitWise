import { AddExpenseButton } from "@/components/add-expense-button";
import { ExpenseList } from "@/components/expense-list";
import { InviteButton } from "@/components/invite-button";
import { Profile } from "@/components/profile";
import { PageShell } from "@/components/page-shell";
import { UpcomingPayments } from "@/components/upcoming-payments";
import { auth0 } from "@/lib/auth0";
import { getGroupBalances, simplifyDebts } from "@/lib/balances";
import { getExpensesForGroup } from "@/lib/expenses";
import { getGroupForUser } from "@/lib/groups";
import { getProfile, getProfilesByIds } from "@/lib/stripe-profile";
import { notFound, redirect } from "next/navigation";

type GroupPageProps = {
  params: Promise<{ groupId: string }>;
};

export default async function GroupPage({ params }: GroupPageProps) {
  const session = await auth0.getSession();
  if (!session?.user) {
    redirect("/auth/login?returnTo=/groups");
  }

  const { groupId } = await params;
  const userId = session.user.sub;

  let group = null;
  let expenses = [];
  let upcomingPayments = [];
  let paymentMethodReady = false;
  let creditorReadyByUserId: Record<string, boolean> = {};
  let paymentMemberNamesByUserId: Record<string, string> = {};
  let payerNamesByUserId: Record<string, string> = {};

  try {
    const [groupResult, expensesResult, balances, currentProfile] =
      await Promise.all([
        getGroupForUser(groupId, userId),
        getExpensesForGroup(groupId),
        getGroupBalances(groupId),
        getProfile(userId),
      ]);

    group = groupResult;
    expenses = expensesResult;
    upcomingPayments = simplifyDebts(balances);
    paymentMethodReady = currentProfile?.payment_method_ready ?? false;

    const creditorIds = [
      ...new Set(
        upcomingPayments
          .filter((debt) => debt.from_user === userId)
          .map((debt) => debt.to_user)
      ),
    ];
    const paymentProfiles = await getProfilesByIds([
      ...new Set(
        upcomingPayments.flatMap((debt) => [debt.from_user, debt.to_user])
      ),
    ]);
    creditorReadyByUserId = Object.fromEntries(
      creditorIds.map((creditorId) => [
        creditorId,
        paymentProfiles.get(creditorId)?.connect_onboarding_complete ?? false,
      ])
    );
    paymentMemberNamesByUserId = Object.fromEntries(
      [...paymentProfiles.entries()].map(([id, profile]) => [id, profile.name])
    );

    const payerProfiles = await getProfilesByIds([
      ...new Set(expenses.map((expense) => expense.paid_by)),
    ]);
    payerNamesByUserId = Object.fromEntries(
      [...payerProfiles.entries()].map(([id, profile]) => [id, profile.name])
    );
  } catch {
    notFound();
  }

  if (!group) {
    notFound();
  }

  return (
    <PageShell>
      <header className="flex shrink-0 min-w-0 items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <Profile />
          <span className="shrink-0 rounded-full bg-zinc-100 px-3 py-1 text-xs font-medium capitalize text-zinc-700">
            {group.role}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <AddExpenseButton groupId={group.id} />
          <InviteButton groupId={group.id} />
        </div>
      </header>

      <section className="flex min-h-0 flex-1 flex-col gap-7 px-1 pt-5 sm:gap-9 sm:pt-8">
        <div>
          <h1 className="truncate text-4xl font-semibold tracking-[-0.04em] text-zinc-900 sm:text-5xl">
            {group.name}
          </h1>
        </div>

        {upcomingPayments.length === 0 ? (
          <div className="flex items-center gap-2.5 border-y border-zinc-200 py-4 text-sm font-medium text-zinc-600">
            <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500" />
            No dues to settle
          </div>
        ) : (
          <div className="border-y border-zinc-200 py-5">
            <h2 className="text-sm font-semibold uppercase tracking-[0.12em] text-zinc-500">
              Payment due
            </h2>
            <div className="mt-3">
              <UpcomingPayments
                groupId={group.id}
                debts={upcomingPayments}
                currentUserId={userId}
                paymentMethodReady={paymentMethodReady}
                creditorReadyByUserId={creditorReadyByUserId}
                memberNamesByUserId={paymentMemberNamesByUserId}
              />
            </div>
          </div>
        )}

        <div>
          <div className="flex items-baseline justify-between border-b border-zinc-200 pb-3">
            <h2 className="text-sm font-semibold uppercase tracking-[0.12em] text-zinc-500">
              Expenses
            </h2>
            <span className="text-xs font-medium tabular-nums text-zinc-400">
              {expenses.length}
            </span>
          </div>
          <div>
            <ExpenseList
              expenses={expenses}
              currentUserId={userId}
              payerNamesByUserId={payerNamesByUserId}
            />
          </div>
        </div>
      </section>
    </PageShell>
  );
}
