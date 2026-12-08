// Author: Louis Lei (Xiongxian Lei) - Auth & Listings Browse UI
"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { ListingCard, type BrowseListing } from "@/components/listing-card";

type Category = { id: string; name: string };
type ListingResponse = { listings: BrowseListing[]; page: number; pageSize: number; total: number };

const emptyFilters = { q: "", categoryId: "", minPrice: "", maxPrice: "" };

export default function Home() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [filters, setFilters] = useState(emptyFilters);
  const [appliedFilters, setAppliedFilters] = useState(emptyFilters);
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<ListingResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/categories", { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load categories.");
        const data = (await response.json()) as { categories: Category[] };
        setCategories(data.categories);
      })
      .catch((reason: unknown) => {
        if (reason instanceof DOMException && reason.name === "AbortError") return;
        setError("Could not load categories.");
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ page: String(page), pageSize: "12" });
    if (appliedFilters.q) params.set("q", appliedFilters.q);
    if (appliedFilters.categoryId) params.set("categoryId", appliedFilters.categoryId);
    if (appliedFilters.minPrice) params.set("minPrice", appliedFilters.minPrice);
    if (appliedFilters.maxPrice) params.set("maxPrice", appliedFilters.maxPrice);

    fetch(`/api/listings?${params.toString()}`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load listings.");
        setResult((await response.json()) as ListingResponse);
        setError("");
      })
      .catch((reason: unknown) => {
        if (reason instanceof DOMException && reason.name === "AbortError") return;
        setError("Could not load listings.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [appliedFilters, page]);

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setPage(1);
    setAppliedFilters({
      q: filters.q.trim(),
      categoryId: filters.categoryId,
      minPrice: filters.minPrice,
      maxPrice: filters.maxPrice,
    });
  }

  function clearFilters() {
    setLoading(true);
    setFilters(emptyFilters);
    setAppliedFilters(emptyFilters);
    setPage(1);
  }

  const totalPages = Math.max(1, Math.ceil((result?.total ?? 0) / 12));

  return (
    <main className="mx-auto w-full max-w-7xl flex-1 px-5 py-8 sm:px-8 lg:py-10">
      <div className="mb-7 flex items-end justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">Browse listings</h1>
        <p className="text-sm text-slate-500">{result?.total ?? 0} items</p>
      </div>

      <div className="grid gap-8 lg:grid-cols-[220px_minmax(0,1fr)]">
        <aside className="h-fit rounded-md border border-sky-100 bg-white p-4 sm:p-5">
          <form className="space-y-5" onSubmit={applyFilters}>
            <div>
              <label htmlFor="search" className="mb-2 block text-sm font-medium text-slate-700">Search</label>
              <div className="relative">
                <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400">
                  <circle cx="8.75" cy="8.75" r="5.75" stroke="currentColor" strokeWidth="1.5" />
                  <path d="m13 13 4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
                <input
                  id="search"
                  value={filters.q}
                  onChange={(event) => setFilters({ ...filters, q: event.target.value })}
                  placeholder="Title or keyword"
                  className="h-10 w-full rounded-md border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-sky-400 focus:ring-2 focus:ring-sky-100"
                />
              </div>
            </div>

            <div>
              <label htmlFor="category" className="mb-2 block text-sm font-medium text-slate-700">Category</label>
              <select
                id="category"
                value={filters.categoryId}
                onChange={(event) => setFilters({ ...filters, categoryId: event.target.value })}
                className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-100"
              >
                <option value="">All categories</option>
                {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
              </select>
            </div>

            <fieldset>
              <legend className="mb-2 text-sm font-medium text-slate-700">Price range</legend>
              <div className="grid grid-cols-2 gap-2">
                <label className="sr-only" htmlFor="min-price">Minimum price</label>
                <input id="min-price" type="number" min="0" step="0.01" value={filters.minPrice} onChange={(event) => setFilters({ ...filters, minPrice: event.target.value })} placeholder="Min" className="h-10 min-w-0 rounded-md border border-slate-200 px-3 text-sm outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-100" />
                <label className="sr-only" htmlFor="max-price">Maximum price</label>
                <input id="max-price" type="number" min="0" step="0.01" value={filters.maxPrice} onChange={(event) => setFilters({ ...filters, maxPrice: event.target.value })} placeholder="Max" className="h-10 min-w-0 rounded-md border border-slate-200 px-3 text-sm outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-100" />
              </div>
            </fieldset>

            <button type="submit" className="h-10 w-full rounded-md bg-sky-600 px-4 text-sm font-medium text-white transition hover:bg-sky-700 focus:outline-none focus:ring-2 focus:ring-sky-300 focus:ring-offset-2">Apply filters</button>
            <button type="button" onClick={clearFilters} className="w-full text-sm font-medium text-slate-500 transition hover:text-sky-700">Clear filters</button>
          </form>
        </aside>

        <section aria-label="Listings" aria-live="polite">
          {error ? (
            <div className="rounded-md border border-sky-100 bg-white px-5 py-12 text-center text-sm text-slate-600">{error}</div>
          ) : loading ? (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }, (_, index) => <div key={index} className="animate-pulse overflow-hidden rounded-md border border-sky-100 bg-white"><div className="aspect-[4/3] bg-sky-50" /><div className="space-y-3 p-4"><div className="h-4 w-2/3 rounded bg-sky-50" /><div className="h-4 w-1/3 rounded bg-sky-50" /></div></div>)}
            </div>
          ) : result?.listings.length ? (
            <>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {result.listings.map((listing) => <ListingCard key={listing.id} listing={listing} />)}
              </div>
              <div className="mt-8 flex items-center justify-between border-t border-sky-100 pt-5">
                <button type="button" disabled={page <= 1} onClick={() => { setLoading(true); setPage(page - 1); }} className="h-9 rounded-md border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 transition hover:border-sky-300 disabled:cursor-not-allowed disabled:opacity-40">Previous</button>
                <span className="text-sm text-slate-500">{page} / {totalPages}</span>
                <button type="button" disabled={page >= totalPages} onClick={() => { setLoading(true); setPage(page + 1); }} className="h-9 rounded-md border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 transition hover:border-sky-300 disabled:cursor-not-allowed disabled:opacity-40">Next</button>
              </div>
            </>
          ) : (
            <div className="rounded-md border border-sky-100 bg-white px-5 py-16 text-center">
              <h2 className="text-base font-medium text-slate-800">No listings found</h2>
              <button type="button" onClick={clearFilters} className="mt-3 text-sm font-medium text-sky-700 hover:text-sky-800">Clear filters</button>
            </div>
          )}
        </section>
      </div>

      <div className="mt-8 text-center lg:hidden">
        <Link href="/listings/new" className="text-sm font-medium text-sky-700">Sell an item</Link>
      </div>
    </main>
  );
}
