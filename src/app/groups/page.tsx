import { Profile } from "@/components/profile";
import { CreateGroupButton } from "@/components/create-group-button";
import { JoinGroupButton } from "@/components/join-group-button";
import { PageShell } from "@/components/page-shell";
import { auth0 } from "@/lib/auth0";
import { getGroupsForUser } from "@/lib/groups";
import type { GroupWithRole } from "@/lib/types/database";
import Link from "next/link";
import { redirect } from "next/navigation";

function GroupCard({ group }: { group: GroupWithRole }) {
  return (
    <Link
      href={`/groups/${group.id}`}
      className="block rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm transition-[border-color,box-shadow,transform] hover:-translate-y-0.5 hover:border-zinc-300 hover:shadow-md sm:p-5"
    >
      <div className="flex min-w-0 items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate text-lg font-semibold text-zinc-900">
            {group.name}
          </h2>
        </div>
        <span className="shrink-0 rounded-full bg-zinc-100 px-3 py-1 text-xs font-medium capitalize text-zinc-700">
          {group.role}
        </span>
      </div>
    </Link>
  );
}

export default async function GroupsPage() {
  const session = await auth0.getSession();
  if (!session?.user) {
    redirect("/auth/login?returnTo=/groups");
  }

  let groups: GroupWithRole[] = [];
  let loadError: string | null = null;

  try {
    groups = await getGroupsForUser(session.user.sub);
  } catch (err) {
    loadError =
      err instanceof Error ? err.message : "Failed to load your groups.";
  }

  return (
    <PageShell>
      <header className="flex shrink-0 min-w-0 items-center justify-between gap-3">
        <Profile />
        <div className="flex shrink-0 items-center gap-2">
          <JoinGroupButton />
          <CreateGroupButton />
        </div>
      </header>

      <section className="flex min-h-0 flex-1 items-center justify-center py-2 sm:py-6">
        <div className="flex h-[min(32rem,calc(100dvh-8rem))] w-full max-w-2xl flex-col overflow-hidden rounded-[1.75rem] border border-zinc-200 bg-white p-3 shadow-[0_18px_50px_-28px_rgba(24,24,27,0.35)] sm:p-5">
          <div className="flex shrink-0 items-center justify-between px-1 pb-3">
            <div>
              <h1 className="text-lg font-semibold tracking-tight text-zinc-900">
                Groups
              </h1>
            </div>
            {!loadError && groups.length > 0 && (
              <span className="rounded-full bg-zinc-100 px-2.5 py-1 text-xs font-medium text-zinc-600">
                {groups.length}
              </span>
            )}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pr-1">
            {loadError && (
              <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {loadError}
              </p>
            )}

            {!loadError && groups.length === 0 && (
              <p className="flex min-h-40 items-center justify-center px-4 text-center text-base text-zinc-500">
                Create a group to start splitting expenses with friends.
              </p>
            )}

            {groups.length > 0 && (
              <ul className="grid gap-3">
                {groups.map((group) => (
                  <li key={group.id}>
                    <GroupCard group={group} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>
    </PageShell>
  );
}
