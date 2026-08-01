import { Auth0Client } from "@auth0/nextjs-auth0/server";
import { NextResponse } from "next/server";
import { syncProfile } from "./sync-profile";

export const auth0 = new Auth0Client({
  async onCallback(error, ctx, session) {
    if (error) {
      return new NextResponse(error.message, { status: 500 });
    }

    if (session?.user) {
      await syncProfile(session.user);
    }

    return NextResponse.redirect(
      new URL(ctx.returnTo || "/groups", ctx.appBaseUrl!).toString()
    );
  },
});
