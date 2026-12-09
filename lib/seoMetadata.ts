import { SITE_NAME } from "@/lib/site";

/** Shared stripHtml — keep byte-identical with prior product metadata behaviour. */
export function stripHtml(html: string): string {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export type ProductSeoInput = {
  seo_title?: string | null;
  name?: string | null;
  meta_description?: string | null;
  short_description?: string | null;
  description?: string | null;
};

export type BlogSeoInput = {
  meta_title?: string | null;
  title?: string | null;
  meta_description?: string | null;
  excerpt?: string | null;
};

/** Product SERP title — matches app/products/[slug]/page.tsx generateMetadata. */
export function productSerpTitle(input: ProductSeoInput): string {
  return `${input.seo_title || input.name || ""} | ${SITE_NAME}`;
}

/** Product SERP description — matches storefront generateMetadata. */
export function productSerpDescription(input: ProductSeoInput): string {
  const raw =
    input.meta_description || input.short_description || input.description || "";
  return stripHtml(raw);
}

/** Blog SERP title — matches app/blog/[slug]/page.tsx generateMetadata. */
export function blogSerpTitle(input: BlogSeoInput): string {
  return `${input.meta_title || input.title || ""} | ${SITE_NAME} Blog`;
}

/** Blog SERP description — matches storefront generateMetadata. */
export function blogSerpDescription(input: BlogSeoInput): string {
  return input.meta_description || input.excerpt || "";
}

export function serpTitle(
  kind: "product" | "blog",
  input: ProductSeoInput | BlogSeoInput
): string {
  return kind === "product"
    ? productSerpTitle(input as ProductSeoInput)
    : blogSerpTitle(input as BlogSeoInput);
}

export function serpDescription(
  kind: "product" | "blog",
  input: ProductSeoInput | BlogSeoInput
): string {
  return kind === "product"
    ? productSerpDescription(input as ProductSeoInput)
    : blogSerpDescription(input as BlogSeoInput);
}
