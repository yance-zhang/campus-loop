/*
 * Name: Yance
 * Date: December 6, 2026
 * Program: DELETE /api/admin/listings/[id]
 *
 * Input: An authenticated administrator request with a listing UUID in the route.
 * Processing: The shared role guard verifies administrator access before removing the listing.
 * Output: JSON confirming removal, or 401, 403, 404, or 500 when access or the operation fails.
 * Regular users must use the owner-restricted listing endpoint instead.
 */

import { moderateListing } from "@/lib/api/admin/moderate-listing";

type RouteContext = { params: Promise<{ id: string }> };

export async function DELETE(request: Request, context: RouteContext) {
  return moderateListing(request, context);
}
