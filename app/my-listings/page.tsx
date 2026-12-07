"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { Listing, ListingStatus } from "@/types/database";

type Relation<T> = T | T[] | null;
type OwnedListing = Listing & { categories: Relation<{ name: string }> };
type ListingResponse = {
  listings: OwnedListing[];
  page: number;
  pageSize: number;
  total: number;
};

function relation<T>(value: Relation<T>): T | null {
  return Array.isArray(value) ? (value[0] ?? null) : (value as T | null);
}

function formatPrice(value: number | string) {
  return new Intl.NumberFormat("en-CA", {
    style: "currency",
    currency: "CAD",
    maximumFractionDigits: 2,
  }).format(Number(value));
}

export default function MyListingsPage() {
  const [result, setResult] = useState<ListingResponse | null>(null);
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);
  const [busyId, setBusyId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/listings?mine=true&status=all&page=${page}&pageSize=20`, {
      signal: controller.signal,
    })
      .then(async (response) => {
        const data = (await response.json()) as ListingResponse & {
          error?: string;
        };
        if (!response.ok)
          throw new Error(data.error ?? "Could not load your listings.");
        setResult(data);
        setError("");
      })
      .catch((reason: unknown) => {
        if (reason instanceof DOMException && reason.name === "AbortError")
          return;
        setError(
          reason instanceof Error
            ? reason.message
            : "Could not load your listings.",
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [page, reloadKey]);

  async function updateStatus(listing: OwnedListing, status: ListingStatus) {
    setBusyId(listing.id);
    setError("");
    try {
      const response = await fetch(
        `/api/listings/${encodeURIComponent(listing.id)}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status }),
        },
      );
      const data = (await response.json()) as { error?: string };
      if (!response.ok)
        throw new Error(data.error ?? "Could not update listing.");
      setLoading(true);
      setReloadKey((value) => value + 1);
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Could not update listing.",
      );
    } finally {
      setBusyId("");
    }
  }

  async function deleteListing(listing: OwnedListing) {
    if (!window.confirm(`Delete “${listing.title}”?`)) return;
    setBusyId(listing.id);
    setError("");
    try {
      const response = await fetch(
        `/api/listings/${encodeURIComponent(listing.id)}`,
        { method: "DELETE" },
      );
      const data = (await response.json()) as { error?: string };
      if (!response.ok)
        throw new Error(data.error ?? "Could not delete listing.");
      setLoading(true);
      if (result?.listings.length === 1 && page > 1) setPage(page - 1);
      else setReloadKey((value) => value + 1);
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Could not delete listing.",
      );
    } finally {
      setBusyId("");
    }
  }

  const totalPages = Math.max(1, Math.ceil((result?.total ?? 0) / 20));

  return (
    <main className="mx-auto w-full max-w-7xl flex-1 px-5 py-8 sm:px-8 lg:py-10">
      <div className="mb-7 flex items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
            My listings
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {result?.total ?? 0} items
          </p>
        </div>
        <Link
          href="/listings/new"
          className="inline-flex h-10 items-center rounded-md bg-sky-600 px-4 text-sm font-medium text-white transition hover:bg-sky-700"
        >
          New listing
        </Link>
      </div>

      {error && (
        <p
          role="alert"
          className="mb-5 rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
        >
          {error}
        </p>
      )}

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }, (_, index) => (
            <div
              key={index}
              className="h-28 animate-pulse rounded-md border border-sky-100 bg-white"
            />
          ))}
        </div>
      ) : error && !result ? null : result?.listings.length ? (
        <>
          <section aria-label="My listings" className="space-y-3">
            {result.listings.map((listing) => {
              const category = relation(listing.categories);
              const busy = busyId === listing.id;
              return (
                <article
                  key={listing.id}
                  className="flex flex-col gap-4 rounded-md border border-sky-100 bg-white p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
                >
                  <div className="flex min-w-0 items-center gap-4">
                    <div
                      role="img"
                      aria-label={
                        listing.image_url ? listing.title : "No item image"
                      }
                      className="h-16 w-16 shrink-0 overflow-hidden rounded-md border border-sky-100 bg-sky-50 bg-cover bg-center sm:h-20 sm:w-20"
                      style={
                        listing.image_url
                          ? {
                              backgroundImage: `url(${JSON.stringify(listing.image_url).slice(1, -1)})`,
                            }
                          : undefined
                      }
                    >
                      {!listing.image_url && (
                        <div className="flex h-full items-center justify-center text-sky-300">
                          <svg
                            aria-hidden="true"
                            viewBox="0 0 48 48"
                            fill="none"
                            className="h-7 w-7"
                          >
                            <rect
                              x="6"
                              y="8"
                              width="36"
                              height="32"
                              rx="3"
                              stroke="currentColor"
                              strokeWidth="1.5"
                            />
                            <circle
                              cx="17"
                              cy="19"
                              r="3"
                              stroke="currentColor"
                              strokeWidth="1.5"
                            />
                            <path
                              d="m9 35 10-10 7 7 5-5 8 8"
                              stroke="currentColor"
                              strokeWidth="1.5"
                              strokeLinejoin="round"
                            />
                          </svg>
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <h2 className="truncate text-base font-medium text-slate-900">
                          {listing.title}
                        </h2>
                        <span
                          className={`rounded-md border px-2 py-0.5 text-xs font-medium ${listing.status === "sold" ? "border-slate-200 text-slate-500" : "border-sky-200 bg-sky-50 text-sky-800"}`}
                        >
                          {listing.status === "sold" ? "Sold" : "Available"}
                        </span>
                      </div>
                      <p className="mt-2 line-clamp-1 text-sm text-slate-600">
                        {listing.description}
                      </p>
                      <p className="mt-2 text-xs text-slate-500">
                        {category?.name ?? "Other"}{" "}
                        <span aria-hidden="true">·</span>{" "}
                        <span className="capitalize">
                          {listing.condition.replaceAll("_", " ")}
                        </span>{" "}
                        <span aria-hidden="true">·</span>{" "}
                        {formatPrice(listing.price)}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 border-t border-sky-50 pt-3 sm:border-0 sm:pt-0">
                    <Link
                      href={`/listings/${listing.id}/edit`}
                      className="inline-flex h-9 items-center rounded-md border border-slate-200 px-3 text-sm font-medium text-slate-700 transition hover:border-sky-300 hover:text-sky-800"
                    >
                      Edit
                    </Link>
                    {listing.status === "available" ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void updateStatus(listing, "sold")}
                        className="h-9 rounded-md border border-slate-200 px-3 text-sm font-medium text-slate-700 transition hover:border-sky-300 hover:text-sky-800 disabled:opacity-50"
                      >
                        Mark sold
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void updateStatus(listing, "available")}
                        className="h-9 rounded-md border border-slate-200 px-3 text-sm font-medium text-slate-700 transition hover:border-sky-300 hover:text-sky-800 disabled:opacity-50"
                      >
                        Mark available
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void deleteListing(listing)}
                      className="h-9 rounded-md px-3 text-sm font-medium text-rose-700 transition hover:bg-rose-50 disabled:opacity-50"
                    >
                      Delete
                    </button>
                  </div>
                </article>
              );
            })}
          </section>
          <div className="mt-7 flex items-center justify-between border-t border-sky-100 pt-5">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => {
                setLoading(true);
                setPage(page - 1);
              }}
              className="h-9 rounded-md border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 transition hover:border-sky-300 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Previous
            </button>
            <span className="text-sm text-slate-500">
              {page} / {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => {
                setLoading(true);
                setPage(page + 1);
              }}
              className="h-9 rounded-md border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 transition hover:border-sky-300 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </>
      ) : (
        <div className="rounded-md border border-sky-100 bg-white px-5 py-16 text-center">
          <h2 className="text-base font-medium text-slate-800">
            No listings yet
          </h2>
          <Link
            href="/listings/new"
            className="mt-3 inline-flex text-sm font-medium text-sky-700 hover:text-sky-900"
          >
            Create a listing
          </Link>
        </div>
      )}
    </main>
  );
}
