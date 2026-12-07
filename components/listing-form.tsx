"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { createClient } from "@/lib/supabase/client";
import { getListingImagePath } from "@/lib/storage/listing-images";
import type { ItemCondition, Listing } from "@/types/database";

type ListingDetail = Listing;

type Category = { id: string; name: string };

const listingSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Title is required.")
      .max(120, "Title must be 120 characters or fewer."),
    description: z
      .string()
      .trim()
      .min(1, "Description is required.")
      .max(2000, "Description must be 2000 characters or fewer."),
    category_id: z.string().min(1, "Choose a category."),
    price: z
      .string()
      .trim()
      .min(1, "Price is required.")
      .refine(
        (value) =>
          Number.isFinite(Number(value)) &&
          Number(value) >= 0 &&
          Number(value) <= 99999999.99,
        "Enter a valid non-negative price.",
      )
      .transform(Number),
    condition: z.enum(["new", "like_new", "good", "fair"]),
  })
  .strict();

type FormInput = z.input<typeof listingSchema>;
type FormOutput = z.output<typeof listingSchema>;

const inputClass =
  "h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none transition focus:border-sky-400 focus:ring-2 focus:ring-sky-100";
const errorClass = "border-rose-300 focus:border-rose-400 focus:ring-rose-100";
const conditions: { value: ItemCondition; label: string }[] = [
  { value: "new", label: "New" },
  { value: "like_new", label: "Like new" },
  { value: "good", label: "Good" },
  { value: "fair", label: "Fair" },
];

type ListingFormProps = { mode: "create" | "edit"; listingId?: string };
type SelectedImage = { file: File; previewUrl: string };
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const IMAGE_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};
const IMAGE_BUCKET = "listing-images";

