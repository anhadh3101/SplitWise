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
      className="block rounded-2xl border border-zinc-200 bg-white p-4 transition-colors hover:border-zinc-300 hover:bg-zinc-50 sm:p-5"
    >
      <div className="flex min-w-0 items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate text-lg font-semibold text-zinc-900">
            {group.name}
          </h2>
          <p className="mt-1 text-sm text-zinc-500">
            {group.role === "owner" ? "You own this group" : "Member"}
          </p>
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

      <section className="flex min-h-0 flex-1 flex-col gap-3">
        {loadError && (
          <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {loadError}
          </p>
        )}

        {!loadError && groups.length === 0 && (
          <p className="flex flex-1 items-center justify-center px-4 text-center text-base text-zinc-500 sm:text-lg">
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
      </section>
    </PageShell>
  );
}
