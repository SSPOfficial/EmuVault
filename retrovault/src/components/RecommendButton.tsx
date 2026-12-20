"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { setRecommendation } from "@/lib/recommendations/actions";

type Props = { releaseId: number; initialRecommended: boolean; initialCount: number; signedIn: boolean; label?: string; showCount?: boolean };

export default function RecommendButton({ releaseId, initialRecommended, initialCount, signedIn, label, showCount = true }: Props) {
  const router = useRouter();
  const [recommended, setRecommended] = useState(initialRecommended);
  const [count, setCount] = useState(initialCount);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (!signedIn) {
    return <Link href="/login" className="text-sm underline">Sign in to recommend{label ? ` ${label}` : ""}</Link>;
  }

  function toggle() {
    setError(null);
    startTransition(async () => {
      const result = await setRecommendation(releaseId, !recommended);
      if (result.ok) {
        setRecommended(result.recommended);
        setCount(result.releaseCount);
        router.refresh();
      } else {
        setError(result.error);
      }
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <button type="button" onClick={toggle} disabled={pending} aria-pressed={recommended}
        className={`rounded-md border px-3 py-1.5 text-sm font-semibold transition-colors disabled:opacity-60 ${
          recommended ? "border-vault-accent bg-vault-accent text-black" : "border-vault-line hover:bg-vault-card"}`}>
        {recommended ? "Recommended ✓" : "Recommend"}{label ? <span className="sr-only"> {label}</span> : null}
      </button>
      {showCount && <span aria-live="polite" className="text-sm text-vault-muted">{count} on this version</span>}
      {error && <span role="alert" className="text-sm text-red-300">{error}</span>}
    </div>
  );
}
