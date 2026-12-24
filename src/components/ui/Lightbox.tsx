import { useEffect, useCallback, useRef, useState } from 'react';
import type { TouchEvent } from 'react';
import { Dialog, IconButton, Box, Typography } from '@mui/material';
import { Close, ChevronLeft, ChevronRight } from '@mui/icons-material';
import type { ImageVariants } from '@/types/api';
import { getImageSource } from '@/utils/imageVariants';

interface LightboxProps {
  open: boolean;
  images: string[];
  imageVariants?: ImageVariants[];
  currentIndex: number;
  onClose: () => void;
  onNavigate: (index: number) => void;
  alt?: string;
  title?: string;
  caption?: string;
}

type SlotKey = 'a' | 'b';
interface ImageSlot {
  requestSrc: string;
  src: string;
}

const slotImageSx = (active: boolean) => ({
  position: 'absolute',
  inset: 0,
  margin: 'auto',
  width: 'auto',
  height: 'auto',
  maxWidth: '100%',
  maxHeight: '100%',
  objectFit: 'contain',
  borderRadius: 0,
  display: 'block',
  opacity: active ? 1 : 0,
  transition: 'opacity 0.2s ease',
  '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
});

const navButtonSx = {
  position: 'absolute',
  top: '50%',
  transform: 'translateY(-50%)',
  width: 48,
  height: 48,
  bgcolor: 'transparent',
  color: 'rgba(255,255,255,0.55)',
  zIndex: 2,
  '&:hover': { bgcolor: 'rgba(255,255,255,0.06)', color: '#FFFFFF' },
  '&:focus-visible, &.Mui-focusVisible': {
    outline: '1px solid rgba(255,255,255,0.4)',
    outlineOffset: '2px',
  },
  '&.Mui-disabled': { opacity: 0, pointerEvents: 'none', bgcolor: 'transparent' },
};

