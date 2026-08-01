"use client";

import { useState } from "react";
import { generateInviteCodeAction } from "@/app/groups/[groupId]/actions";

type InviteButtonProps = {
  groupId: string;
};

function InviteIcon() {
  return (
    <svg
      className="h-4 w-4"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={1.8}
      aria-hidden="true"
    >
      <path strokeLinecap="round" strokeLinejoin="round" d="M15.5 20v-1.25A3.75 3.75 0 0 0 11.75 15h-5A3.75 3.75 0 0 0 3 18.75V20" />
      <circle cx="9.25" cy="7.25" r="3.25" />
      <path strokeLinecap="round" d="M18 8v6m3-3h-6" />
    </svg>
  );
}

export function InviteButton({ groupId }: InviteButtonProps) {
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState<string | null>(null);
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function handleOpen() {
    setOpen(true);
    setPending(true);
    setError(null);
    setCode(null);
    setExpiresAt(null);
    setCopied(false);

    try {
      const result = await generateInviteCodeAction(groupId);
      setCode(result.code);
      setExpiresAt(result.expiresAt);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to generate invite code."
      );
    } finally {
      setPending(false);
    }
  }

  function handleClose() {
    setOpen(false);
    setCode(null);
    setExpiresAt(null);
    setError(null);
    setCopied(false);
  }

  async function handleCopy() {
    if (!code) return;

    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <>
      <button
        type="button"
        onClick={handleOpen}
        aria-label="Invite to group"
        title="Invite to group"
        className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-zinc-200 bg-white text-zinc-700 transition-colors hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900"
      >
        <InviteIcon />
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/20 px-4 pt-20 sm:px-6"
          onClick={handleClose}
        >
          <div
            role="dialog"
            aria-labelledby="invite-dialog-title"
            onClick={(event) => event.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-5 shadow-lg"
          >
            <h2
              id="invite-dialog-title"
              className="text-lg font-semibold text-zinc-900"
            >
              Invite to group
            </h2>
            <p className="mt-2 text-sm text-zinc-500">
              Share this code so others can join as members.
            </p>

            {pending && (
              <p className="mt-6 text-center text-sm text-zinc-500">
                Generating code...
              </p>
            )}

            {error && (
              <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {error}
              </p>
            )}

            {code && !pending && (
              <div className="mt-6 flex flex-col gap-3">
                <div className="rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-4 text-center">
                  <p className="font-mono text-2xl font-semibold tracking-[0.2em] text-zinc-900">
                    {code}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="rounded-full border border-zinc-200 px-4 py-2.5 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-50"
                >
                  {copied ? "Copied!" : "Copy code"}
                </button>
                {expiresAt && (
                  <p className="text-center text-xs text-zinc-500">
                    Expires{" "}
                    {new Date(expiresAt).toLocaleDateString(undefined, {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </p>
                )}
              </div>
            )}

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={handleClose}
                className="rounded-full bg-zinc-900 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-zinc-700"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
