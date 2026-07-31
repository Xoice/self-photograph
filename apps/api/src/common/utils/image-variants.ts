export interface ImageVariants {
  original: string;
  thumbnail: string | null;
  medium: string | null;
  detail: string | null;
}

export function imageVariantsFor(
  url: string | null | undefined,
  variantsByOriginal: Map<string, Omit<ImageVariants, 'original'>>,
): ImageVariants | null {
  if (!url) return null;
  return {
    original: url,
    ...(variantsByOriginal.get(url) ?? {
      thumbnail: null,
      medium: null,
      detail: null,
    }),
  };
}
