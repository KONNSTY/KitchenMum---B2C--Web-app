const placeholder = "/recipe-placeholder.svg";
const thumbnailPrefix = "data:image/webp;base64,";
const maxThumbnailLength = thumbnailPrefix.length + 4 * Math.ceil(32 * 1024 / 3);

/** Match the actual Next image/CSP allowlist and never render invalid saved URLs. */
export function recipeImageSource(value: string): string {
  if (value.startsWith(thumbnailPrefix) && value.length <= maxThumbnailLength
      && /^[A-Za-z0-9+/]+={0,2}$/.test(value.slice(thumbnailPrefix.length))) {
    return value;
  }
  try {
    const url = new URL(value);
    if (url.protocol === "https:" && url.hostname === "images.unsplash.com"
        && !url.username && !url.password && !url.port) {
      return url.href;
    }
  } catch {
    // Invalid/partially typed URLs must not crash the recipe view or editor.
  }
  return placeholder;
}

export function recipeSourceLink(value: string): string | null {
  try {
    const url = new URL(value);
    if ((url.protocol === "https:" || url.protocol === "http:") && !url.username && !url.password) {
      return url.href;
    }
  } catch {
    // Legacy values may be empty or malformed.
  }
  return null;
}
