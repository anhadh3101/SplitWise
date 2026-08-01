import { headers } from "next/headers";
import type Stripe from "stripe";
import {
  failSettlementFromPaymentIntent,
  finalizeSettlementFromPaymentIntent,
} from "@/lib/settlements";
import { getStripe } from "@/lib/stripe";
import { syncConnectStatus } from "@/lib/stripe-profile";

export async function POST(req: Request) {
  const body = await req.text();
  const signature = (await headers()).get("stripe-signature");
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!signature || !webhookSecret) {
    return new Response("Missing webhook configuration", { status: 400 });
  }

  let event: Stripe.Event;

  try {
    event = getStripe().webhooks.constructEvent(body, signature, webhookSecret);
  } catch {
    return new Response("Invalid signature", { status: 400 });
  }

  try {
    switch (event.type) {
      case "payment_intent.succeeded":
        await finalizeSettlementFromPaymentIntent(
          event.data.object as Stripe.PaymentIntent
        );
        break;
      case "payment_intent.payment_failed":
        await failSettlementFromPaymentIntent(
          event.data.object as Stripe.PaymentIntent
        );
        break;
      case "account.updated": {
        const account = event.data.object as Stripe.Account;
        const userId = account.metadata?.auth0_user_id;
        if (userId) {
          await syncConnectStatus(userId);
        }
        break;
      }
      default:
        break;
    }
  } catch (error) {
    console.error("Stripe webhook handler error:", error);
    return new Response("Webhook handler failed", { status: 500 });
  }

  return new Response("ok", { status: 200 });
}
