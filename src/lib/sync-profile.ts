import type { User } from "@auth0/nextjs-auth0/types";
import { createAdminClient } from "./supabase/admin";

export async function syncProfile(user: User) {
  const supabase = createAdminClient();

  const { error } = await supabase.from("profiles").upsert(
    {
      id: user.sub,
      email: user.email ?? null,
      name: user.name ?? user.nickname ?? user.email ?? "Unknown",
      updated_at: new Date().toISOString(),
    },
    { onConflict: "id" }
  );

  if (error) throw error;
}
