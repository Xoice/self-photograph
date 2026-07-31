import type { ImageVariants } from '@/types/api';

export type ImageVariantSize = 'thumbnail' | 'medium' | 'detail' | 'original';

export function getImageSource(
  original: string,
  variants: ImageVariants | null | undefined,
  preferred: ImageVariantSize,
) {
  return variants?.[preferred] || variants?.original || original;
}

export function getImageSrcSet(variants: ImageVariants | null | undefined) {
  if (!variants) return undefined;

  return [
    variants.thumbnail ? { url: variants.thumbnail, width: 400 } : null,
    variants.medium ? { url: variants.medium, width: 1200 } : null,
    variants.detail ? { url: variants.detail, width: 2400 } : null,
  ].filter((item): item is { url: string; width: number } => item !== null);
}
