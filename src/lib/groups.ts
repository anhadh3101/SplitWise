import { createAdminClient } from "./supabase/admin";
import type { Group, GroupWithRole } from "./types/database";

type GroupMemberRow = {
  role: GroupWithRole["role"];
  groups: Group | Group[] | null;
};

export async function getGroupsForUser(userId: string): Promise<GroupWithRole[]> {
  const supabase = createAdminClient();

  const { data, error } = await supabase
    .from("group_members")
    .select("role, groups(id, name, created_by, created_at, updated_at)")
    .eq("user_id", userId)
    .order("joined_at", { ascending: false });

  if (error) throw error;

  return (data as GroupMemberRow[])
    .map((row) => {
      const group = Array.isArray(row.groups) ? row.groups[0] : row.groups;
      if (!group) return null;
      return { ...group, role: row.role };
    })
    .filter((group): group is GroupWithRole => group !== null);
}

export async function getGroupForUser(
  groupId: string,
  userId: string
): Promise<GroupWithRole | null> {
  const supabase = createAdminClient();

  const { data, error } = await supabase
    .from("group_members")
    .select("role, groups(id, name, created_by, created_at, updated_at)")
    .eq("group_id", groupId)
    .eq("user_id", userId)
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;

  const group = Array.isArray(data.groups) ? data.groups[0] : data.groups;
  if (!group) return null;

  return { ...group, role: data.role };
}

export async function createGroup(
  userId: string,
  name: string
): Promise<Group> {
  const supabase = createAdminClient();

  const { data: group, error: groupError } = await supabase
    .from("groups")
    .insert({ name, created_by: userId })
    .select("id, name, created_by, created_at, updated_at")
    .single();

  if (groupError) throw groupError;

  const { error: memberError } = await supabase.from("group_members").insert({
    group_id: group.id,
    user_id: userId,
    role: "owner",
  });

  if (memberError) throw memberError;

  return group;
}
