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
  const handlePrev = useCallback(() => {
    if (currentIndex > 0) onNavigate(currentIndex - 1);
  }, [currentIndex, onNavigate]);

  const handleNext = useCallback(() => {
    if (currentIndex < images.length - 1) onNavigate(currentIndex + 1);
  }, [currentIndex, images.length, onNavigate]);

  useEffect(() => {
    if (!open || images.length === 0) return;
    // 切换图片时重置加载态，等待当前大图的 onLoad 事件。
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setImageLoading(true);
    const preload = (index: number) => {
      if (!images[index]) return;
      const image = new window.Image();
      image.src = getImageSource(images[index], imageVariants?.[index], 'detail');
    };
    preload(currentIndex);
    preload(currentIndex + 1);
    preload(currentIndex - 1);
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') handlePrev();
      if (e.key === 'ArrowRight') handleNext();
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [open, currentIndex, images, imageVariants, handlePrev, handleNext, onClose]);

  if (images.length === 0) return null;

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
          color: 'white',
          zIndex: 1,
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
              position: 'absolute', left: 16, top: '50%', transform: 'translateY(-50%)',
              color: 'white', zIndex: 1,
              '&.Mui-disabled': { color: 'rgba(255,255,255,0.2)' },
            }}
          >
            <ChevronLeft sx={{ fontSize: 48 }} />
          </IconButton>
          <IconButton
            onClick={handleNext}
            disabled={currentIndex === images.length - 1}
            aria-label="下一张"
            sx={{
              position: 'absolute', right: 16, top: '50%', transform: 'translateY(-50%)',
              color: 'white', zIndex: 1,
              '&.Mui-disabled': { color: 'rgba(255,255,255,0.2)' },
            }}
          >
            <ChevronRight sx={{ fontSize: 48 }} />
          </IconButton>
        </>
      )}

      <Box
        sx={{
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          width: '100%', height: '100%', p: { xs: 2, md: 8 },
        }}
      >
        {imageLoading && <CircularProgress aria-label="图片加载中" sx={{ position: 'absolute', color: 'primary.main' }} />}
        <ResponsiveImage
          src={getImageSource(images[currentIndex], imageVariants?.[currentIndex], 'detail')}
          fallbackSrc={getImageSource(images[currentIndex], imageVariants?.[currentIndex], 'medium') || images[currentIndex]}
          srcSet={getImageSrcSet(imageVariants?.[currentIndex], 'detail')}
          sizes="95vw"
          alt={alt ? `${alt} ${currentIndex + 1}` : ''}
          lazy={false}
          onLoad={() => setImageLoading(false)}
          onError={() => setImageLoading(false)}
          sx={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', opacity: imageLoading ? 0 : 1, transition: 'opacity 0.2s ease' }}
        />
      </Box>

      {images.length > 1 && (
        <Box sx={{ position: 'absolute', bottom: 16, left: '50%', transform: 'translateX(-50%)' }}>
          <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.7)' }}>
            {currentIndex + 1} / {images.length}
          </Typography>
        </Box>
      )}
    </Dialog>
  );
}
