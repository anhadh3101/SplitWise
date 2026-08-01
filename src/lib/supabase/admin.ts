import { createClient } from "@supabase/supabase-js";

export function createAdminClient() {
  return createClient(
    process.env.SUPABASE_PROJECT_URL!,
    process.env.SUPABASE_PUBLISHABLE_KEY!
  );
}
