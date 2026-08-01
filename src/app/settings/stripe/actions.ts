"use server";

import { auth0 } from "@/lib/auth0";
import {
  ensureConnectAccount,
  ensureStripeCustomer,
  getProfile,
  getStripeReturnUrl,
  syncConnectStatus,
} from "@/lib/stripe-profile";
import { getStripe } from "@/lib/stripe";
import { createAdminClient } from "@/lib/supabase/admin";

export async function createConnectOnboardingLinkAction() {
  const session = await auth0.getSession();
  if (!session?.user) {
    throw new Error("You must be signed in.");
  }

  const accountId = await ensureConnectAccount(
    session.user.sub,
    session.user.email
  );

  const returnUrl = getStripeReturnUrl();
  const link = await getStripe().accountLinks.create({
    account: accountId,
    type: "account_onboarding",
    return_url: `${returnUrl}?connected=1`,
    refresh_url: `${returnUrl}?refresh=1`,
  });

  return { url: link.url };
}

export async function syncConnectStatusAction() {
  const session = await auth0.getSession();
  if (!session?.user) {
    throw new Error("You must be signed in.");
  }

  const ready = await syncConnectStatus(session.user.sub);
  return { ready };
}

export async function createSetupIntentAction() {
  const session = await auth0.getSession();
  if (!session?.user) {
    throw new Error("You must be signed in.");
  }

  const customerId = await ensureStripeCustomer(
    session.user.sub,
    session.user.email
  );

  const setupIntent = await getStripe().setupIntents.create({
    customer: customerId,
    usage: "off_session",
  });

  if (!setupIntent.client_secret) {
    throw new Error("Failed to create setup intent.");
  }

  return { clientSecret: setupIntent.client_secret };
}

export async function savePaymentMethodAction(paymentMethodId: string) {
  const session = await auth0.getSession();
  if (!session?.user) {
    throw new Error("You must be signed in.");
  }

  const profile = await getProfile(session.user.sub);
  if (!profile?.stripe_customer_id) {
    throw new Error("No Stripe customer found. Try again.");
  }

  await getStripe().customers.update(profile.stripe_customer_id, {
    invoice_settings: { default_payment_method: paymentMethodId },
  });

  const supabase = createAdminClient();
  const { error } = await supabase
    .from("profiles")
    .update({
      default_payment_method_id: paymentMethodId,
      payment_method_ready: true,
    })
    .eq("id", session.user.sub);

  if (error) throw error;
}

export async function getStripeSetupStatusAction() {
  const session = await auth0.getSession();
  if (!session?.user) {
    throw new Error("You must be signed in.");
  }

  const profile = await getProfile(session.user.sub);
  return {
    connectOnboardingComplete: profile?.connect_onboarding_complete ?? false,
    paymentMethodReady: profile?.payment_method_ready ?? false,
  };
}
