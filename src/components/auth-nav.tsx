"use client";

import { useUser } from "@auth0/nextjs-auth0/client";

export function AuthNav() {
  const { user, isLoading } = useUser();

  if (isLoading) {
    return (
      <p className="text-sm text-zinc-500 dark:text-zinc-400">Loading...</p>
    );
  }

  if (!user) {
    return (
      <a
        href="/auth/login"
        className="rounded-full bg-foreground px-5 py-2 text-sm font-medium text-background transition-colors hover:bg-[#383838] dark:hover:bg-[#ccc]"
      >
        Log in
      </a>
    );
  }

  return (
    <div className="flex items-center gap-4">
      {user.picture && (
        <img
          src={user.picture}
          alt={user.name ?? "User"}
          className="h-8 w-8 rounded-full"
        />
      )}
      <span className="text-sm text-zinc-700 dark:text-zinc-300">
        {user.name ?? user.email}
      </span>
      <a
        href="/auth/logout"
        className="rounded-full border border-solid border-black/[.08] px-4 py-2 text-sm font-medium transition-colors hover:border-transparent hover:bg-black/[.04] dark:border-white/[.145] dark:hover:bg-[#1a1a1a]"
      >
        Log out
      </a>
    </div>
  );
}
