/*
 * Name: Yance
 * Date: December 6, 2026
 * Program: GET /api/admin/users
 *
 * Input: An authenticated administrator request with no body.
 * Processing: The shared role guard checks access before reading profiles in creation order.
 * Output: JSON containing user profiles, or 401, 403, or 500 when access or the query fails.
 * This route provides the administrator-only user view required by the project.
 */

import { getUsers } from "@/lib/api/admin/get-users";

export async function GET() {
  return getUsers();
}
