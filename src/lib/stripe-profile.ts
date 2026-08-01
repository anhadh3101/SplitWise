import { createAdminClient } from "./supabase/admin";
import { getStripe } from "./stripe";
import type { Profile } from "./types/database";

function getAppBaseUrl(): string {
  return (
    process.env.APP_BASE_URL ??
    process.env.AUTH0_BASE_URL ??
    "http://localhost:3000"
  );
}

export function getStripeReturnUrl(): string {
  return `${getAppBaseUrl()}/settings/stripe`;
}

export async function getProfile(userId: string): Promise<Profile | null> {
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("profiles")
    .select(
      "id, email, name, stripe_customer_id, default_payment_method_id, stripe_account_id, connect_onboarding_complete, payment_method_ready"
    )
    .eq("id", userId)
    .single();

  if (error) return null;
  return data;
}

export async function ensureStripeCustomer(
  userId: string,
  email?: string | null
): Promise<string> {
  const profile = await getProfile(userId);
  if (profile?.stripe_customer_id) {
    return profile.stripe_customer_id;
  }

  const customer = await getStripe().customers.create({
    email: email ?? undefined,
    metadata: { auth0_user_id: userId },
  });

  const supabase = createAdminClient();
  const { error } = await supabase
    .from("profiles")
    .update({ stripe_customer_id: customer.id })
    .eq("id", userId);

  if (error) throw error;
  return customer.id;
}

export async function ensureConnectAccount(
  userId: string,
  email?: string | null
): Promise<string> {
  const profile = await getProfile(userId);
  if (profile?.stripe_account_id) {
    return profile.stripe_account_id;
  }

  const account = await getStripe().accounts.create({
    type: "express",
    country: "US",
    email: email ?? undefined,
    capabilities: {
      transfers: { requested: true },
    },
    metadata: { auth0_user_id: userId },
  });

  const supabase = createAdminClient();
  const { error } = await supabase
    .from("profiles")
    .update({ stripe_account_id: account.id })
    .eq("id", userId);

  if (error) throw error;
  return account.id;
}

export async function getProfilesByIds(
  userIds: string[]
): Promise<Map<string, Profile>> {
  if (userIds.length === 0) {
    return new Map();
  }

  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("profiles")
    .select(
      "id, email, name, stripe_customer_id, default_payment_method_id, stripe_account_id, connect_onboarding_complete, payment_method_ready"
    )
    .in("id", userIds);

  if (error) throw error;

  return new Map((data ?? []).map((profile) => [profile.id, profile]));
}

export async function syncConnectStatus(userId: string): Promise<boolean> {
  const profile = await getProfile(userId);
  if (!profile?.stripe_account_id) {
    return false;
  }

  const account = await getStripe().accounts.retrieve(profile.stripe_account_id);
  const transfersActive = account.capabilities?.transfers === "active";

  if (transfersActive && !profile.connect_onboarding_complete) {
    const supabase = createAdminClient();
    const { error } = await supabase
      .from("profiles")
      .update({ connect_onboarding_complete: true })
      .eq("id", userId);

    if (error) throw error;
  }

  return transfersActive;
}
