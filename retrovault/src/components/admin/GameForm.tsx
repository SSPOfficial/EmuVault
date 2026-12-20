"use client";

import Link from "next/link";
import { useActionState, useState, useTransition } from "react";
import { checkDuplicates, saveGame, type AdminState, type Duplicate } from "@/lib/admin/actions";
import type { GameFormValues } from "@/lib/admin/schema";

type Option = { slug: string; name: string };
type Props = { genres: Option[]; platforms: Option[]; initial?: GameFormValues; gameId?: number };
type Rel = NonNullable<GameFormValues["releases"]>[number];
type Med = NonNullable<GameFormValues["media"]>[number];

const input = "w-full rounded-md border border-vault-line bg-vault-card px-2 py-1.5 text-sm";
const TRI = ["unknown", "yes", "no"] as const;

export default function GameForm({ genres, platforms, initial, gameId }: Props) {
  const [state, formAction, pending] = useActionState<AdminState, FormData>(saveGame, {});
  const [v, setV] = useState<GameFormValues>({ status: "draft", ...initial, title: initial?.title ?? "" });
  const [releases, setReleases] = useState<Rel[]>((initial?.releases as Rel[]) ?? []);
  const [media, setMedia] = useState<Med[]>((initial?.media as Med[]) ?? []);
  const [genreSel, setGenreSel] = useState<string[]>(initial?.genres ?? []);
  const [tagText, setTagText] = useState((initial?.tags ?? []).join(", "));
  const [dupes, setDupes] = useState<Duplicate[] | null>(null);
  const [checking, startCheck] = useTransition();

  const set = <K extends keyof GameFormValues>(k: K, val: GameFormValues[K]) => setV((p) => ({ ...p, [k]: val }));
  const payload = JSON.stringify({ ...v, genres: genreSel, releases, media,
    tags: tagText.split(",").map((t) => t.trim()).filter(Boolean) });
  const shownDupes = state.duplicates ?? dupes;

  const text = (label: string, key: "title" | "developer" | "publisher" | "original_release_date" | "metadata_provider" | "metadata_provider_id", opts: { type?: string; placeholder?: string; required?: boolean } = {}) => (
    <label className="flex flex-col gap-1 text-sm">{label}
      <input type={opts.type ?? "text"} value={(v[key] as string) ?? ""} onChange={(e) => set(key, e.target.value)} placeholder={opts.placeholder} required={opts.required} className={input} />
    </label>
  );
  const tri = (label: string, key: "multiplayer" | "single_player" | "local_coop") => (
    <label className="flex flex-col gap-1 text-sm">{label}
      <select value={v[key] ?? "unknown"} onChange={(e) => set(key, e.target.value as "yes")} className={input}>
        {TRI.map((o) => (<option key={o} value={o}>{o[0].toUpperCase() + o.slice(1)}</option>))}
      </select>
    </label>
  );

  return (
    <form action={formAction} className="grid max-w-4xl gap-6">
      <input type="hidden" name="payload" value={payload} />
      {gameId && <input type="hidden" name="game_id" value={gameId} />}

      <fieldset className="grid gap-3 md:grid-cols-2">
        <legend className="mb-2 text-lg font-bold">Basics</legend>
        {text("Title", "title", { required: true })}
        {text("Original release date (YYYY-MM-DD)", "original_release_date", { placeholder: "Leave blank if unknown" })}
        {text("Developer", "developer")}
        {text("Publisher", "publisher")}
        <label className="flex flex-col gap-1 text-sm md:col-span-2">Description
          <textarea value={v.description ?? ""} onChange={(e) => set("description", e.target.value)} rows={4} className={input} />
        </label>
        <label className="flex flex-col gap-1 text-sm">Alternate titles (one per line)
          <textarea value={(v.alt_titles ?? []).join("\n")} onChange={(e) => set("alt_titles", e.target.value.split("\n"))} rows={3} className={input} />
        </label>
        <label className="flex flex-col gap-1 text-sm">Community tags (comma separated)
          <input value={tagText} onChange={(e) => setTagText(e.target.value)} className={input} />
        </label>
      </fieldset>

      <fieldset>
        <legend className="mb-2 text-lg font-bold">Genres</legend>
        <div className="flex flex-wrap gap-3">
          {genres.map((g) => (
            <label key={g.slug} className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={genreSel.includes(g.slug)} onChange={(e) => setGenreSel(e.target.checked ? [...genreSel, g.slug] : genreSel.filter((x) => x !== g.slug))} />
              {g.name}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <legend className="mb-2 text-lg font-bold">Play details (leave as Unknown if not sure)</legend>
        {tri("Single-player", "single_player")}{tri("Multiplayer", "multiplayer")}{tri("Local co-op", "local_coop")}
        <label className="flex flex-col gap-1 text-sm">Difficulty
          <select value={v.difficulty ?? "unknown"} onChange={(e) => set("difficulty", e.target.value as "easy")} className={input}>
            {["unknown", "easy", "medium", "hard"].map((o) => (<option key={o} value={o}>{o}</option>))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">Session length
          <select value={v.session_length ?? "unknown"} onChange={(e) => set("session_length", e.target.value as "short")} className={input}>
            {["unknown", "short", "medium", "long"].map((o) => (<option key={o} value={o}>{o}</option>))}
          </select>
        </label>
      </fieldset>

      <fieldset>
        <legend className="mb-2 text-lg font-bold">Console versions</legend>
        <p className="mb-2 text-sm text-vault-muted">Recommendations attach to each version. Existing versions are never deleted by editing.</p>
        <ul className="grid gap-3">
          {releases.map((r, i) => (
            <li key={i} className="grid grid-cols-2 gap-2 rounded-lg border border-vault-line p-3 md:grid-cols-6">
              <label className="flex flex-col gap-1 text-sm md:col-span-2">Console
                <select value={r.platform_slug} onChange={(e) => setReleases(releases.map((x, j) => j === i ? { ...x, platform_slug: e.target.value } : x))} className={input}>
                  <option value="">Choose…</option>
                  {platforms.map((p) => (<option key={p.slug} value={p.slug}>{p.name}</option>))}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-sm">Region
                <input value={r.region ?? ""} placeholder="NA, EU, JP, unknown" onChange={(e) => setReleases(releases.map((x, j) => j === i ? { ...x, region: e.target.value } : x))} className={input} />
              </label>
              <label className="flex flex-col gap-1 text-sm">Release date
                <input value={r.release_date ?? ""} placeholder="YYYY-MM-DD" onChange={(e) => setReleases(releases.map((x, j) => j === i ? { ...x, release_date: e.target.value } : x))} className={input} />
              </label>
              <label className="flex flex-col gap-1 text-sm">Type
                <select value={r.release_type ?? "original"} onChange={(e) => setReleases(releases.map((x, j) => j === i ? { ...x, release_type: e.target.value as "port" } : x))} className={input}>
                  {["original", "port", "remaster", "remake", "different_version"].map((o) => (<option key={o} value={o}>{o.replace("_", " ")}</option>))}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-sm">Regional title
                <input value={r.regional_title ?? ""} onChange={(e) => setReleases(releases.map((x, j) => j === i ? { ...x, regional_title: e.target.value } : x))} className={input} />
              </label>
              <button type="button" onClick={() => setReleases(releases.filter((_, j) => j !== i))} className="self-end text-left text-sm text-red-300 underline">Remove from form</button>
            </li>
          ))}
        </ul>
        <button type="button" onClick={() => setReleases([...releases, { platform_slug: "", region: "unknown", release_type: "original" }])} className="mt-2 rounded border border-vault-line px-3 py-1 text-sm">Add console version</button>
      </fieldset>

      <fieldset>
        <legend className="mb-2 text-lg font-bold">Artwork</legend>
        <p className="mb-2 text-sm text-vault-muted">Only add images you have the right to use. Every image needs its source or licence recorded. https links only.</p>
        <ul className="grid gap-3">
          {media.map((m, i) => (
            <li key={i} className="grid grid-cols-2 gap-2 rounded-lg border border-vault-line p-3 md:grid-cols-4">
              <label className="flex flex-col gap-1 text-sm">Type
                <select value={m.kind} onChange={(e) => setMedia(media.map((x, j) => j === i ? { ...x, kind: e.target.value as "cover" } : x))} className={input}>
                  {["cover", "screenshot", "background"].map((o) => (<option key={o} value={o}>{o}</option>))}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-sm md:col-span-3">Image URL (https)
                <input value={m.url} onChange={(e) => setMedia(media.map((x, j) => j === i ? { ...x, url: e.target.value } : x))} className={input} />
              </label>
              <label className="flex flex-col gap-1 text-sm">Provider
                <input value={m.provider ?? ""} placeholder="manual" onChange={(e) => setMedia(media.map((x, j) => j === i ? { ...x, provider: e.target.value } : x))} className={input} />
              </label>
              <label className="flex flex-col gap-1 text-sm md:col-span-2">Attribution / source
                <input value={m.attribution ?? ""} onChange={(e) => setMedia(media.map((x, j) => j === i ? { ...x, attribution: e.target.value } : x))} className={input} />
              </label>
              <label className="flex flex-col gap-1 text-sm">Licence note
                <input value={m.license_note ?? ""} onChange={(e) => setMedia(media.map((x, j) => j === i ? { ...x, license_note: e.target.value } : x))} className={input} />
              </label>
              <button type="button" onClick={() => setMedia(media.filter((_, j) => j !== i))} className="text-left text-sm text-red-300 underline">Remove image</button>
            </li>
          ))}
        </ul>
        <button type="button" onClick={() => setMedia([...media, { kind: "cover", url: "", provider: "manual" }])} className="mt-2 rounded border border-vault-line px-3 py-1 text-sm">Add image</button>
      </fieldset>

      <fieldset className="grid gap-3 md:grid-cols-2">
        <legend className="mb-2 text-lg font-bold">Source (optional)</legend>
        {text("Metadata provider", "metadata_provider", { placeholder: "e.g. screenscraper (Stage 6)" })}
        {text("Provider game ID", "metadata_provider_id")}
      </fieldset>

      <fieldset className="grid gap-3">
        <legend className="mb-2 text-lg font-bold">Publish</legend>
        <div className="flex flex-wrap items-center gap-4 text-sm">
          <label className="flex items-center gap-2">Status
            <select value={v.status} onChange={(e) => set("status", e.target.value as "draft")} className={input + " w-auto"}>
              <option value="draft">Draft (hidden)</option><option value="published">Published</option>
            </select>
          </label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={Boolean(v.featured)} onChange={(e) => set("featured", e.target.checked)} /> Featured on the homepage</label>
        </div>

        {!gameId && (
          <div>
            <button type="button" disabled={checking || v.title.trim().length < 2} onClick={() => startCheck(async () => setDupes(await checkDuplicates(v.title, v.metadata_provider, v.metadata_provider_id)))}
              className="rounded border border-vault-line px-3 py-1 text-sm disabled:opacity-60">{checking ? "Checking…" : "Check for duplicates"}</button>
            {dupes && dupes.length === 0 && <span className="ml-3 text-sm text-emerald-300">No likely duplicates found.</span>}
          </div>
        )}
        {shownDupes && shownDupes.length > 0 && (
          <div role="alert" className="rounded-lg border border-amber-400/60 p-3 text-sm">
            <p className="font-semibold">Possible duplicates. If it's the same game on another console, add a version to the existing entry instead.</p>
            <ul className="mt-2 grid gap-1">
              {shownDupes.map((d) => (
                <li key={d.game_id}><Link className="underline" href={`/admin/games/${d.game_id}/edit`}>{d.title}</Link> ({d.status}; {d.release_year ?? "year unknown"}; {d.platforms.join(", ") || "no versions"}): {d.reason}</li>
              ))}
            </ul>
            {!gameId && <label className="mt-3 flex items-center gap-2"><input type="checkbox" name="confirm_duplicate" /> I've checked: this is a different game</label>}
          </div>
        )}

        <div className="flex items-center gap-4">
          <button type="submit" disabled={pending} className="rounded-md bg-vault-accent px-5 py-2 font-semibold text-black disabled:opacity-60">{pending ? "Saving…" : gameId ? "Save changes" : "Create game"}</button>
          <p role="alert" aria-live="polite" className="text-sm text-red-300">{state.error}</p>
        </div>
      </fieldset>
    </form>
  );
}
