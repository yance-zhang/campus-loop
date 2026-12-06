/*
 * Name: Yance
 * Date: December 6, 2026
 * Program: CampusLoop listing request validation
 *
 * Input: Unknown JSON values submitted to listing endpoints.
 * Processing: These functions trim text, check lengths, validate numeric and enum fields, and keep only supported listing fields.
 * Output: A typed listing payload or a short validation error for the API response.
 * Keeping validation in one module makes create and update requests follow the database rules.
 */

import type { ItemCondition, ListingStatus } from "@/types/database";

const conditions: ItemCondition[] = ["new", "like_new", "good", "fair"];
const statuses: ListingStatus[] = ["available", "sold"];
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export type ListingInput = {
  category_id: string;
  title: string;
  description: string;
  price: number;
  condition: ItemCondition;
  image_url: string | null;
};

export type ListingUpdate = Partial<ListingInput> & { status?: ListingStatus };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isUuid(value: string) {
  return uuidPattern.test(value);
}

function parseField(
  key: keyof ListingInput,
  value: unknown,
): { value: ListingInput[keyof ListingInput] } | { error: string } {
  if (key === "title" || key === "description") {
    if (typeof value !== "string") return { error: `${key} must be text.` };
    const text = value.trim();
    const max = key === "title" ? 120 : 2000;
    if (text.length < 1 || text.length > max) {
      return { error: `${key} must be between 1 and ${max} characters.` };
    }
    return { value: text };
  }

  if (key === "category_id") {
    if (typeof value !== "string" || !isUuid(value)) return { error: "category_id must be a valid id." };
    return { value };
  }

  if (key === "price") {
    if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > 99999999.99) {
      return { error: "price must be a non-negative number." };
    }
    return { value };
  }

  if (key === "condition") {
    if (typeof value !== "string" || !conditions.includes(value as ItemCondition)) {
      return { error: "condition is invalid." };
    }
    return { value: value as ItemCondition };
  }

  if (value === null || value === "") return { value: null };
  if (typeof value !== "string" || value.length > 2048) return { error: "image_url is invalid." };
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && url.protocol !== "http:") return { error: "image_url is invalid." };
    return { value: url.toString() };
  } catch {
    return { error: "image_url is invalid." };
  }
}

export function parseListing(body: unknown): { data: ListingInput } | { error: string } {
  if (!isRecord(body)) return { error: "A JSON object is required." };
  const keys: (keyof ListingInput)[] = ["category_id", "title", "description", "price", "condition", "image_url"];
  const result: Partial<ListingInput> = {};

  for (const key of keys) {
    const parsed = parseField(key, body[key]);
    if ("error" in parsed) return parsed;
    Object.assign(result, { [key]: parsed.value });
  }

  return { data: result as ListingInput };
}

export function parseListingUpdate(body: unknown): { data: ListingUpdate } | { error: string } {
  if (!isRecord(body)) return { error: "A JSON object is required." };
  const result: ListingUpdate = {};
  const keys: (keyof ListingInput)[] = ["category_id", "title", "description", "price", "condition", "image_url"];

  for (const key of keys) {
    if (!(key in body)) continue;
    const parsed = parseField(key, body[key]);
    if ("error" in parsed) return parsed;
    Object.assign(result, { [key]: parsed.value });
  }

  if ("status" in body) {
    if (typeof body.status !== "string" || !statuses.includes(body.status as ListingStatus)) {
      return { error: "status is invalid." };
    }
    result.status = body.status as ListingStatus;
  }

  if (Object.keys(result).length === 0) return { error: "At least one supported field is required." };
  return { data: result };
}

export function parsePage(value: string | null, fallback: number, maximum: number) {
  if (!value) return fallback;
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 1 && parsed <= maximum ? parsed : null;
}
