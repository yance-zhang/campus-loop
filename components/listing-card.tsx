import Link from "next/link";

type Relation<T> = T | T[] | null;

export type BrowseListing = {
  id: string;
  title: string;
  description: string;
  price: number | string;
  condition: string;
  status: string;
  image_url: string | null;
  categories: Relation<{ name: string }>;
};

function relation<T>(value: Relation<T>): T | null {
  return Array.isArray(value) ? value[0] ?? null : value as T | null;
}

function formatPrice(value: number | string) {
  return new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD", maximumFractionDigits: 2 }).format(Number(value));
}

export function ListingCard({ listing }: { listing: BrowseListing }) {
  const category = relation(listing.categories);

  return (
    <Link href={`/listings/${listing.id}`} className="group overflow-hidden rounded-md border border-sky-100 bg-white transition hover:border-sky-300 hover:shadow-[0_8px_24px_rgba(15,75,120,0.08)] focus:outline-none focus:ring-2 focus:ring-sky-300">
      <div
        role="img"
        aria-label={listing.image_url ? listing.title : "No item image"}
        className="aspect-[4/3] bg-sky-50 bg-cover bg-center"
        style={listing.image_url ? { backgroundImage: `url(${JSON.stringify(listing.image_url).slice(1, -1)})` } : undefined}
      >
        {!listing.image_url && <div className="flex h-full items-center justify-center text-sky-300"><svg aria-hidden="true" viewBox="0 0 48 48" fill="none" className="h-10 w-10"><rect x="6" y="8" width="36" height="32" rx="3" stroke="currentColor" strokeWidth="1.5"/><circle cx="17" cy="19" r="3" stroke="currentColor" strokeWidth="1.5"/><path d="m9 35 10-10 7 7 5-5 8 8" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"/></svg></div>}
      </div>
      <div className="p-4">
        <div className="mb-2 flex items-start justify-between gap-3">
          <h2 className="line-clamp-1 text-[15px] font-medium text-slate-900 transition group-hover:text-sky-800">{listing.title}</h2>
          <span className="shrink-0 text-[15px] font-semibold text-slate-900">{formatPrice(listing.price)}</span>
        </div>
        <div className="flex items-center justify-between gap-3 text-xs text-slate-500">
          <span className="truncate">{category?.name ?? "Other"}</span>
          <span className="capitalize">{listing.condition.replaceAll("_", " ")}</span>
        </div>
      </div>
    </Link>
  );
}
