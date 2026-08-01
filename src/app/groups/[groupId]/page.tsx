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
import Link from "next/link";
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
    const creditorProfiles = await getProfilesByIds(creditorIds);
    creditorReadyByUserId = Object.fromEntries(
      creditorIds.map((creditorId) => [
        creditorId,
        creditorProfiles.get(creditorId)?.connect_onboarding_complete ?? false,
      ])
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
        <div className="flex min-w-0 items-center gap-3">
          <Link
            href="/groups"
            className="shrink-0 text-sm text-zinc-500 transition-colors hover:text-zinc-700"
          >
            ← Groups
          </Link>
          <Profile />
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <AddExpenseButton groupId={group.id} />
          <InviteButton groupId={group.id} />
        </div>
      </header>

      <section className="flex min-h-0 flex-1 flex-col gap-4">
        <div className="rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5">
          <div className="flex min-w-0 items-start justify-between gap-3">
            <div className="min-w-0">
              <h1 className="truncate text-2xl font-semibold text-zinc-900">
                {group.name}
              </h1>
              <p className="mt-1 text-sm text-zinc-500">
                {group.role === "owner" ? "You own this group" : "Member"}
              </p>
            </div>
            <span className="shrink-0 rounded-full bg-zinc-100 px-3 py-1 text-xs font-medium capitalize text-zinc-700">
              {group.role}
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5">
          <h2 className="text-base font-semibold text-zinc-900">
            Upcoming payments
          </h2>
          <div className="mt-3">
            <UpcomingPayments
              groupId={group.id}
              debts={upcomingPayments}
              currentUserId={userId}
              paymentMethodReady={paymentMethodReady}
              creditorReadyByUserId={creditorReadyByUserId}
            />
          </div>
        </div>

        <div className="rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5">
          <h2 className="text-base font-semibold text-zinc-900">Expenses</h2>
          <div className="mt-3">
            <ExpenseList expenses={expenses} currentUserId={userId} />
          </div>
        </div>
      </section>
    </PageShell>
  );
}
