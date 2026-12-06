/*
 * Name: Yance
 * Date: December 6, 2026
 * Program: GET /api/admin/listings
 *
 * Input: An authenticated administrator request with no body.
 * Processing: The shared role guard checks access before loading all listings and related seller and category details.
 * Output: JSON containing listings, or 401, 403, or 500 when access or the query fails.
 * This route supports a simple administrator listing review page.
 */

import { getAllListings } from "@/lib/api/admin/get-all-listings";

export async function GET() {
  return getAllListings();
}
