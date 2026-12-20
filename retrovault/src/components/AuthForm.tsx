"use client";

import { useActionState } from "react";
import type { FormState } from "@/lib/auth/actions";

type Props = { action: (prev: FormState, fd: FormData) => Promise<FormState>; mode: "login" | "signup" };

const input =
  "w-full rounded-md border border-vault-line bg-vault-card px-3 py-2 text-vault-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-vault-accent2";

export default function AuthForm({ action, mode }: Props) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form action={formAction} className="mx-auto flex max-w-sm flex-col gap-4">
      {mode === "signup" && (
        <label className="flex flex-col gap-1 text-sm">Username
          <input name="username" required minLength={3} maxLength={24} autoComplete="username" className={input} />
        </label>
      )}
      <label className="flex flex-col gap-1 text-sm">Email
        <input name="email" type="email" required autoComplete="email" className={input} />
      </label>
      <label className="flex flex-col gap-1 text-sm">Password
        <input name="password" type="password" required minLength={mode === "signup" ? 10 : 1}
          autoComplete={mode === "signup" ? "new-password" : "current-password"} className={input} />
      </label>
      <button disabled={pending} type="submit"
        className="rounded-md bg-vault-accent px-4 py-2 font-semibold text-black focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:opacity-60">
        {pending ? "Please wait…" : mode === "login" ? "Sign in" : "Create account"}
      </button>
      <p role="alert" aria-live="polite" className="min-h-5 text-sm text-red-300">{state.error}</p>
      {state.message && <p role="status" className="text-sm text-emerald-300">{state.message}</p>}
    </form>
  );
}
