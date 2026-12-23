import { useEffect, useCallback, useState } from 'react';
import { Dialog, IconButton, Box, Typography, CircularProgress } from '@mui/material';
import { Close, ChevronLeft, ChevronRight } from '@mui/icons-material';
import type { ImageVariants } from '@/types/api';
import { getImageSource, getImageSrcSet } from '@/utils/imageVariants';
import ResponsiveImage from './ResponsiveImage';

interface LightboxProps {
  open: boolean;
  images: string[];
  imageVariants?: ImageVariants[];
  currentIndex: number;
  onClose: () => void;
  onNavigate: (index: number) => void;
  alt?: string;
}

export default function Lightbox({ open, images, imageVariants, currentIndex, onClose, onNavigate, alt }: LightboxProps) {
  const [imageLoading, setImageLoading] = useState(true);
  const [direction, setDirection] = useState<'next' | 'prev'>('next');

  const handlePrev = useCallback(() => {
    if (currentIndex > 0) {
      setDirection('prev');
      onNavigate(currentIndex - 1);
    }
  }, [currentIndex, onNavigate]);

  const handleNext = useCallback(() => {
    if (currentIndex < images.length - 1) {
      setDirection('next');
      onNavigate(currentIndex + 1);
    }
  }, [currentIndex, images.length, onNavigate]);

  const currentSrc = getImageSource(images[currentIndex], imageVariants?.[currentIndex], 'detail');

  useEffect(() => {
    if (!open || images.length === 0) return;
    // 切换图片时重置加载态，等待当前大图的 onLoad 事件。
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setImageLoading(true);
  }, [open, currentIndex, images.length]);

  useEffect(() => {
    if (!open || images.length === 0) return;
    // 打开时优先加载当前图，相邻图延迟到空闲时段预取，避免抢占首图带宽
    const preload = (index: number) => {
      if (!images[index]) return;
      const image = new window.Image();
      image.src = getImageSource(images[index], imageVariants?.[index], 'detail');
    };
    let idleId: number | undefined;
    const timer = setTimeout(() => {
      if (typeof window.requestIdleCallback === 'function') {
        idleId = window.requestIdleCallback(() => {
          preload(currentIndex + 1);
          preload(currentIndex - 1);
        });
      } else {
        preload(currentIndex + 1);
        preload(currentIndex - 1);
      }
    }, 600);
    return () => {
      clearTimeout(timer);
      if (idleId !== undefined && typeof window.cancelIdleCallback === 'function') {
        window.cancelIdleCallback(idleId);
      }
    };
  }, [open, currentIndex, images, imageVariants]);

  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') handlePrev();
      if (e.key === 'ArrowRight') handleNext();
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [open, handlePrev, handleNext]);

  if (images.length === 0) return null;

  const enterX = direction === 'next' ? 24 : -24;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth={false}
      fullScreen
      PaperProps={{ sx: { bgcolor: 'rgba(0,0,0,0.95)', boxShadow: 'none' } }}
    >
      <IconButton
        onClick={onClose}
        aria-label="关闭"
        autoFocus
        sx={{
          position: 'absolute',
          top: 'calc(16px + env(safe-area-inset-top))',
          right: 'calc(16px + env(safe-area-inset-right))',
          width: 44,
          height: 44,
          bgcolor: 'rgba(0,0,0,0.45)',
          color: 'white',
          zIndex: 2,
          '&:hover': { bgcolor: 'rgba(0,0,0,0.7)' },
        }}
      >
        <Close />
      </IconButton>

      {images.length > 1 && (
        <>
          <IconButton
            onClick={handlePrev}
            disabled={currentIndex === 0}
            aria-label="上一张"
            sx={{
              position: 'absolute', left: { xs: 8, md: 24 }, top: '50%', transform: 'translateY(-50%)',
              width: { xs: 48, md: 52 }, height: { xs: 48, md: 52 },
              bgcolor: 'rgba(0,0,0,0.45)', backdropFilter: 'blur(4px)',
              color: 'white', zIndex: 2,
              '&:hover': { bgcolor: 'rgba(0,0,0,0.7)' },
              '&.Mui-disabled': { color: 'rgba(255,255,255,0.25)', bgcolor: 'rgba(0,0,0,0.2)' },
            }}
          >
            <ChevronLeft sx={{ fontSize: 36 }} />
          </IconButton>
          <IconButton
            onClick={handleNext}
            disabled={currentIndex === images.length - 1}
            aria-label="下一张"
            sx={{
              position: 'absolute', right: { xs: 8, md: 24 }, top: '50%', transform: 'translateY(-50%)',
              width: { xs: 48, md: 52 }, height: { xs: 48, md: 52 },
              bgcolor: 'rgba(0,0,0,0.45)', backdropFilter: 'blur(4px)',
              color: 'white', zIndex: 2,
              '&:hover': { bgcolor: 'rgba(0,0,0,0.7)' },
              '&.Mui-disabled': { color: 'rgba(255,255,255,0.25)', bgcolor: 'rgba(0,0,0,0.2)' },
            }}
          >
            <ChevronRight sx={{ fontSize: 36 }} />
          </IconButton>
        </>
      )}

      <Box
        sx={{
          position: 'relative',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          width: '100%', height: '100%', p: { xs: 2, md: 8 },
          overflow: 'hidden',
        }}
      >
        {imageLoading && (
          <Box
            sx={{
              position: 'absolute', inset: 0,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              pointerEvents: 'none', zIndex: 0,
            }}
          >
            <CircularProgress aria-label="图片加载中" sx={{ color: 'primary.main' }} />
          </Box>
        )}
        <Box
          key={`stage-${currentIndex}`}
          sx={{
            position: 'absolute', inset: 0,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            p: { xs: 2, md: 8 },
            animation: `lightboxEnter${direction} 0.32s cubic-bezier(0.22, 1, 0.36, 1)`,
            '@keyframes lightboxEnternext': {
              from: { opacity: 0, transform: `translateX(${enterX}px)` },
              to: { opacity: 1, transform: 'translateX(0)' },
            },
            '@keyframes lightboxEnterprev': {
              from: { opacity: 0, transform: `translateX(${enterX}px)` },
              to: { opacity: 1, transform: 'translateX(0)' },
            },
            '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
          }}
        >
          <ResponsiveImage
            src={currentSrc}
            fallbackSrc={getImageSource(images[currentIndex], imageVariants?.[currentIndex], 'medium') || images[currentIndex]}
            srcSet={getImageSrcSet(imageVariants?.[currentIndex], 'detail')}
            sizes="95vw"
            alt={alt ? `${alt} ${currentIndex + 1}` : ''}
            lazy={false}
            onLoad={() => setImageLoading(false)}
            onError={() => setImageLoading(false)}
            sx={{
              position: 'relative',
              width: '100%',
              height: '100%',
              maxWidth: '100%',
              maxHeight: '100%',
              objectFit: 'contain',
              opacity: imageLoading ? 0 : 1,
              transition: 'opacity 0.25s ease',
              zIndex: 1,
            }}
          />
        </Box>
      </Box>

      {images.length > 1 && (
        <Box
          sx={{
            position: 'absolute',
            bottom: 'calc(20px + env(safe-area-inset-bottom))',
            left: '50%',
            transform: 'translateX(-50%)',
            bgcolor: 'rgba(0,0,0,0.55)',
            px: 1.5,
            py: 0.5,
            borderRadius: 999,
            backdropFilter: 'blur(4px)',
            zIndex: 2,
          }}
        >
          <Typography variant="body2" sx={{ color: '#fff' }}>
            {currentIndex + 1} / {images.length}
          </Typography>
        </Box>
      )}
    </Dialog>
  );
}
