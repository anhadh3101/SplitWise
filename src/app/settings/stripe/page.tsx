import { ConnectStripeWizard } from "@/components/connect-stripe-wizard";
import { PageShell } from "@/components/page-shell";
import { Profile } from "@/components/profile";
import { auth0 } from "@/lib/auth0";
import { getProfile, syncConnectStatus } from "@/lib/stripe-profile";
import Link from "next/link";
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
        <div className="flex min-w-0 items-center gap-3">
          <Link
            href="/groups"
            className="shrink-0 text-sm text-zinc-500 transition-colors hover:text-zinc-700"
          >
            ← Groups
          </Link>
          <Profile />
        </div>
      </header>

      <section className="flex min-h-0 flex-1 flex-col gap-4">
        <div className="rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5">
          <h1 className="text-2xl font-semibold text-zinc-900">Connect Stripe</h1>
          <p className="mt-1 text-sm text-zinc-500">
            Set up payouts and save a payment method to settle debts in your
            groups.
          </p>
        </div>

        <ConnectStripeWizard
          initialConnectComplete={profile?.connect_onboarding_complete ?? false}
          initialPaymentMethodReady={profile?.payment_method_ready ?? false}
        />
      </section>
    </PageShell>
  );
}
