import { ListingForm } from "@/components/listing-form";

type PageProps = { params: Promise<{ id: string }> };

export default async function EditListingPage({ params }: PageProps) {
  const { id } = await params;
  return (
    <main className="mx-auto flex w-full max-w-7xl flex-1 justify-center px-5 py-8 sm:px-8 sm:py-10">
      <ListingForm mode="edit" listingId={id} />
    </main>
  );
}
