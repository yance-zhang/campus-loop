/*
 * Name: Louis Lei
 * Date: December 7, 2026
 * Program: CampusLoop Main Marketplace & Auth Client Page
 *
 * Input: User interactions including search keywords, category and status filters, pagination controls,
 * sign-in/sign-up credentials, and create/edit/delete listing form submissions.
 * Processing: Initializes a browser Supabase client, listens to auth state changes, loads the signed-in
 * user profile and role, and concurrently fetches categories and filtered listings via REST API endpoints.
 * Handles authenticated POST, PUT, and DELETE requests with loading and error feedback while enforcing
 * owner or administrator UI permissions.
 * Output: Renders a responsive Tailwind CSS marketplace interface with authentication controls, filterable
 * listing cards, create/edit modals, and status/error alerts.
 */

"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";

type ItemCondition = "new" | "like_new" | "good" | "fair";
type ListingStatus = "available" | "sold";
type UserRole = "user" | "admin";

interface Category {
  id: string;
  name: string;
}

interface ListingItem {
  id: string;
  seller_id: string;
  category_id: string;
  title: string;
  description: string;
  price: number | string;
  condition: ItemCondition;
  status: ListingStatus;
  image_url: string | null;
  created_at: string;
  categories?: { name: string } | null;
  profiles?: { display_name: string; contact_info: string } | null;
}

interface ProfileRecord {
  id: string;
  display_name: string;
  email: string;
  contact_info: string;
  role: UserRole;
}

interface ListingFormState {
  title: string;
  description: string;
  price: string;
  categoryId: string;
  condition: ItemCondition;
  status: ListingStatus;
  imageUrl: string;
}

const EMPTY_FORM: ListingFormState = {
  title: "",
  description: "",
  price: "",
  categoryId: "",
  condition: "good",
  status: "available",
  imageUrl: "",
};

