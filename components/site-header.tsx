"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

export function SiteHeader() {
  const [signedIn, setSignedIn] = useState<boolean | null>(null);

  useEffect(() => {
    const supabase = createClient();
    let active = true;
    supabase.auth.getUser().then(({ data }) => {
      if (active) setSignedIn(Boolean(data.user));
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSignedIn(Boolean(session));
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  return (
    <header className="border-b border-sky-100 bg-white">
      <div className="mx-auto flex h-[68px] max-w-7xl items-center justify-between px-5 sm:px-8">
        <Link
          href="/"
          className="flex items-center gap-2.5 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-sky-300"
        >
          <span
            aria-hidden="true"
            className="flex h-8 w-8 items-center justify-center rounded-md bg-sky-600 text-base font-semibold text-white"
          >
            C
          </span>
          <span className="text-[17px] font-semibold tracking-tight text-slate-900">
            CampusLoop
          </span>
        </Link>
        <nav
          aria-label="Main navigation"
          className="flex items-center gap-1 sm:gap-5"
        >
          <Link
            href="/"
            className="hidden rounded-md px-3 py-2 text-sm font-medium text-sky-800 transition hover:bg-sky-50 sm:inline-flex"
          >
            Browse
          </Link>
          <Link
            href="/listings/new"
            className="rounded-md bg-sky-600 px-2.5 py-2 text-sm font-medium text-white transition hover:bg-sky-700 sm:px-4"
          >
            <span className="sm:hidden">Sell</span>
            <span className="hidden sm:inline">Sell an item</span>
          </Link>
          {signedIn === true && (
            <Link
              href="/my-listings"
              className="rounded-md px-1.5 py-2 text-sm font-medium text-slate-600 transition hover:text-sky-800 sm:px-2"
            >
              <span className="sm:hidden">My items</span>
              <span className="hidden sm:inline">My listings</span>
            </Link>
          )}
          {signedIn === false && (
            <Link
              href="/login"
              className="rounded-md px-1.5 py-2 text-sm font-medium text-slate-600 transition hover:text-sky-800 sm:px-2"
            >
              Sign in
            </Link>
          )}
          {signedIn === true && (
            <Link
              href="/logout"
              className="rounded-md px-1.5 py-2 text-sm font-medium text-slate-600 transition hover:text-sky-800 sm:px-2"
            >
              Sign out
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
