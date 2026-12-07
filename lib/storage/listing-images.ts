const BUCKET_NAME = "listing-images";
const PUBLIC_OBJECT_PREFIX = `/storage/v1/object/public/${BUCKET_NAME}/`;

export function getListingImagePath(imageUrl: string | null, userId: string) {
  const projectUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!projectUrl || !imageUrl) return null;

  try {
    const project = new URL(projectUrl);
    const image = new URL(imageUrl);
    if (
      image.origin !== project.origin ||
      !image.pathname.startsWith(PUBLIC_OBJECT_PREFIX)
    )
      return null;

    const segments = image.pathname
      .slice(PUBLIC_OBJECT_PREFIX.length)
      .split("/")
      .map(decodeURIComponent);
    if (
      segments[0] !== userId ||
      segments.some(
        (segment) =>
          segment === "." || segment === ".." || segment.includes("/"),
      )
    ) {
      return null;
    }
    return segments.join("/");
  } catch {
    return null;
  }
}
