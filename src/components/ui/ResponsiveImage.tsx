import { BrokenImage, PhotoCameraOutlined } from '@mui/icons-material';
import { Box, Typography } from '@mui/material';
import type { BoxProps } from '@mui/material';
import { useState } from 'react';
import type { SyntheticEvent } from 'react';
import { isPlaceholderImage } from '@/utils/imageVariants';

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
  /** 加载中与失败占位的兜底宽高比（如 '3/2'），避免慢网 CLS 或失败塌缩 */
  placeholderAspectRatio?: string;
}

const normalizeImageUrl = (url: string) =>
  isPlaceholderImage(url) ? '' : url;

/**
 * 统一的图片渲染组件。
 * - 自动添加 loading="lazy" + decoding="async"
 * - 支持 sizes 属性让浏览器更好地做下载决策
 * - 无图占位地址直接渲染带图标的深色占位容器，不发无效请求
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
  placeholderAspectRatio,
  sx,
  onError,
  onLoad,
  ...rest
}: ResponsiveImageProps) => {
  const [fallbackAttempted, setFallbackAttempted] = useState(false);
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  const srcIsPlaceholder = isPlaceholderImage(src);
  const safeSrc = normalizeImageUrl(src);
  const safeFallback = fallbackSrc && !isPlaceholderImage(fallbackSrc) ? fallbackSrc : safeSrc;
  const imageSrc = fallbackAttempted ? safeFallback : safeSrc;
  const srcSetStr = !fallbackAttempted && srcSet
    ? srcSet.filter((s) => !isPlaceholderImage(s.url)).map((s) => `${s.url} ${s.width}w`).join(', ')
    : undefined;

  const sxList = Array.isArray(sx) ? sx : [sx];

  const handleError = (event: SyntheticEvent<HTMLImageElement>) => {
    onError?.(event);
    setLoaded(false);
    if (!fallbackAttempted && safeFallback !== safeSrc) {
      setFallbackAttempted(true);
      return;
    }
    setFailed(true);
  };

  const retry = () => {
    setFailed(false);
    setFallbackAttempted(false);
    setLoaded(false);
    setRetryKey((value) => value + 1);
  };

  if (srcIsPlaceholder || !safeSrc) {
    return (
      <Box
        component="div"
        {...rest}
        role={rest.role ?? 'img'}
        aria-label={rest['aria-label'] ?? (alt ? `${alt}（暂无图片）` : '暂无图片')}
        sx={[{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 1,
          width: '100%',
          height: '100%',
          minHeight: 96,
          background: 'linear-gradient(135deg, #141414 0%, #0d0d0d 100%)',
          color: 'rgba(255,255,255,0.32)',
          textAlign: 'center',
          p: 2,
        }, ...sxList, ...(placeholderAspectRatio ? [{ aspectRatio: placeholderAspectRatio }] : [])]}
      >
        <PhotoCameraOutlined sx={{ fontSize: 32 }} />
        <Typography component="span" variant="caption" sx={{ fontSize: '0.75rem', letterSpacing: '0.05em' }}>
          暂无图片
        </Typography>
      </Box>
    );
  }

  if (failed) {
    return (
      <Box
        key={`failed-${retryKey}`}
        component="span"
        {...rest}
        role="button"
        tabIndex={0}
        aria-label={`${alt}加载失败，点击重试`}
        onClick={(event) => { event.stopPropagation(); retry(); }}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            event.stopPropagation();
            retry();
          }
        }}
        sx={[{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 1,
          width: '100%',
          minHeight: 200,
          bgcolor: '#141414',
          color: 'text.secondary',
          cursor: 'pointer',
          textAlign: 'center',
          p: 2,
        }, ...sxList, ...(placeholderAspectRatio ? [{ aspectRatio: placeholderAspectRatio }] : [])]}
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
      onLoad={(event) => {
        setLoaded(true);
        onLoad?.(event);
      }}
      sx={[...(placeholderAspectRatio && !loaded ? [{ aspectRatio: placeholderAspectRatio }] : []), ...sxList]}
      {...rest}
    />
  );
};

export default ResponsiveImage;
