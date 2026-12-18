/**
 * Deployment branding.
 *
 * For a client-specific demo/deployment, update this object and replace the
 * image at public/branding/client-logo.webp. NEXT.js embeds the values at build
 * time, so rebuild the frontend after changing them.
 */
export const BRAND = {
  name: "Nexesis",
  descriptor: "Beyond answers. Discover the bigger picture.",
  // Use a newline to control the two-line hero lockup.
  tagline: "From fragmented knowledge.\nTo actionable intelligence.",
  description:
    "An intelligent business assistant that connects company knowledge, documents and authorized work tools in one place.",
  logo: "/branding/client-logo.webp",
  favicon: "/branding/client-logo.webp",
} as const;

export const BRAND_PAGE_TITLE = `${BRAND.name} — ${BRAND.descriptor}`;
