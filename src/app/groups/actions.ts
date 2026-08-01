"use server";

import { revalidatePath } from "next/cache";
import { auth0 } from "@/lib/auth0";
import { createGroup } from "@/lib/groups";
import { joinGroupByInviteCode } from "@/lib/invites";

export async function createGroupAction(name: string) {
  const session = await auth0.getSession();
  if (!session?.user) {
    throw new Error("You must be signed in to create a group.");
  }

  const trimmed = name.trim();
  if (!trimmed) {
    throw new Error("Group name is required.");
  }

  await createGroup(session.user.sub, trimmed);
  revalidatePath("/groups");
}

export async function joinGroupAction(code: string) {
  const session = await auth0.getSession();
  if (!session?.user) {
    throw new Error("You must be signed in to join a group.");
  }

  const result = await joinGroupByInviteCode(session.user.sub, code);
  revalidatePath("/groups");
  return result;
}
