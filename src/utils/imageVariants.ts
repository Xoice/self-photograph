import type { ImageVariants } from '@/types/api';

export type ImageVariantSize = 'thumbnail' | 'medium' | 'detail' | 'original';

const TRANSPARENT_PLACEHOLDER_GIF = 'data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=';

/** 判断封面地址是否为无图占位（via.placeholder.com 或内嵌 1x1 透明 GIF），供外层显示品牌占位而非黑块 */
export function isPlaceholderImage(url: string | null | undefined): boolean {
  if (!url) return true;
  return url === TRANSPARENT_PLACEHOLDER_GIF || /^(?:https?:)?\/\/via\.placeholder\.com(?:\/|$)/i.test(url);
}

const FALLBACK_ORDER: Record<ImageVariantSize, ImageVariantSize[]> = {
  thumbnail: ['thumbnail', 'medium', 'detail', 'original'],
  medium: ['medium', 'thumbnail', 'detail', 'original'],
  detail: ['detail', 'medium', 'thumbnail', 'original'],
  original: ['original', 'detail', 'medium', 'thumbnail'],
};

export function getImageSource(
  original: string,
  variants: ImageVariants | null | undefined,
  preferred: ImageVariantSize,
) {
  for (const size of FALLBACK_ORDER[preferred]) {
    const candidate = size === 'original' ? variants?.original : variants?.[size];
    if (candidate) return candidate;
  }
  return original;
}

/**
 * 按目标档位裁剪 srcSet，避免小卡片拿到 1200w/2400w 候选后浏览器按 sizes 直接下载大图。
 * thumbnail 档位仅给 400w（缺 thumbnail 时不输出 srcSet，用 src 回退）；medium 最多到 1200w；detail 全量。
 */
export function getImageSrcSet(
  variants: ImageVariants | null | undefined,
  preferred: ImageVariantSize = 'detail',
) {
  if (!variants) return undefined;

  const candidates: { url: string | null | undefined; width: number }[] = [];
  if (preferred === 'thumbnail') {
    if (variants.thumbnail) candidates.push({ url: variants.thumbnail, width: 400 });
  } else if (preferred === 'medium') {
    if (variants.thumbnail) candidates.push({ url: variants.thumbnail, width: 400 });
    if (variants.medium) candidates.push({ url: variants.medium, width: 1200 });
  } else {
    if (variants.thumbnail) candidates.push({ url: variants.thumbnail, width: 400 });
    if (variants.medium) candidates.push({ url: variants.medium, width: 1200 });
    if (variants.detail) candidates.push({ url: variants.detail, width: 2400 });
  }

  return candidates.length
    ? candidates.map((item) => ({ url: item.url!, width: item.width }))
    : undefined;
}

/**
 * 从变体元数据或作品信息中获取原图宽高比（width / height）。
 * 优先读 variants.width / variants.height，未提供时返回 fallback（默认 4/5 竖幅）。
 */
export function getImageAspectRatio(
  variants?: ImageVariants | null,
  fallback = 4 / 5,
): number {
  const w = variants?.width;
  const h = variants?.height;
  if (typeof w === 'number' && w > 0 && typeof h === 'number' && h > 0) {
    return w / h;
  }
  return fallback;
}