export default function HomePage() {
  const supabase = useMemo(() => createClient(), []);

  // Auth and role state
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<ProfileRecord | null>(null);
  const [authMode, setAuthMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [contactInfo, setContactInfo] = useState("");
  const [authLoading, setAuthLoading] = useState(false);

  // Marketplace data, filters, and pagination state
  const [categories, setCategories] = useState<Category[]>([]);
  const [listings, setListings] = useState<ListingItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 9;
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [selectedStatus, setSelectedStatus] = useState<"available" | "sold" | "all">("available");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [loadingData, setLoadingData] = useState(false);

  // Create/Edit modal and mutation state
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formState, setFormState] = useState<ListingFormState>(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [busyListingId, setBusyListingId] = useState<string | null>(null);

  // Feedback banner state
  const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const isAdmin = profile?.role === "admin";

  // Load current user profile from public.profiles
  const loadUserProfile = useCallback(
    async (currentUser: User | null) => {
      if (!currentUser) {
        setProfile(null);
        return;
      }
      const { data, error } = await supabase
        .from("profiles")
        .select("id, display_name, email, contact_info, role")
        .eq("id", currentUser.id)
        .maybeSingle();

      if (!error && data) {
        setProfile(data as ProfileRecord);
      } else {
        setProfile({
          id: currentUser.id,
          display_name: currentUser.email?.split("@")[0] ?? "Student",
          email: currentUser.email ?? "",
          contact_info: "",
          role: "user",
        });
      }
    },
    [supabase]
  );

  // Sync Supabase Auth session on mount and auth events
  useEffect(() => {
    let active = true;

    supabase.auth.getUser().then(({ data }) => {
      if (!active) return;
      const currentUser = data.user ?? null;
      setUser(currentUser);
      void loadUserProfile(currentUser);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      const currentUser = session?.user ?? null;
      setUser(currentUser);
      void loadUserProfile(currentUser);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [supabase, loadUserProfile]);

  // Fetch categories and listings concurrently using Promise.all
  const fetchMarketplaceData = useCallback(async () => {
    setLoadingData(true);
    try {
      const params = new URLSearchParams();
      params.set("page", String(page));
      params.set("pageSize", String(pageSize));
      params.set("status", selectedStatus);
      if (searchQuery.trim()) params.set("q", searchQuery.trim());
      if (selectedCategory) params.set("categoryId", selectedCategory);
      if (minPrice.trim()) params.set("minPrice", minPrice.trim());
      if (maxPrice.trim()) params.set("maxPrice", maxPrice.trim());

      const [categoriesRes, listingsRes] = await Promise.all([
        fetch("/api/categories", { cache: "no-store" }),
        fetch(`/api/listings?${params.toString()}`, { cache: "no-store" }),
      ]);

      const categoriesJson = await categoriesRes.json();
      const listingsJson = await listingsRes.json();

      if (!categoriesRes.ok) {
        throw new Error(categoriesJson.error || "Failed to load categories.");
      }
      if (!listingsRes.ok) {
        throw new Error(listingsJson.error || "Failed to load listings.");
      }

      const nextCategories: Category[] = categoriesJson.categories ?? [];
      setCategories(nextCategories);
      setListings(listingsJson.listings ?? []);
      setTotalCount(Number(listingsJson.total ?? 0));

      setFormState((prev) =>
        prev.categoryId || nextCategories.length === 0
          ? prev
          : { ...prev, categoryId: nextCategories[0].id }
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unexpected error loading data.";
      setBanner({ type: "error", text: message });
    } finally {
      setLoadingData(false);
    }
  }, [page, pageSize, selectedStatus, searchQuery, selectedCategory, minPrice, maxPrice]);

  useEffect(() => {
    void fetchMarketplaceData();
  }, [fetchMarketplaceData]);

  // Handle sign-in or sign-up via Supabase Auth
  async function handleAuthSubmit(e: React.FormEvent) {
    e.preventDefault();
    setAuthLoading(true);
    setBanner(null);

    try {
      if (authMode === "login") {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;
        setBanner({ type: "success", text: "Signed in successfully." });
      } else {
        const { error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              display_name: displayName.trim() || email.trim().split("@")[0],
              contact_info: contactInfo.trim(),
            },
          },
        });
        if (error) throw error;
        setBanner({
          type: "success",
          text: "Account created. Check your email if confirmation is enabled, then sign in.",
        });
        setAuthMode("login");
      }
      setPassword("");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Authentication failed.";
      setBanner({ type: "error", text: message });
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleSignOut() {
    setAuthLoading(true);
    setBanner(null);
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      setProfile(null);
      setBanner({ type: "success", text: "Signed out." });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to sign out.";
      setBanner({ type: "error", text: message });
    } finally {
      setAuthLoading(false);
    }
  }

  // Open create or edit modal
  function openCreateModal() {
    if (!user) {
      setBanner({ type: "error", text: "Please sign in first to create a listing." });
      return;
    }
    setEditingId(null);
    setFormState({
      ...EMPTY_FORM,
      categoryId: categories[0]?.id ?? "",
    });
    setFormOpen(true);
  }

  function openEditModal(item: ListingItem) {
    setEditingId(item.id);
    setFormState({
      title: item.title,
      description: item.description,
      price: String(item.price),
      categoryId: item.category_id,
      condition: item.condition,
      status: item.status,
      imageUrl: item.image_url ?? "",
    });
    setFormOpen(true);
  }

  // Submit POST /api/listings or PUT /api/listings/[id]
  async function handleListingSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!user) {
      setBanner({ type: "error", text: "Sign in required." });
      return;
    }

    const numericPrice = Number(formState.price);
    if (!Number.isFinite(numericPrice) || numericPrice < 0) {
      setBanner({ type: "error", text: "Please enter a valid non-negative price." });
      return;
    }

    setSubmitting(true);
    setBanner(null);

    try {
      const payload = {
        title: formState.title.trim(),
        description: formState.description.trim(),
        price: numericPrice,
        category_id: formState.categoryId,
        condition: formState.condition,
        status: formState.status,
        image_url: formState.imageUrl.trim() || null,
      };

      const endpoint = editingId ? `/api/listings/${editingId}` : "/api/listings";
      const method = editingId ? "PUT" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to save listing.");
      }

      setFormOpen(false);
      setEditingId(null);
      setFormState({ ...EMPTY_FORM, categoryId: categories[0]?.id ?? "" });
      setBanner({
        type: "success",
        text: editingId ? "Listing updated." : "Listing published.",
      });
      await fetchMarketplaceData();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Error saving listing.";
      setBanner({ type: "error", text: message });
    } finally {
      setSubmitting(false);
    }
  }

  // Delete listing via DELETE /api/listings/[id]
  async function handleDeleteListing(listingId: string) {
    if (!user) return;
    setBusyListingId(listingId);
    setBanner(null);

    try {
      const res = await fetch(`/api/listings/${listingId}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to delete listing.");
      }
      setBanner({ type: "success", text: "Listing deleted." });
      await fetchMarketplaceData();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Error deleting listing.";
      setBanner({ type: "error", text: message });
    } finally {
      setBusyListingId(null);
    }
  }

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top navigation and role status */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight text-slate-900">CampusLoop</h1>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                {user ? (isAdmin ? "Admin Access" : "Student User") : "Guest Visitor"}
              </span>
            </div>
            <p className="text-sm text-slate-500">
              {user
                ? `Signed in as ${profile?.display_name ?? user.email} (${profile?.role ?? "user"})`
                : "Browse available campus items or sign in to post and manage listings."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={openCreateModal}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
            >
              + New Listing
            </button>
            {user && (
              <button
                type="button"
                onClick={handleSignOut}
                disabled={authLoading}
                className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
              >
                Sign Out
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6">
        {/* Feedback banner */}
        {banner && (
          <div
            role="alert"
            className={`flex items-center justify-between rounded-lg border px-4 py-3 text-sm ${
              banner.type === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-rose-200 bg-rose-50 text-rose-800"
            }`}
          >
            <span>{banner.text}</span>
            <button
              type="button"
              onClick={() => setBanner(null)}
              className="ml-4 text-xs font-semibold underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Auth panel when signed out */}
        {!user && (
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">
                {authMode === "login" ? "Sign In to Your Account" : "Create a Student Account"}
              </h2>
              <button
                type="button"
                onClick={() => setAuthMode(authMode === "login" ? "signup" : "login")}
                className="text-sm font-medium text-blue-600 hover:underline"
              >
                {authMode === "login" ? "Need an account? Sign Up" : "Have an account? Sign In"}
              </button>
            </div>

            <form onSubmit={handleAuthSubmit} className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {authMode === "signup" && (
                <>
                  <input
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Display name"
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                  <input
                    type="text"
                    value={contactInfo}
                    onChange={(e) => setContactInfo(e.target.value)}
                    placeholder="Contact info (optional)"
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </>
              )}
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email address"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password (min 6 chars)"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                disabled={authLoading}
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {authLoading ? "Working..." : authMode === "login" ? "Sign In" : "Sign Up"}
              </button>
            </form>
          </section>
        )}

        {/* Filter and search controls */}
        <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setPage(1);
                setSearchQuery(e.target.value);
              }}
              placeholder="Search title..."
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <select
              value={selectedCategory}
              onChange={(e) => {
                setPage(1);
                setSelectedCategory(e.target.value);
              }}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="">All Categories</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
            <select
              value={selectedStatus}
              onChange={(e) => {
                setPage(1);
                setSelectedStatus(e.target.value as "available" | "sold" | "all");
              }}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="available">Available</option>
              <option value="sold">Sold</option>
              <option value="all">All Statuses</option>
            </select>
            <input
              type="number"
              min="0"
              step="0.01"
              value={minPrice}
              onChange={(e) => {
                setPage(1);
                setMinPrice(e.target.value);
              }}
              placeholder="Min price ($)"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="number"
              min="0"
              step="0.01"
              value={maxPrice}
              onChange={(e) => {
                setPage(1);
                setMaxPrice(e.target.value);
              }}
              placeholder="Max price ($)"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </section>

        {/* Create / Edit modal */}
        {formOpen && (
          <section className="rounded-xl border border-blue-200 bg-white p-5 shadow-md">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">
                {editingId ? "Edit Listing" : "Create New Listing"}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setFormOpen(false);
                  setEditingId(null);
                }}
                className="text-sm text-slate-500 hover:text-slate-800"
              >
                Cancel
              </button>
            </div>

            <form onSubmit={handleListingSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Title</label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={formState.title}
                  onChange={(e) => setFormState({ ...formState, title: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Price (CAD)</label>
                <input
                  type="number"
                  required
                  min="0"
                  step="0.01"
                  value={formState.price}
                  onChange={(e) => setFormState({ ...formState, price: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Category</label>
                <select
                  required
                  value={formState.categoryId}
                  onChange={(e) => setFormState({ ...formState, categoryId: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Condition</label>
                  <select
                    value={formState.condition}
                    onChange={(e) =>
                      setFormState({ ...formState, condition: e.target.value as ItemCondition })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="new">New</option>
                    <option value="like_new">Like New</option>
                    <option value="good">Good</option>
                    <option value="fair">Fair</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Status</label>
                  <select
                    value={formState.status}
                    onChange={(e) =>
                      setFormState({ ...formState, status: e.target.value as ListingStatus })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="available">Available</option>
                    <option value="sold">Sold</option>
                  </select>
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Image URL (optional)
                </label>
                <input
                  type="url"
                  value={formState.imageUrl}
                  onChange={(e) => setFormState({ ...formState, imageUrl: e.target.value })}
                  placeholder="https://..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-slate-700">Description</label>
                <textarea
                  required
                  rows={3}
                  maxLength={2000}
                  value={formState.description}
                  onChange={(e) => setFormState({ ...formState, description: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="sm:col-span-2 flex justify-end gap-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {submitting ? "Saving..." : editingId ? "Save Changes" : "Publish Listing"}
                </button>
              </div>
            </form>
          </section>
        )}

        {/* Listings grid */}
        <section>
          <div className="mb-3 flex items-center justify-between text-sm text-slate-600">
            <span>{loadingData ? "Loading listings..." : `${totalCount} listing(s) found`}</span>
            <span>
              Page {page} of {totalPages}
            </span>
          </div>

          {listings.length === 0 && !loadingData ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
              No listings match the current filters.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {listings.map((item) => {
                const canManage = Boolean(user && (user.id === item.seller_id || isAdmin));
                return (
                  <article
                    key={item.id}
                    className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-base font-semibold text-slate-900">{item.title}</h3>
                        <span className="shrink-0 rounded-md bg-slate-100 px-2 py-1 text-sm font-bold text-slate-900">
                          ${Number(item.price).toFixed(2)}
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-1.5 text-xs">
                        <span className="rounded bg-blue-50 px-2 py-0.5 font-medium text-blue-700">
                          {item.categories?.name ?? "Category"}
                        </span>
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-slate-600">
                          {item.condition.replace("_", " ")}
                        </span>
                        <span
                          className={`rounded px-2 py-0.5 font-medium ${
                            item.status === "available"
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-amber-50 text-amber-700"
                          }`}
                        >
                          {item.status}
                        </span>
                      </div>

                      <p className="line-clamp-3 text-sm text-slate-600">{item.description}</p>
                    </div>

                    <div className="mt-4 border-t border-slate-100 pt-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs text-slate-400">
                          {new Date(item.created_at).toLocaleDateString()}
                        </span>

                        {canManage ? (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openEditModal(item)}
                              className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              disabled={busyListingId === item.id}
                              onClick={() => handleDeleteListing(item.id)}
                              className="rounded-md bg-rose-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-rose-700 disabled:opacity-50"
                            >
                              {busyListingId === item.id ? "Deleting..." : "Delete"}
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">View only</span>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* Pagination bar */}
          <div className="mt-6 flex items-center justify-center gap-3">
            <button
              type="button"
              disabled={page <= 1 || loadingData}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= totalPages || loadingData}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}