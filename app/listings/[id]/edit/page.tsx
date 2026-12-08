import { Suspense } from "react";
import { ListingForm } from "@/components/listing-form";

type PageProps = { params: Promise<{ id: string }> };

async function EditListingContent({ params }: PageProps) {
  const { id } = await params;
  return <ListingForm mode="edit" listingId={id} />;
}

export default function EditListingPage({ params }: PageProps) {
  return (
    <main className="mx-auto flex w-full max-w-7xl flex-1 justify-center px-5 py-8 sm:px-8 sm:py-10">
      <Suspense fallback={<div className="w-full max-w-2xl animate-pulse rounded-md border border-sky-100 bg-white p-8 text-sm text-slate-500">Loading listing...</div>}>
        <EditListingContent params={params} />
      </Suspense>
    </main>
  );
}