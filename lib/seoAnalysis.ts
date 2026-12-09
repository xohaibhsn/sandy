import {
  blogSerpDescription,
  blogSerpTitle,
  productSerpDescription,
  productSerpTitle,
  stripHtml,
} from "@/lib/seoMetadata";

export type Traffic = "green" | "orange" | "red";

export type AnalysisCheck = {
  id: string;
  label: string;
  traffic: Traffic;
  message: string;
};

export type SeoAnalysisInput = {
  kind: "product" | "blog";
  focusKeyword: string;
  seoTitleField: string;
  metaDescriptionField: string;
  slug: string;
  /** Product name / blog title (H1). */
  h1: string;
  /** Product short+full or blog content HTML/text (analysis body). */
  bodyHtml: string;
  /** Product short_description (storefront fallback). */
  shortDescription?: string;
  /** Product description / full_description (storefront fallback). */
  longDescription?: string;
  /** Blog excerpt (storefront fallback). */
  excerpt?: string;
  /** Other items' focus keywords (same type), excluding self. */
  otherFocusKeywords: string[];
};

export type ReadabilityResult = {
  checks: AnalysisCheck[];
  flesch: number | null;
  englishOnlyNote: string;
};

function normKw(s: string): string {
  return String(s || "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function plainText(html: string): string {
  return stripHtml(String(html || ""));
}

function firstParagraph(html: string): string {
  const raw = String(html || "");
  const m = raw.match(/<p\b[^>]*>([\s\S]*?)<\/p>/i);
  if (m) return plainText(m[1]);
  const text = plainText(raw);
  const cut = text.split(/\n\s*\n/)[0] || text;
  return cut.slice(0, 600);
}

function wordCount(text: string): number {
  const t = plainText(text);
  if (!t) return 0;
  return t.split(/\s+/).filter(Boolean).length;
}

function countPhrase(haystack: string, phrase: string): number {
  const h = normKw(haystack);
  const p = normKw(phrase);
  if (!p || !h) return 0;
  let count = 0;
  let idx = 0;
  while (true) {
    const found = h.indexOf(p, idx);
    if (found < 0) break;
    count += 1;
    idx = found + p.length;
  }
  return count;
}

function looksEnglish(text: string): boolean {
  const t = plainText(text);
  if (!t) return true;
  const letters = t.replace(/[^A-Za-z\u00C0-\u024F]/g, "");
  const nonAscii = t.replace(/[\x00-\x7F]/g, "");
  if (letters.length < 20) return true;
  return nonAscii.length / Math.max(1, t.length) < 0.15;
}

function sentences(text: string): string[] {
  return plainText(text)
    .split(/[.!?]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

function paragraphs(html: string): string[] {
  const raw = String(html || "");
  const ps = [...raw.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)].map((m) =>
    plainText(m[1])
  );
  if (ps.length) return ps.filter(Boolean);
  return plainText(raw)
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

/** Flesch Reading Ease (English approximation). */
export function fleschReadingEase(text: string): number | null {
  const t = plainText(text);
  const words = t.split(/\s+/).filter(Boolean);
  const sents = sentences(t);
  if (words.length < 10 || sents.length < 1) return null;
  const syllables = words.reduce((acc, w) => {
    const m = w.toLowerCase().replace(/[^a-z]/g, "").match(/[aeiouy]+/g);
    return acc + Math.max(1, m ? m.length : 1);
  }, 0);
  const W = words.length;
  const S = sents.length;
  const Y = syllables;
  return Math.round(206.835 - 1.015 * (W / S) - 84.6 * (Y / W));
}

export function buildSerpPreview(input: SeoAnalysisInput): {
  title: string;
  description: string;
} {
  if (input.kind === "product") {
    return {
      title: productSerpTitle({
        seo_title: input.seoTitleField,
        name: input.h1,
      }),
      description: productSerpDescription({
        meta_description: input.metaDescriptionField,
        short_description: input.shortDescription ?? "",
        description: input.longDescription ?? "",
      }),
    };
  }
  return {
    title: blogSerpTitle({
      meta_title: input.seoTitleField,
      title: input.h1,
    }),
    description: blogSerpDescription({
      meta_description: input.metaDescriptionField,
      excerpt: input.excerpt ?? "",
    }),
  };
}

/**
 * Overall dot: red if any red; else orange if ≥50% orange (of non-green) or any orange;
 * majority-of-worst: documented as worst-of with orange majority soft rule —
 * final: worst traffic among checks (red > orange > green).
 */
export function overallTraffic(checks: AnalysisCheck[]): Traffic {
  if (checks.some((c) => c.traffic === "red")) return "red";
  if (checks.some((c) => c.traffic === "orange")) return "orange";
  return "green";
}

export function analyzeSeo(input: SeoAnalysisInput): AnalysisCheck[] {
  const kw = normKw(input.focusKeyword);
  const preview = buildSerpPreview(input);
  const title = preview.title;
  const meta = preview.description;
  const slug = String(input.slug || "").toLowerCase();
  const h1 = String(input.h1 || "");
  const body = plainText(input.bodyHtml);
  const first = firstParagraph(input.bodyHtml);
  const checks: AnalysisCheck[] = [];

  // Focus keyphrase set
  if (!kw) {
    checks.push({
      id: "focus_set",
      label: "Focus keyphrase",
      traffic: "red",
      message: "No focus keyphrase is set.",
    });
  } else {
    checks.push({
      id: "focus_set",
      label: "Focus keyphrase",
      traffic: "green",
      message: "Focus keyphrase is set.",
    });
  }

  // In SEO title
  if (!kw) {
    checks.push({
      id: "kw_title",
      label: "Keyphrase in SEO title",
      traffic: "red",
      message: "Add a focus keyphrase to check the SEO title.",
    });
  } else if (normKw(title).startsWith(kw)) {
    checks.push({
      id: "kw_title",
      label: "Keyphrase in SEO title",
      traffic: "green",
      message: "Keyphrase appears at the start of the SEO title.",
    });
  } else if (normKw(title).includes(kw)) {
    checks.push({
      id: "kw_title",
      label: "Keyphrase in SEO title",
      traffic: "orange",
      message: "Keyphrase is in the SEO title but not at the start.",
    });
  } else {
    checks.push({
      id: "kw_title",
      label: "Keyphrase in SEO title",
      traffic: "red",
      message: "Keyphrase does not appear in the SEO title.",
    });
  }

  // In meta description
  if (!kw) {
    checks.push({
      id: "kw_meta",
      label: "Keyphrase in meta description",
      traffic: "red",
      message: "Add a focus keyphrase to check the meta description.",
    });
  } else if (normKw(meta).includes(kw)) {
    checks.push({
      id: "kw_meta",
      label: "Keyphrase in meta description",
      traffic: "green",
      message: "Keyphrase appears in the meta description.",
    });
  } else {
    checks.push({
      id: "kw_meta",
      label: "Keyphrase in meta description",
      traffic: "red",
      message: "Keyphrase does not appear in the meta description.",
    });
  }

  // In slug
  const slugHay = slug.replace(/-/g, " ");
  if (!kw) {
    checks.push({
      id: "kw_slug",
      label: "Keyphrase in slug",
      traffic: "red",
      message: "Add a focus keyphrase to check the slug.",
    });
  } else if (slugHay.includes(kw) || slug.includes(kw.replace(/\s+/g, "-"))) {
    checks.push({
      id: "kw_slug",
      label: "Keyphrase in slug",
      traffic: "green",
      message: "Keyphrase appears in the slug.",
    });
  } else {
    checks.push({
      id: "kw_slug",
      label: "Keyphrase in slug",
      traffic: "orange",
      message: "Keyphrase does not appear in the slug.",
    });
  }

  // First paragraph
  if (!kw) {
    checks.push({
      id: "kw_first",
      label: "Keyphrase in introduction",
      traffic: "red",
      message: "Add a focus keyphrase to check the introduction.",
    });
  } else if (normKw(first).includes(kw)) {
    checks.push({
      id: "kw_first",
      label: "Keyphrase in introduction",
      traffic: "green",
      message: "Keyphrase appears in the first paragraph.",
    });
  } else {
    checks.push({
      id: "kw_first",
      label: "Keyphrase in introduction",
      traffic: "orange",
      message: "Keyphrase does not appear in the first paragraph.",
    });
  }

  // H1
  if (!kw) {
    checks.push({
      id: "kw_h1",
      label: "Keyphrase in H1",
      traffic: "red",
      message: "Add a focus keyphrase to check the H1.",
    });
  } else if (normKw(h1).includes(kw)) {
    checks.push({
      id: "kw_h1",
      label: "Keyphrase in H1",
      traffic: "green",
      message: "Keyphrase appears in the H1.",
    });
  } else {
    checks.push({
      id: "kw_h1",
      label: "Keyphrase in H1",
      traffic: "orange",
      message: "Keyphrase does not appear in the H1.",
    });
  }

  // Density 0.5–3%
  const words = Math.max(1, wordCount(body));
  const occ = kw ? countPhrase(body, kw) : 0;
  const density = kw ? (occ * kw.split(/\s+/).length * 100) / words : 0;
  if (!kw) {
    checks.push({
      id: "kw_density",
      label: "Keyphrase density",
      traffic: "red",
      message: "Add a focus keyphrase to measure density.",
    });
  } else if (density >= 0.5 && density <= 3) {
    checks.push({
      id: "kw_density",
      label: "Keyphrase density",
      traffic: "green",
      message: `Keyphrase density is ${density.toFixed(1)}% (target 0.5–3%).`,
    });
  } else if (density > 0 && density < 0.5) {
    checks.push({
      id: "kw_density",
      label: "Keyphrase density",
      traffic: "orange",
      message: `Keyphrase density is ${density.toFixed(1)}% (below 0.5%).`,
    });
  } else {
    checks.push({
      id: "kw_density",
      label: "Keyphrase density",
      traffic: "red",
      message: kw
        ? `Keyphrase density is ${density.toFixed(1)}% (outside 0.5–3%).`
        : "Keyphrase density cannot be measured.",
    });
  }

  // Unique focus among peers
  const others = (input.otherFocusKeywords || []).map(normKw).filter(Boolean);
  if (!kw) {
    checks.push({
      id: "kw_unique",
      label: "Keyphrase uniqueness",
      traffic: "orange",
      message: "Set a focus keyphrase to check uniqueness.",
    });
  } else if (others.includes(kw)) {
    checks.push({
      id: "kw_unique",
      label: "Keyphrase uniqueness",
      traffic: "red",
      message: "Another item already uses this focus keyphrase.",
    });
  } else {
    checks.push({
      id: "kw_unique",
      label: "Keyphrase uniqueness",
      traffic: "green",
      message: "Focus keyphrase is unique among loaded items.",
    });
  }

  // SEO title length 30–60 (of rendered title)
  const titleLen = title.length;
  if (titleLen >= 30 && titleLen <= 60) {
    checks.push({
      id: "title_len",
      label: "SEO title length",
      traffic: "green",
      message: `SEO title is ${titleLen} characters (ideal 30–60).`,
    });
  } else if (titleLen > 0 && titleLen < 30) {
    checks.push({
      id: "title_len",
      label: "SEO title length",
      traffic: "orange",
      message: `SEO title is ${titleLen} characters (under 30).`,
    });
  } else {
    checks.push({
      id: "title_len",
      label: "SEO title length",
      traffic: "red",
      message: `SEO title is ${titleLen} characters (ideal 30–60).`,
    });
  }

  // Meta description length 120–160
  const metaLen = meta.length;
  if (metaLen >= 120 && metaLen <= 160) {
    checks.push({
      id: "meta_len",
      label: "Meta description length",
      traffic: "green",
      message: `Meta description is ${metaLen} characters (ideal 120–160).`,
    });
  } else if (metaLen >= 80 && metaLen < 120) {
    checks.push({
      id: "meta_len",
      label: "Meta description length",
      traffic: "orange",
      message: `Meta description is ${metaLen} characters (under 120).`,
    });
  } else {
    checks.push({
      id: "meta_len",
      label: "Meta description length",
      traffic: "red",
      message: `Meta description is ${metaLen} characters (ideal 120–160).`,
    });
  }

  // Text length
  const wc = wordCount(input.bodyHtml);
  if (input.kind === "product") {
    if (wc >= 150) {
      checks.push({
        id: "text_len",
        label: "Text length",
        traffic: "green",
        message: `Body has ${wc} words (target ≥ 150).`,
      });
    } else if (wc >= 50) {
      checks.push({
        id: "text_len",
        label: "Text length",
        traffic: "orange",
        message: `Body has ${wc} words (below 150).`,
      });
    } else {
      checks.push({
        id: "text_len",
        label: "Text length",
        traffic: "red",
        message: `Body has ${wc} words (below 50).`,
      });
    }
  } else {
    if (wc >= 300) {
      checks.push({
        id: "text_len",
        label: "Text length",
        traffic: "green",
        message: `Body has ${wc} words (target ≥ 300).`,
      });
    } else if (wc >= 100) {
      checks.push({
        id: "text_len",
        label: "Text length",
        traffic: "orange",
        message: `Body has ${wc} words (below 300).`,
      });
    } else {
      checks.push({
        id: "text_len",
        label: "Text length",
        traffic: "red",
        message: `Body has ${wc} words (below 100).`,
      });
    }
  }

  // Blog: internal links + image alts
  if (input.kind === "blog") {
    const html = String(input.bodyHtml || "");
    const internal = (html.match(/href=["']\/[^"']*["']/gi) || []).length;
    if (internal >= 1) {
      checks.push({
        id: "internal_links",
        label: "Internal links",
        traffic: "green",
        message: `Found ${internal} internal link(s).`,
      });
    } else {
      checks.push({
        id: "internal_links",
        label: "Internal links",
        traffic: "orange",
        message: "Add at least one internal link.",
      });
    }
    const imgs = [...html.matchAll(/<img\b[^>]*>/gi)];
    if (imgs.length === 0) {
      checks.push({
        id: "img_alt",
        label: "Image alt text",
        traffic: "green",
        message: "No images in the content.",
      });
    } else {
      const missing = imgs.filter((m) => !/\balt\s*=\s*["'][^"']+["']/i.test(m[0])).length;
      if (missing === 0) {
        checks.push({
          id: "img_alt",
          label: "Image alt text",
          traffic: "green",
          message: "All images have alt text.",
        });
      } else {
        checks.push({
          id: "img_alt",
          label: "Image alt text",
          traffic: "red",
          message: `${missing} image(s) missing alt text.`,
        });
      }
    }
  }

  // slug format ≤75, lowercase, hyphens
  const slugOk =
    slug.length > 0 &&
    slug.length <= 75 &&
    slug === slug.toLowerCase() &&
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug);
  if (slugOk) {
    checks.push({
      id: "slug_fmt",
      label: "Slug format",
      traffic: "green",
      message: "Slug is lowercase, hyphenated, and ≤ 75 characters.",
    });
  } else if (slug.length > 75) {
    checks.push({
      id: "slug_fmt",
      label: "Slug format",
      traffic: "red",
      message: "Slug exceeds 75 characters.",
    });
  } else {
    checks.push({
      id: "slug_fmt",
      label: "Slug format",
      traffic: "orange",
      message: "Slug should be lowercase with hyphens only.",
    });
  }

  return checks;
}

export function analyzeReadability(bodyHtml: string): ReadabilityResult {
  const note = "Readability checks are for English text";
  const english = looksEnglish(bodyHtml);
  const checks: AnalysisCheck[] = [];
  if (!english) {
    return {
      checks: [
        {
          id: "english",
          label: "Language",
          traffic: "orange",
          message: note + "; skipped for non-English content.",
        },
      ],
      flesch: null,
      englishOnlyNote: note,
    };
  }

  const sents = sentences(bodyHtml);
  const long = sents.filter((s) => s.split(/\s+/).filter(Boolean).length > 20).length;
  const pct = sents.length ? (long * 100) / sents.length : 0;
  if (pct <= 25) {
    checks.push({
      id: "sent_len",
      label: "Sentence length",
      traffic: "green",
      message: `${pct.toFixed(0)}% of sentences are over 20 words (target ≤ 25%).`,
    });
  } else {
    checks.push({
      id: "sent_len",
      label: "Sentence length",
      traffic: "orange",
      message: `${pct.toFixed(0)}% of sentences are over 20 words (target ≤ 25%).`,
    });
  }

  const paras = paragraphs(bodyHtml);
  const longPara = paras.filter((p) => wordCount(p) > 150).length;
  if (longPara === 0) {
    checks.push({
      id: "para_len",
      label: "Paragraph length",
      traffic: "green",
      message: "No paragraph exceeds 150 words.",
    });
  } else {
    checks.push({
      id: "para_len",
      label: "Paragraph length",
      traffic: "orange",
      message: `${longPara} paragraph(s) exceed 150 words.`,
    });
  }

  // Subheadings every ≤300 words (blog-oriented; still useful for product HTML)
  const text = plainText(bodyHtml);
  const wc = wordCount(text);
  const headings = (String(bodyHtml || "").match(/<h[2-4]\b/gi) || []).length;
  if (wc <= 300 || headings >= Math.floor(wc / 300)) {
    checks.push({
      id: "subheads",
      label: "Subheadings",
      traffic: "green",
      message: "Subheading spacing looks adequate (≤ 300 words).",
    });
  } else {
    checks.push({
      id: "subheads",
      label: "Subheadings",
      traffic: "orange",
      message: "Add a subheading at least every 300 words.",
    });
  }

  return {
    checks,
    flesch: fleschReadingEase(bodyHtml),
    englishOnlyNote: note,
  };
}
