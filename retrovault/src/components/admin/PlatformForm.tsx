"use client";

import { useActionState } from "react";
import { addPlatform, type AdminState } from "@/lib/admin/actions";

const f = "w-full rounded-md border border-vault-line bg-vault-card px-2 py-1.5 text-sm";

export default function PlatformForm() {
  const [state, action, pending] = useActionState<AdminState, FormData>(addPlatform, {});
  return (
    <form action={action} className="grid max-w-xl grid-cols-2 gap-3">
      <label className="flex flex-col gap-1 text-sm">Name<input name="name" required className={f} /></label>
      <label className="flex flex-col gap-1 text-sm">Slug (e.g. saturn-jp)<input name="slug" required pattern="[a-z0-9-]+" className={f} /></label>
      <label className="flex flex-col gap-1 text-sm">Manufacturer<input name="manufacturer" required className={f} /></label>
      <label className="flex flex-col gap-1 text-sm">Category
        <select name="category" className={f}><option>console</option><option>handheld</option><option>computer</option><option>arcade</option></select>
      </label>
      <label className="flex flex-col gap-1 text-sm">Generation (optional)<input name="generation" type="number" min={1} max={12} className={f} /></label>
      <label className="flex flex-col gap-1 text-sm">Release year (optional)<input name="release_year" type="number" min={1950} max={2100} className={f} /></label>
      <div className="col-span-2 flex items-center gap-3">
        <button disabled={pending} className="rounded-md bg-vault-accent px-4 py-1.5 text-sm font-semibold text-black">Add console</button>
        <span role="status" className="text-sm">{state.error ? <span className="text-red-300">{state.error}</span> : state.message}</span>
      </div>
    </form>
  );
}
