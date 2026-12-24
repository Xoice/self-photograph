export interface ImageVariants {
  original: string;
  thumbnail: string | null;
  medium: string | null;
  detail: string | null;
  /** 原图像素宽度（有本地 MediaAsset 记录时返回，供前端计算原图比例避免裁切） */
  width?: number | null;
  /** 原图像素高度 */
  height?: number | null;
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
      width: null,
      height: null,
    }),
  };
}
