import Link from "next/link";
export default function NotFound() {
  return (<section className="py-16 text-center"><h1 className="text-3xl font-bold">Not found</h1>
    <p className="mt-2 text-vault-muted">That page or game doesn't exist.</p>
    <Link href="/" className="mt-4 inline-block underline">Back home</Link></section>);
}
