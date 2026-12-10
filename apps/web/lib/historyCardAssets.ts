// Internal candidates only; not approved for public publication.
export const cardCandidates: Readonly<Record<string,string | undefined>> = {
  "dinh-bo-linh": "/history/card-candidates/dinh-bo-linh-59d86e0a4376-full.webp",
  "hai-ba-trung": "/history/illustrations/hai-ba-trung-393ba62f4c61-full.webp",
  "ly-thuong-kiet": "/history/card-candidates/ly-thuong-kiet-c8074a8a7cbe-full.webp",
  "nguyen-hue": "/history/card-candidates/nguyen-hue-00a45738556a-full.webp",
  "nguyen-trai": "/history/card-candidates/nguyen-trai-a583f6565707-full.webp",
  "tran-hung-dao": "/history/card-candidates/tran-hung-dao-8a69ce2bfea2-full.webp",
  "chieu-doi-do": "/history/illustrations/chieu-doi-do-64c66ba6c971-full.webp",
  "trong-dong-dong-son": "/history/illustrations/trong-dong-dong-son-e14cde393a62-full.webp"
};
export function validCardImage(value?: string | null): string | undefined {
  return value && (/^https?:\/\//i.test(value) || /^\/history\/[a-z0-9/_-]+\.(webp|png|jpe?g|svg)$/i.test(value)) ? value : undefined;
}

// Exact slug only. Stored image takes precedence; no fuzzy matching.
export function cardImageOptions(image?: string | null, slug?: string, preview?: string): string[] {
  return [...new Set([validCardImage(image), slug ? cardCandidates[slug] : undefined, validCardImage(preview)].filter((v): v is string => Boolean(v)))];
}
