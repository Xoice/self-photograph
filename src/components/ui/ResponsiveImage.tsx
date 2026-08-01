import { BrokenImage } from '@mui/icons-material';
import { Box, Typography } from '@mui/material';
import type { BoxProps } from '@mui/material';
import { useState } from 'react';
import type { SyntheticEvent } from 'react';

interface ResponsiveImageProps extends Omit<BoxProps, 'component'> {
  src: string;
  alt: string;
  /** 图片在视口中的大致宽度，用于 sizes 属性。默认 '100vw' */
  sizes?: string;
  /**
   * srcset 候选项，格式 { url, width }[]。
   * 后端支持多尺寸后可传入；当前留空时只输出原 src。
   */
  srcSet?: { url: string; width: number }[];
  /** 是否懒加载，默认 true */
  lazy?: boolean;
  /** 首屏关键图片可设置为 high，其他图片保持默认 auto */
  fetchPriority?: 'high' | 'low' | 'auto';
  /** 变体失败时使用的原图地址 */
  fallbackSrc?: string;
}

const transparentPlaceholder = 'data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=';

const normalizeImageUrl = (url: string) =>
  /^(?:https?:)?\/\/via\.placeholder\.com(?:\/|$)/i.test(url)
    ? transparentPlaceholder
    : url;

/**
 * 统一的图片渲染组件。
 * - 自动添加 loading="lazy" + decoding="async"
 * - 支持 sizes 属性让浏览器更好地做下载决策
 * - 变体加载失败时回退到原图，再失败显示可重试的占位状态
 * - 非装饰性图片必须有 alt（通过组件签名强制）
 */
const ResponsiveImage = ({
  src,
  alt,
  sizes = '100vw',
  srcSet,
  lazy = true,
  fetchPriority,
  fallbackSrc,
  sx,
  onError,
  ...rest
}: ResponsiveImageProps) => {
  const [fallbackAttempted, setFallbackAttempted] = useState(false);
  const [failed, setFailed] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  const safeSrc = normalizeImageUrl(src);
  const safeFallback = fallbackSrc ? normalizeImageUrl(fallbackSrc) : safeSrc;
  const imageSrc = fallbackAttempted ? safeFallback : safeSrc;
  const srcSetStr = !fallbackAttempted && srcSet
    ? srcSet.map((s) => `${normalizeImageUrl(s.url)} ${s.width}w`).join(', ')
    : undefined;

  const handleError = (event: SyntheticEvent<HTMLImageElement>) => {
    onError?.(event);
    if (!fallbackAttempted && safeFallback !== safeSrc) {
      setFallbackAttempted(true);
      return;
    }
    setFailed(true);
  };

  const retry = () => {
    setFailed(false);
    setFallbackAttempted(false);
    setRetryKey((value) => value + 1);
  };

  if (failed) {
    return (
      <Box
        key={`failed-${retryKey}`}
        component="span"
        role="button"
        tabIndex={0}
        aria-label={`${alt}加载失败，点击重试`}
        onClick={retry}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            retry();
          }
        }}
        sx={[{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 1,
          minHeight: 96,
          bgcolor: '#111',
          color: 'text.secondary',
          cursor: 'pointer',
          textAlign: 'center',
        }, ...(Array.isArray(sx) ? sx : [sx])]}
        {...rest}
      >
        <BrokenImage fontSize="small" />
        <Typography component="span" variant="caption">图片加载失败，点击重试</Typography>
      </Box>
    );
  }

  return (
    <Box
      key={`image-${retryKey}-${imageSrc}`}
      component="img"
      src={imageSrc}
      alt={alt}
      sizes={sizes}
      {...(srcSetStr ? { srcSet: srcSetStr } : {})}
      loading={lazy ? 'lazy' : 'eager'}
      decoding="async"
      fetchPriority={fetchPriority}
      onError={handleError}
      sx={sx}
      {...rest}
    />
  );
};

export default ResponsiveImage;
