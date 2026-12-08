"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";

type Relation<T> = T | T[] | null;
type ListingDetail = {
  id: string;
  title: string;
  description: string;
  price: number | string;
  condition: string;
  status: string;
  image_url: string | null;
  categories: Relation<{ name: string }>;
  profiles: Relation<{ display_name: string; contact_info: string }>;
};

function relation<T>(value: Relation<T>): T | null {
  return Array.isArray(value) ? value[0] ?? null : value as T | null;
}

function formatPrice(value: number | string) {
  return new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD", maximumFractionDigits: 2 }).format(Number(value));
}

function ListingDetailSkeleton() {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-8 sm:px-8">
      <div className="h-5 w-32 animate-pulse rounded bg-sky-100" />
      <div className="mt-6 grid gap-8 md:grid-cols-2">
        <div className="aspect-square animate-pulse rounded-md bg-sky-50" />
        <div className="h-72 animate-pulse rounded-md bg-sky-50" />
      </div>
    </main>
  );
}

function ListingDetailContent() {
  const { id } = useParams<{ id: string }>();
  const [listing, setListing] = useState<ListingDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/listings/${encodeURIComponent(id)}`, { signal: controller.signal })
      .then(async (response) => {
        const data = (await response.json()) as { listing?: ListingDetail; error?: string };
        if (!response.ok || !data.listing) throw new Error(data.error ?? "Could not load listing.");
        setListing(data.listing);
      })
      .catch((reason: unknown) => {
        if (reason instanceof DOMException && reason.name === "AbortError") return;
        setError(reason instanceof Error ? reason.message : "Could not load listing.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [id]);

  if (loading) return <ListingDetailSkeleton />;

  if (error || !listing) {
    return <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-8 sm:px-8"><Link href="/" className="text-sm font-medium text-sky-700 hover:text-sky-800">← Browse listings</Link><p role="alert" className="mt-8 rounded-md border border-sky-100 bg-white px-5 py-12 text-center text-sm text-slate-600">{error || "Listing not found."}</p></main>;
  }

  const category = relation(listing.categories);
  const seller = relation(listing.profiles);

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-8 sm:px-8 lg:py-10">
      <Link href="/" className="inline-flex items-center gap-2 text-sm font-medium text-sky-700 transition hover:text-sky-900">← Browse listings</Link>
      <article className="mt-6 grid gap-8 md:grid-cols-2 md:gap-10 lg:gap-14">
        <div
          role="img"
          aria-label={listing.image_url ? listing.title : "No item image"}
          className="aspect-square overflow-hidden rounded-md bg-sky-50 bg-cover bg-center"
          style={listing.image_url ? { backgroundImage: `url(${JSON.stringify(listing.image_url).slice(1, -1)})` } : undefined}
        >
          {!listing.image_url && <div className="flex h-full items-center justify-center text-sky-300"><svg aria-hidden="true" viewBox="0 0 48 48" fill="none" className="h-14 w-14"><rect x="6" y="8" width="36" height="32" rx="3" stroke="currentColor" strokeWidth="1.5"/><circle cx="17" cy="19" r="3" stroke="currentColor" strokeWidth="1.5"/><path d="m9 35 10-10 7 7 5-5 8 8" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"/></svg></div>}
        </div>

        <div className="flex flex-col">
          <div className="flex items-start justify-between gap-4 border-b border-sky-100 pb-5">
            <div>
              <p className="text-sm text-slate-500">{category?.name ?? "Other"} <span aria-hidden="true">·</span> <span className="capitalize">{listing.condition.replaceAll("_", " ")}</span></p>
              <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">{listing.title}</h1>
            </div>
            {listing.status === "sold" && <span className="shrink-0 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-500">Sold</span>}
          </div>

          <p className="mt-5 text-2xl font-semibold tracking-tight text-sky-800">{formatPrice(listing.price)}</p>
          <section className="mt-8">
            <h2 className="text-sm font-semibold text-slate-800">Description</h2>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-600">{listing.description}</p>
          </section>

          {seller && (seller.display_name || seller.contact_info) && (
            <section className="mt-8 border-t border-sky-100 pt-5">
              <h2 className="text-sm font-semibold text-slate-800">Seller</h2>
              {seller.display_name && <p className="mt-2 text-sm text-slate-600">{seller.display_name}</p>}
              {seller.contact_info && <p className="mt-1 break-words text-sm text-sky-800">{seller.contact_info}</p>}
            </section>
          )}
        </div>
      </article>
    </main>
  );
}

export default function ListingDetailPage() {
  return (
    <Suspense fallback={<ListingDetailSkeleton />}>
      <ListingDetailContent />
    </Suspense>
  );
}