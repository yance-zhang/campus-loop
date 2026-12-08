"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signOut } from "@/lib/auth/services";

export default function LogoutPage() {
  const router = useRouter();
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    signOut().then(({ error: authError }) => {
      if (!active) return;
      if (authError) {
        setError(authError.message);
      } else {
        router.replace("/");
        router.refresh();
      }
    });
    return () => { active = false; };
  }, [router]);

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-1 items-start justify-center px-5 py-10 sm:items-center sm:px-8 sm:py-16">
      <section className="w-full max-w-md rounded-md border border-sky-100 bg-white p-6 text-center sm:p-8">
        {error ? <><h1 className="text-xl font-semibold text-slate-900">Could not sign out</h1><p role="alert" className="mt-3 text-sm text-slate-600">{error}</p><Link href="/" className="mt-5 inline-flex text-sm font-medium text-sky-700 hover:text-sky-900">Back to browse</Link></> : <p role="status" className="text-sm text-slate-600">Signing out...</p>}
      </section>
    </main>
  );
}
