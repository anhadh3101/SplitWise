import { createAdminClient } from "./supabase/admin";
import { getGroupForUser } from "./groups";

const INVITE_CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const INVITE_CODE_LENGTH = 8;
const INVITE_EXPIRY_DAYS = 7;

function generateInviteCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(INVITE_CODE_LENGTH));
  let code = "";

  for (let i = 0; i < INVITE_CODE_LENGTH; i++) {
    code += INVITE_CODE_CHARS[bytes[i] % INVITE_CODE_CHARS.length];
  }

  return code;
}

function getInviteExpiry(): string {
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + INVITE_EXPIRY_DAYS);
  return expiresAt.toISOString();
}

export async function createGroupInvite(
  groupId: string,
  userId: string
): Promise<{ code: string; expiresAt: string }> {
  const membership = await getGroupForUser(groupId, userId);
  if (!membership) {
    throw new Error("You are not a member of this group.");
  }

  const supabase = createAdminClient();
  const maxAttempts = 5;
  const expiresAt = getInviteExpiry();

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const code = generateInviteCode();

    const { error } = await supabase.from("group_invites").insert({
      group_id: groupId,
      code,
      created_by: userId,
      expires_at: expiresAt,
    });

    if (!error) {
      return { code, expiresAt };
    }

    if (error.code !== "23505") {
      throw error;
    }
  }

  throw new Error("Failed to generate a unique invite code. Please try again.");
}

export type JoinGroupResult =
  | { status: "joined"; groupId: string }
  | { status: "already_member"; groupId: string };

export async function joinGroupByInviteCode(
  userId: string,
  code: string
): Promise<JoinGroupResult> {
  const normalizedCode = code.trim().toUpperCase();
  if (!normalizedCode) {
    throw new Error("Invite code is required.");
  }

  const supabase = createAdminClient();

  const { data: invite, error: inviteError } = await supabase
    .from("group_invites")
    .select("group_id, expires_at")
    .eq("code", normalizedCode)
    .maybeSingle();

  if (inviteError) throw inviteError;
  if (!invite) {
    throw new Error("Invalid invite code.");
  }

  if (new Date(invite.expires_at) < new Date()) {
    throw new Error("This invite code has expired.");
  }

  const existing = await getGroupForUser(invite.group_id, userId);
  if (existing) {
    return { status: "already_member", groupId: invite.group_id };
  }

  const { error: memberError } = await supabase.from("group_members").insert({
    group_id: invite.group_id,
    user_id: userId,
    role: "member",
  });

  if (memberError) throw memberError;

  return { status: "joined", groupId: invite.group_id };
}
