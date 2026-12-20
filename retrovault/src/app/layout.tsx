import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import { getCurrentUser } from "@/lib/auth/session";
import { signOut } from "@/lib/auth/actions";
import { visibleNav } from "@/lib/nav";

export const metadata: Metadata = {
  title: "RetroVault: discover retro games",
  description: "Community-recommended retro video games across consoles and handhelds. No ROMs, no downloads.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  return (
    <html lang="en">
      <body>
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:bg-white focus:p-2 focus:text-black">Skip to content</a>
        <header className="border-b border-vault-line">
          <nav aria-label="Main" className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
            <Link href="/" className="text-lg font-extrabold tracking-tight text-vault-accent">RetroVault</Link>
            <ul className="flex flex-wrap gap-4 text-sm text-vault-muted">
              {visibleNav().map((i) => (
                <li key={i.href}><Link className="hover:text-vault-text" href={i.href}>{i.label}</Link></li>
              ))}
            </ul>
            <div className="ml-auto flex items-center gap-3 text-sm">
              {user ? (
                <>
                  <span>{user.username} <span className="text-vault-muted">({user.role})</span></span>
                  <form action={signOut}><button className="rounded border border-vault-line px-3 py-1 hover:bg-vault-card">Sign out</button></form>
                </>
              ) : (
                <>
                  <Link href="/login" className="hover:underline">Sign in</Link>
                  <Link href="/signup" className="rounded bg-vault-accent px-3 py-1 font-semibold text-black">Sign up</Link>
                </>
              )}
            </div>
          </nav>
        </header>
        <main id="main" className="mx-auto max-w-7xl px-4 py-8">{children}</main>
      </body>
    </html>
  );
}
