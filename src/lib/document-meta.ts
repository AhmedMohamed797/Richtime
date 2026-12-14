import { useEffect } from "react";

export const DEFAULT_SITE_TITLE = "Richtime";
export const DEFAULT_SITE_DESCRIPTION = "كتالوج Richtime بالعربية.";

export type DocumentMeta = {
  title?: string;
  description?: string;
};

export function formatDocumentTitle(title?: string): string {
  const clean = title?.trim();
  if (!clean) return DEFAULT_SITE_TITLE;
  return clean.includes(DEFAULT_SITE_TITLE)
    ? clean
    : `${clean} | ${DEFAULT_SITE_TITLE}`;
}

export function formatDocumentDescription(description?: string): string {
  const clean = description?.trim();
  return clean || DEFAULT_SITE_DESCRIPTION;
}

export function applyDocumentMeta(meta: DocumentMeta) {
  if (typeof document === "undefined") return;
  document.title = formatDocumentTitle(meta.title);

  const content = formatDocumentDescription(meta.description);
  let tag = document.querySelector('meta[name="description"]');
  if (!tag) {
    tag = document.createElement("meta");
    tag.setAttribute("name", "description");
    document.head.appendChild(tag);
  }
  tag.setAttribute("content", content);
}

export function useDocumentMeta(meta: DocumentMeta) {
  const title = meta.title;
  const description = meta.description;
  useEffect(() => {
    applyDocumentMeta({ title, description });
  }, [title, description]);
}