export default function Lightbox({
  open,
  images,
  imageVariants,
  currentIndex,
  onClose,
  onNavigate,
  alt,
  title,
  caption,
}: LightboxProps) {
  const safeIndex = Math.max(0, Math.min(images.length - 1, currentIndex));
  const originalSrc = images[safeIndex] ?? '';
  const currentSrc = getImageSource(originalSrc, imageVariants?.[safeIndex], 'detail');
  const fallbackSrc = getImageSource(originalSrc, imageVariants?.[safeIndex], 'medium') || originalSrc;

  const [slots, setSlots] = useState<{ a: ImageSlot; b: ImageSlot; active: SlotKey }>(() => ({
    a: { requestSrc: currentSrc, src: currentSrc },
    b: { requestSrc: '', src: '' },
    active: 'a',
  }));
  const [renderedSrc, setRenderedSrc] = useState(currentSrc);

  if (renderedSrc !== currentSrc) {
    setRenderedSrc(currentSrc);
    setSlots((prev) => {
      const activeSrc = prev[prev.active].requestSrc;
      if (activeSrc === currentSrc) return prev;
      const targetKey: SlotKey = prev.active === 'a' ? 'b' : 'a';
      if (prev[targetKey].requestSrc === currentSrc) return prev;
      return { ...prev, [targetKey]: { requestSrc: currentSrc, src: currentSrc } };
    });
  }

  const activateSlot = useCallback((key: SlotKey, requestSrc: string) => {
    setSlots((prev) => {
      if (prev[key].requestSrc !== requestSrc) return prev;
      return { ...prev, active: key };
    });
  }, []);

  useEffect(() => {
    if (!open || images.length === 0) return;
    const preload = (index: number) => {
      if (index < 0 || index >= images.length || !images[index]) return;
      const image = new window.Image();
      image.src = getImageSource(images[index], imageVariants?.[index], 'detail');
    };
    preload(currentIndex + 1);
    preload(currentIndex - 1);
  }, [open, currentIndex, images, imageVariants]);

  const handlePrev = useCallback(() => {
    if (currentIndex > 0) onNavigate(currentIndex - 1);
  }, [currentIndex, onNavigate]);

  const handleNext = useCallback(() => {
    if (currentIndex < images.length - 1) onNavigate(currentIndex + 1);
  }, [currentIndex, images.length, onNavigate]);

  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') handlePrev();
      if (e.key === 'ArrowRight') handleNext();
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [open, handlePrev, handleNext]);

  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const handleTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    const touch = e.touches[0];
    touchStartRef.current = touch ? { x: touch.clientX, y: touch.clientY } : null;
  };
  const handleTouchEnd = (e: TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    const touch = e.changedTouches[0];
    if (!start || !touch) return;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) handleNext();
      else handlePrev();
    }
  };

  if (images.length === 0) return null;

  const renderSlot = (key: SlotKey) => {
    const slot = slots[key];
    if (!slot.src) return null;
    const isActive = slots.active === key;
    return (
      <Box
        key={key}
        component="img"
        src={slot.src}
        alt={alt ? `${alt} ${currentIndex + 1}` : ''}
        aria-hidden={!isActive}
        data-lightbox-active={isActive ? 'true' : 'false'}
        draggable={false}
        decoding="async"
        onLoad={() => activateSlot(key, slot.requestSrc)}
        onError={() => {
          setSlots((prev) => {
            const target = prev[key];
            if (!fallbackSrc || target.src === fallbackSrc) return prev;
            return { ...prev, [key]: { ...target, src: fallbackSrc } };
          });
        }}
        sx={{ ...slotImageSx(isActive), pointerEvents: isActive ? 'auto' : 'none', zIndex: isActive ? 1 : 0 }}
      />
    );
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth={false}
      fullScreen
      slotProps={{ backdrop: { sx: { bgcolor: '#000' } } }}
      PaperProps={{
        sx: {
          bgcolor: '#000',
          backgroundImage: 'none',
          boxShadow: 'none',
          borderRadius: 0,
          margin: 0,
          maxWidth: 'none',
          maxHeight: 'none',
          width: '100%',
          height: '100%',
          overflow: 'hidden',
          '&:focus, &:focus-visible': { outline: 'none' },
        },
      }}
    >
      <IconButton
        onClick={onClose}
        aria-label="关闭"
        sx={{
          position: 'absolute',
          top: 'calc(12px + env(safe-area-inset-top, 0px))',
          right: 'calc(12px + env(safe-area-inset-right, 0px))',
          width: { xs: 44, md: 48 },
          height: { xs: 44, md: 48 },
          bgcolor: 'transparent',
          color: 'rgba(255,255,255,0.55)',
          zIndex: 3,
          '&:hover': { bgcolor: 'rgba(255,255,255,0.06)', color: '#FFFFFF' },
          '&:focus-visible, &.Mui-focusVisible': {
            outline: '1px solid rgba(255,255,255,0.4)',
            outlineOffset: '2px',
          },
        }}
      >
        <Close sx={{ fontSize: 26 }} />
      </IconButton>

      {images.length > 1 && (
        <>
          <IconButton
            onClick={handlePrev}
            disabled={safeIndex === 0}
            aria-label="上一张"
            sx={{
              ...navButtonSx,
              left: 20,
              display: { xs: 'none', md: 'inline-flex' },
            }}
          >
            <ChevronLeft sx={{ fontSize: 32 }} />
          </IconButton>
          <IconButton
            onClick={handleNext}
            disabled={safeIndex === images.length - 1}
            aria-label="下一张"
            sx={{
              ...navButtonSx,
              right: 20,
              display: { xs: 'none', md: 'inline-flex' },
            }}
          >
            <ChevronRight sx={{ fontSize: 32 }} />
          </IconButton>
        </>
      )}

      <Box
        data-testid="lightbox-stage"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        sx={{
          width: '100%',
          height: '100%',
          px: { xs: '16px', md: '88px' },
          pt: { xs: '56px', md: '64px' },
          pb: { xs: '76px', md: '56px' },
          boxSizing: 'border-box',
          overflow: 'hidden',
          touchAction: 'manipulation',
        }}
      >
        <Box
          sx={{
            position: 'relative',
            width: '100%',
            height: '100%',
          }}
        >
          {renderSlot('a')}
          {renderSlot('b')}
        </Box>
      </Box>

      {(title || caption) && (
        <Box
          sx={{
            position: 'absolute',
            left: { xs: 16, md: 32 },
            bottom: 'calc(20px + env(safe-area-inset-bottom, 0px))',
            maxWidth: { xs: '62%', md: '60%' },
            zIndex: 2,
            pointerEvents: 'none',
          }}
        >
          {title && (
            <Typography
              sx={{
                fontSize: '0.85rem',
                lineHeight: 1.4,
                color: 'rgba(255,255,255,0.88)',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {title}
            </Typography>
          )}
          {caption && (
            <Typography
              sx={{
                fontSize: '0.72rem',
                lineHeight: 1.4,
                color: 'rgba(255,255,255,0.5)',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {caption}
            </Typography>
          )}
        </Box>
      )}

      {images.length > 1 && (
        <Box
          data-testid="lightbox-counter"
          sx={{
            position: 'absolute',
            right: { xs: 16, md: 32 },
            bottom: 'calc(20px + env(safe-area-inset-bottom, 0px))',
            bgcolor: 'transparent',
            p: 0,
            borderRadius: 0,
            fontSize: '0.75rem',
            lineHeight: 1.4,
            fontVariantNumeric: 'tabular-nums',
            color: 'rgba(255,255,255,0.55)',
            letterSpacing: '0.1em',
            zIndex: 2,
            pointerEvents: 'none',
          }}
        >
          {String(safeIndex + 1).padStart(2, '0')} / {String(images.length).padStart(2, '0')}
        </Box>
      )}
    </Dialog>
  );
}
