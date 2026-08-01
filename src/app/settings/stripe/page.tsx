import { ConnectStripeWizard } from "@/components/connect-stripe-wizard";
import { PageShell } from "@/components/page-shell";
import { Profile } from "@/components/profile";
import { auth0 } from "@/lib/auth0";
import { getProfile, syncConnectStatus } from "@/lib/stripe-profile";
import { redirect } from "next/navigation";

type StripeSettingsPageProps = {
  searchParams: Promise<{ connected?: string; refresh?: string }>;
};

export default async function StripeSettingsPage({
  searchParams,
}: StripeSettingsPageProps) {
  const session = await auth0.getSession();
  if (!session?.user) {
    redirect("/auth/login?returnTo=/settings/stripe");
  }

  const params = await searchParams;
  if (params.connected === "1" || params.refresh === "1") {
    await syncConnectStatus(session.user.sub);
  }

  const profile = await getProfile(session.user.sub);

  return (
    <PageShell>
      <header className="flex shrink-0 min-w-0 items-center justify-between gap-3">
        <Profile />
      </header>

      <section className="flex min-h-0 flex-1 flex-col gap-9 px-1 pt-5 sm:pt-8">
        <div>
          <h1 className="text-4xl font-semibold tracking-[-0.04em] text-zinc-900 sm:text-5xl">
            Connect Stripe
          </h1>
        </div>

        <ConnectStripeWizard
          initialConnectComplete={profile?.connect_onboarding_complete ?? false}
          initialPaymentMethodReady={profile?.payment_method_ready ?? false}
        />
      </section>
    </PageShell>
  );
}
