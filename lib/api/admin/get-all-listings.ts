import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/require-admin";
import type {
  AdminListing,
  ItemCondition,
  ListingStatus,
} from "@/types/database";

type ListingRow = {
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
  updated_at: string;
  categories: { name: string } | { name: string }[] | null;
  profiles:
    | { display_name: string; email: string }
    | { display_name: string; email: string }[]
    | null;
};

function related<T>(value: T | T[] | null): T | null {
  if (Array.isArray(value)) {
    return value[0] ?? null;
  }
  return value;
}

export async function getAllListings() {
  const { supabase, response } = await requireAdmin();
  if (response) {
    return response;
  }

  const { data, error } = await supabase
    .from("listings")
    .select(
      `
      id, seller_id, category_id, title, description, price, condition, status,
      image_url, created_at, updated_at,
      categories ( name ),
      profiles!listings_seller_id_fkey ( display_name, email )
    `,
    )
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json(
      { error: "Could not load listings." },
      { status: 500 },
    );
  }

  const listings: AdminListing[] = ((data ?? []) as ListingRow[]).map((row) => {
    const seller = related(row.profiles);
    const category = related(row.categories);
    return {
      id: row.id,
      seller_id: row.seller_id,
      category_id: row.category_id,
      title: row.title,
      description: row.description,
      price: typeof row.price === "number" ? row.price : Number(row.price),
      condition: row.condition,
      status: row.status,
      image_url: row.image_url,
      created_at: row.created_at,
      updated_at: row.updated_at,
      seller_name: seller?.display_name ?? "Unknown seller",
      seller_email: seller?.email ?? "",
      category_name: category?.name ?? "Uncategorized",
    };
  });

  return NextResponse.json({ listings });
}