export function ListingForm({ mode, listingId }: ListingFormProps) {
  const router = useRouter();
  const editing = mode === "edit";
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(editing);
  const [loadError, setLoadError] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [imageError, setImageError] = useState("");
  const [selectedImage, setSelectedImage] = useState<SelectedImage | null>(
    null,
  );
  const [existingImageUrl, setExistingImageUrl] = useState<string | null>(null);
  const [imageOwnerId, setImageOwnerId] = useState("");
  const [removeExistingImage, setRemoveExistingImage] = useState(false);
  const selectedImageRef = useRef<SelectedImage | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(listingSchema),
    defaultValues: {
      title: "",
      description: "",
      category_id: "",
      price: "",
      condition: "good",
    },
    mode: "onBlur",
  });

  useEffect(
    () => () => {
      if (selectedImageRef.current)
        URL.revokeObjectURL(selectedImageRef.current.previewUrl);
    },
    [],
  );

  useEffect(() => {
    const controller = new AbortController();
    async function loadFormData() {
      try {
        const categoryResponse = await fetch("/api/categories", {
          signal: controller.signal,
        });
        if (!categoryResponse.ok) throw new Error("Could not load categories.");
        const categoryData = (await categoryResponse.json()) as {
          categories: Category[];
        };
        setCategories(categoryData.categories);

        if (editing && listingId) {
          const listingResponse = await fetch(
            `/api/listings/${encodeURIComponent(listingId)}`,
            { signal: controller.signal },
          );
          const listingData = (await listingResponse.json()) as {
            listing?: ListingDetail;
            error?: string;
          };
          if (!listingResponse.ok || !listingData.listing)
            throw new Error(listingData.error ?? "Could not load listing.");
          setExistingImageUrl(listingData.listing.image_url);
          setImageOwnerId(listingData.listing.seller_id);
          reset({
            title: listingData.listing.title,
            description: listingData.listing.description,
            category_id: listingData.listing.category_id,
            price: String(listingData.listing.price),
            condition: listingData.listing.condition,
          });
        }
      } catch (reason) {
        if (controller.signal.aborted) return;
        setLoadError(
          reason instanceof Error
            ? reason.message
            : "Could not load listing form.",
        );
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void loadFormData();
    return () => controller.abort();
  }, [editing, listingId, reset]);

  async function submit(values: FormOutput) {
    setSubmitError("");
    if (imageError) {
      setSubmitError(imageError);
      return;
    }

    let uploadedPath: string | null = null;
    let storageClient: ReturnType<typeof createClient> | null = null;
    let listingSaved = false;
    let imageUrl = removeExistingImage ? null : existingImageUrl;
    const endpoint = editing
      ? `/api/listings/${encodeURIComponent(listingId ?? "")}`
      : "/api/listings";

    try {
      if (selectedImage) {
        storageClient = createClient();
        const {
          data: { user },
          error: userError,
        } = await storageClient.auth.getUser();
        if (userError || !user) throw new Error("Sign in to upload an image.");

        const extension = IMAGE_TYPES[selectedImage.file.type];
        const path = `${user.id}/${crypto.randomUUID()}.${extension}`;
        const { data, error: uploadError } = await storageClient.storage
          .from(IMAGE_BUCKET)
          .upload(path, selectedImage.file, {
            contentType: selectedImage.file.type,
            upsert: false,
          });
        if (uploadError) throw new Error(uploadError.message);
        uploadedPath = data.path;
        imageUrl = storageClient.storage
          .from(IMAGE_BUCKET)
          .getPublicUrl(data.path).data.publicUrl;
      }

      const response = await fetch(endpoint, {
        method: editing ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...values, image_url: imageUrl }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok)
        throw new Error(data.error ?? "Could not save listing.");
      listingSaved = true;

      if (
        editing &&
        (selectedImage || removeExistingImage) &&
        existingImageUrl &&
        imageOwnerId
      ) {
        const oldPath = getListingImagePath(existingImageUrl, imageOwnerId);
        if (oldPath) {
          storageClient ??= createClient();
          try {
            await storageClient.storage.from(IMAGE_BUCKET).remove([oldPath]);
          } catch {
            setSubmitError(
              "Listing saved, but the previous image could not be removed.",
            );
          }
        }
      }

      router.push("/my-listings");
      router.refresh();
    } catch (reason) {
      if (uploadedPath && storageClient && !listingSaved) {
        try {
          await storageClient.storage.from(IMAGE_BUCKET).remove([uploadedPath]);
        } catch {
          setSubmitError(
            "Could not save listing or remove the uploaded image.",
          );
        }
      }
      if (!listingSaved)
        setSubmitError(
          reason instanceof Error ? reason.message : "Could not save listing.",
        );
    }
  }

  function selectImage(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    setImageError("");
    if (!file) return;
    if (!IMAGE_TYPES[file.type]) {
      setImageError("Choose a JPEG, PNG, or WebP image.");
      return;
    }
    if (file.size > MAX_IMAGE_SIZE) {
      setImageError("Image must be 5 MB or smaller.");
      return;
    }

    if (selectedImageRef.current)
      URL.revokeObjectURL(selectedImageRef.current.previewUrl);
    const nextImage = { file, previewUrl: URL.createObjectURL(file) };
    selectedImageRef.current = nextImage;
    setSelectedImage(nextImage);
    setRemoveExistingImage(false);
  }

  function removeImage() {
    if (selectedImageRef.current)
      URL.revokeObjectURL(selectedImageRef.current.previewUrl);
    selectedImageRef.current = null;
    setSelectedImage(null);
    setRemoveExistingImage(true);
    setImageError("");
  }

  const imagePreviewUrl =
    selectedImage?.previewUrl ??
    (removeExistingImage ? null : existingImageUrl);

  function fieldClass(field: keyof FormInput) {
    return `${inputClass} ${errors[field] ? errorClass : ""}`;
  }

  if (loading) {
    return (
      <div className="w-full max-w-2xl animate-pulse rounded-md border border-sky-100 bg-white p-6 sm:p-8">
        <div className="h-6 w-40 rounded bg-sky-50" />
        <div className="mt-6 h-10 rounded bg-sky-50" />
        <div className="mt-4 h-28 rounded bg-sky-50" />
      </div>
    );
  }

  if (loadError) {
    return (
      <section className="w-full max-w-2xl rounded-md border border-sky-100 bg-white p-6 text-center sm:p-8">
        <p role="alert" className="text-sm text-slate-600">
          {loadError}
        </p>
        <Link
          href="/my-listings"
          className="mt-4 inline-flex text-sm font-medium text-sky-700"
        >
          My listings
        </Link>
      </section>
    );
  }

  return (
    <section className="w-full max-w-2xl rounded-md border border-sky-100 bg-white p-6 sm:p-8">
      <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
        {editing ? "Edit listing" : "Create a listing"}
      </h1>
      <form
        className="mt-6 space-y-4"
        noValidate
        onSubmit={handleSubmit(submit)}
      >
        <div>
          <label
            htmlFor="title"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Title
          </label>
          <input
            id="title"
            maxLength={120}
            aria-invalid={Boolean(errors.title)}
            aria-describedby={errors.title ? "title-error" : undefined}
            {...register("title")}
            className={fieldClass("title")}
          />
          {errors.title && (
            <p id="title-error" className="mt-1 text-xs text-rose-700">
              {errors.title.message}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="description"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Description
          </label>
          <textarea
            id="description"
            rows={5}
            maxLength={2000}
            aria-invalid={Boolean(errors.description)}
            aria-describedby={
              errors.description ? "description-error" : undefined
            }
            {...register("description")}
            className={`${fieldClass("description")} h-auto min-h-28 resize-y py-2.5`}
          />
          {errors.description && (
            <p id="description-error" className="mt-1 text-xs text-rose-700">
              {errors.description.message}
            </p>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="category"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Category
            </label>
            <select
              id="category"
              aria-invalid={Boolean(errors.category_id)}
              aria-describedby={
                errors.category_id ? "category-error" : undefined
              }
              {...register("category_id")}
              className={fieldClass("category_id")}
            >
              <option value="">Choose a category</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
            {errors.category_id && (
              <p id="category-error" className="mt-1 text-xs text-rose-700">
                {errors.category_id.message}
              </p>
            )}
          </div>
          <div>
            <label
              htmlFor="condition"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Condition
            </label>
            <select
              id="condition"
              {...register("condition")}
              className={inputClass}
            >
              {conditions.map((condition) => (
                <option key={condition.value} value={condition.value}>
                  {condition.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="price"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Price (CAD)
            </label>
            <input
              id="price"
              type="number"
              min="0"
              max="99999999.99"
              step="0.01"
              aria-invalid={Boolean(errors.price)}
              aria-describedby={errors.price ? "price-error" : undefined}
              {...register("price")}
              className={fieldClass("price")}
            />
            {errors.price && (
              <p id="price-error" className="mt-1 text-xs text-rose-700">
                {errors.price.message}
              </p>
            )}
          </div>
          <div>
            <label
              htmlFor="image-file"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Item image
            </label>
            <input
              id="image-file"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={selectImage}
              aria-describedby={imageError ? "image-error" : "image-hint"}
              className="block min-h-10 w-full rounded-md border border-slate-200 bg-white text-sm text-slate-600 file:mr-3 file:h-10 file:border-0 file:border-r file:border-slate-200 file:bg-sky-50 file:px-3 file:text-sm file:font-medium file:text-sky-800 hover:file:bg-sky-100"
            />
            <p id="image-hint" className="mt-1 text-xs text-slate-500">
              JPEG, PNG, or WebP · Up to 5 MB
            </p>
            {imageError && (
              <p
                id="image-error"
                role="alert"
                className="mt-1 text-xs text-rose-700"
              >
                {imageError}
              </p>
            )}
          </div>
        </div>

        {imagePreviewUrl && (
          <div className="flex items-start gap-3">
            <div
              role="img"
              aria-label="Selected item image"
              className="h-24 w-32 rounded-md border border-sky-100 bg-sky-50 bg-cover bg-center"
              style={{
                backgroundImage: `url(${JSON.stringify(imagePreviewUrl).slice(1, -1)})`,
              }}
            />
            <button
              type="button"
              onClick={removeImage}
              className="rounded-md px-2 py-1 text-sm font-medium text-rose-700 transition hover:bg-rose-50"
            >
              Remove image
            </button>
          </div>
        )}

        {submitError && (
          <p
            role="alert"
            className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700"
          >
            {submitError}
          </p>
        )}
        <div className="flex flex-col-reverse gap-3 border-t border-sky-100 pt-5 sm:flex-row sm:justify-end">
          <Link
            href="/my-listings"
            className="inline-flex h-10 items-center justify-center rounded-md border border-slate-200 px-4 text-sm font-medium text-slate-600 transition hover:border-sky-300 hover:text-sky-800"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={isSubmitting}
            className="h-10 rounded-md bg-sky-600 px-5 text-sm font-medium text-white transition hover:bg-sky-700 focus:outline-none focus:ring-2 focus:ring-sky-300 focus:ring-offset-2 disabled:cursor-wait disabled:opacity-60"
          >
            {isSubmitting
              ? "Saving..."
              : editing
                ? "Save changes"
                : "Publish listing"}
          </button>
        </div>
      </form>
    </section>
  );
}
