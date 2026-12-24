import { useRef, useEffect, useLayoutEffect, useCallback, useMemo } from 'react';
import type { FocusEvent } from 'react';
import { Box, Typography, Container, Button } from '@mui/material';
import { PhotoLibraryOutlined } from '@mui/icons-material';
import { useQuery } from '@tanstack/react-query';
import apiClient from '@/api/client';
import type { ImageVariants } from '@/types/api';
import { useNavigate, useLocation } from 'react-router-dom';
import ResponsiveImage from '@/components/ui/ResponsiveImage';
import { getImageSource, getImageSrcSet, getImageAspectRatio } from '@/utils/imageVariants';
import SectionSkeleton from '@/components/ui/SectionSkeleton';
import { scrollToPositionImmediate } from '@/utils/navigation';

interface FeaturedImageItem {
  key: string;
  slug: string;
  title: string;
  category: { name: string; slug: string } | null;
  imageCount: number;
  position?: number;
  displayImages: { url: string; variants: ImageVariants | null; position: number }[];
}

const formatCount = (value: number) => String(value).padStart(2, '0');

const GallerySection = () => {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const progressFillRef = useRef<HTMLDivElement>(null);
  const countLabelRef = useRef<HTMLSpanElement>(null);
  const lastCountLabelRef = useRef('');
  const mobileScrollerRef = useRef<HTMLDivElement>(null);
  const mobileProgressFillRef = useRef<HTMLDivElement>(null);
  const mobileRafRef = useRef<number>(0);
  const focusRafRef = useRef<number>(0);
  const focusRaf2Ref = useRef<number>(0);
  const navigate = useNavigate();
  const location = useLocation();
  const { data, isLoading } = useQuery({
    queryKey: ['gallery-featured-images', 8],
    queryFn: () => apiClient.get<{ items: FeaturedImageItem[] }>('/gallery/works/featured-images', { params: { limit: 8 } }),
  });
  const works = useMemo(() => data?.items ?? [], [data]);
  const workCount = works.length;
  const rafRef = useRef<number>(0);
  const isEmpty = !isLoading && workCount === 0;

  const computeWrapperHeight = useCallback(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return window.innerHeight;
    const maxTranslate = Math.max(0, scroller.scrollWidth - window.innerWidth);
    return window.innerHeight + maxTranslate;
  }, []);

  const updateHorizontalScroll = useCallback(() => {
    const wrapper = wrapperRef.current;
    const scroller = scrollerRef.current;
    if (!wrapper || !scroller || window.innerWidth < 900) return;

    const viewportHeight = window.innerHeight;
    const wrapperHeightPx = wrapper.getBoundingClientRect().height;
    const scrollableDistance = wrapperHeightPx - viewportHeight;
    if (scrollableDistance <= 0) return;

    const scrolled = -wrapper.getBoundingClientRect().top;
    const progress = Math.max(0, Math.min(1, scrolled / scrollableDistance));
    const maxTranslate = scroller.scrollWidth - window.innerWidth;

    if (progressFillRef.current) {
      progressFillRef.current.style.transform = `scaleX(${progress})`;
    }
    if (workCount > 0) {
      const maxIndex = workCount - 1;
      const index = Math.max(0, Math.min(maxIndex, Math.round(progress * maxIndex)));
      const label = `${formatCount(index + 1)} / ${formatCount(workCount)}`;
      if (countLabelRef.current && label !== lastCountLabelRef.current) {
        countLabelRef.current.textContent = label;
        lastCountLabelRef.current = label;
      }
    }

    if (maxTranslate <= 0) {
      scroller.style.transform = 'translateX(0px)';
      return;
    }

    scroller.style.transform = `translateX(${-progress * maxTranslate}px)`;
  }, [workCount]);

  useLayoutEffect(() => {
    if (isEmpty) return undefined;

    const measureAndSync = () => {
      const wrapper = wrapperRef.current;
      if (wrapper && window.innerWidth >= 900) {
        wrapper.style.height = `${computeWrapperHeight()}px`;
      }
      updateHorizontalScroll();
    };

    measureAndSync();

    const onScroll = () => {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(updateHorizontalScroll);
    };

    const onResize = () => {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(measureAndSync);
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);

    const ro = new ResizeObserver(measureAndSync);
    if (scrollerRef.current) ro.observe(scrollerRef.current);

    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      ro.disconnect();
      cancelAnimationFrame(rafRef.current);
    };
  }, [computeWrapperHeight, updateHorizontalScroll, works, isLoading, isEmpty]);

  useEffect(() => () => {
    cancelAnimationFrame(mobileRafRef.current);
    cancelAnimationFrame(focusRafRef.current);
    cancelAnimationFrame(focusRaf2Ref.current);
  }, []);

  const handleCardFocus = (event: FocusEvent<HTMLDivElement>) => {
    if (window.innerWidth < 900) return;
    const target = event.target instanceof HTMLElement ? event.target : null;
    const card = target?.closest<HTMLDivElement>('.gallery-item');
    if (!card) return;
    const wrapper = wrapperRef.current;
    const scroller = scrollerRef.current;
    if (!wrapper || !scroller) return;
    const stickyViewport = scroller.parentElement;

    const alignFocusedCard = () => {
      if (document.activeElement !== card || !card.matches(':focus-visible') || window.innerWidth < 900) return;
      if (stickyViewport) stickyViewport.scrollLeft = 0;

      const wrapperRect = wrapper.getBoundingClientRect();
      const wrapperTop = wrapperRect.top + window.scrollY;
      const scrollableDistance = wrapper.offsetHeight - window.innerHeight;
      const scrollerRect = scroller.getBoundingClientRect();
      const cardOffsetLeft = card.getBoundingClientRect().left - scrollerRect.left;
      const cardWidth = card.offsetWidth;
      const viewportWidth = window.innerWidth;
      const stickyLeft = stickyViewport ? stickyViewport.getBoundingClientRect().left : 0;
      const currentOffsetX = stickyLeft - scrollerRect.left;
      const visibleLeft = currentOffsetX + 24;
      const visibleRight = currentOffsetX + viewportWidth - 24;

      let targetScrollY: number;
      if (cardOffsetLeft < visibleLeft || cardOffsetLeft + cardWidth > visibleRight) {
        const centeredOffset = cardOffsetLeft + cardWidth / 2 - viewportWidth / 2;
        const maxTranslate = Math.max(0, scroller.scrollWidth - viewportWidth);
        const desiredOffsetX = Math.max(0, Math.min(maxTranslate, centeredOffset));
        targetScrollY = scrollableDistance > 0
          ? wrapperTop + Math.min(scrollableDistance, desiredOffsetX)
          : wrapperTop;
      } else {
        targetScrollY = Math.max(wrapperTop, Math.min(wrapperTop + scrollableDistance, window.scrollY));
      }

      if (Math.abs(targetScrollY - window.scrollY) > 1) {
        scrollToPositionImmediate(targetScrollY);
      }
      updateHorizontalScroll();
    };

    cancelAnimationFrame(focusRafRef.current);
    cancelAnimationFrame(focusRaf2Ref.current);
    focusRafRef.current = requestAnimationFrame(() => {
      alignFocusedCard();
      focusRaf2Ref.current = requestAnimationFrame(alignFocusedCard);
    });
  };

  const handleMobileScroll = useCallback(() => {
    cancelAnimationFrame(mobileRafRef.current);
    mobileRafRef.current = requestAnimationFrame(() => {
      const el = mobileScrollerRef.current;
      const fill = mobileProgressFillRef.current;
      if (!el || !fill) return;
      const maxScroll = el.scrollWidth - el.clientWidth;
      const progress = maxScroll > 0 ? Math.max(0, Math.min(1, el.scrollLeft / maxScroll)) : 0;
      fill.style.transform = `scaleX(${progress})`;
    });
  }, []);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      updateHorizontalScroll();
      handleMobileScroll();
    });
    return () => cancelAnimationFrame(frame);
  }, [works, isLoading, updateHorizontalScroll, handleMobileScroll]);

  const handleWorkClick = (slug: string) => {
    navigate(`/gallery/${slug}`, { state: { from: location.pathname + location.search + location.hash } });
  };

  const cardFrameSx = {
    flexShrink: 0,
    position: 'relative',
    bgcolor: 'transparent',
    borderRadius: 0,
    cursor: 'pointer',
    scrollSnapAlign: 'start' as const,
    '&:focus-visible': {
      outline: '1px solid rgba(224,164,88,0.6)',
      outlineOffset: '4px',
      boxShadow: 'none',
    },
    '&:hover img': {
      opacity: 0.9,
      transform: { xs: 'none', md: 'scale(1.02)' },
    },
  };

  const getCardSx = (isLandscape: boolean) => ({
    ...cardFrameSx,
    width: isLandscape
      ? { xs: 'min(88vw, 380px)', md: 'clamp(540px, 48vw, 720px)' }
      : { xs: 'min(76vw, 340px)', md: 'calc(min(54vh, 500px) * 3 / 4)' },
  });

  const skeletonCardSx = {
    ...cardFrameSx,
    cursor: 'default',
    width: { xs: 'min(76vw, 340px)', md: 420 },
    height: { xs: 'calc(min(88vw, 380px) * 2 / 3 + 68px)', md: 'calc(min(54vh, 500px) + 68px)' },
    minHeight: { xs: 0, md: 388 },
    '&:hover img': { opacity: 1, transform: 'none' },
  };

  const renderCardBody = (work: FeaturedImageItem) => {
    const displayImage = work.displayImages[0];
    const imageUrl = displayImage?.url || '';
    const imageVariants = displayImage?.variants ?? null;
    const position = displayImage?.position ?? work.position ?? 1;
    const isLandscape = getImageAspectRatio(imageVariants, 4 / 5) >= 1.2;
    return (
      <>
        <Box
          className="gallery-image-stage"
          data-orientation={isLandscape ? 'landscape' : 'portrait'}
          sx={{
            position: 'relative',
            width: '100%',
            aspectRatio: { xs: isLandscape ? '3 / 2' : '3 / 4', md: 'auto' },
            height: { xs: 'auto', md: 'min(54vh, 500px)' },
            minHeight: { xs: 0, md: 320 },
            overflow: 'hidden',
            bgcolor: '#000',
            borderRadius: 0,
          }}
        >
          <ResponsiveImage
            src={getImageSource(imageUrl, imageVariants, 'thumbnail')}
            fallbackSrc={imageUrl}
            srcSet={getImageSrcSet(imageVariants, 'thumbnail')}
            alt={`${work.title} ${position}`}
            sizes={isLandscape ? '(min-width: 900px) 691px, 88vw' : '(min-width: 900px) 365px, 76vw'}
            sx={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              display: 'block',
              borderRadius: 0,
              transition: 'opacity 0.4s ease, transform 0.6s ease',
            }}
          />
        </Box>
        <Box className="gallery-caption" sx={{ pt: 1.5, minHeight: 68, bgcolor: 'transparent' }}>
          <Box sx={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 1 }}>
            <Typography
              variant="caption"
              sx={{
                color: '#8C8C8C',
                display: 'block',
                fontSize: '0.75rem',
                fontWeight: 400,
                lineHeight: 1.4,
                minHeight: '1.05rem',
                letterSpacing: '0.04em',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                minWidth: 0,
              }}
            >
              {work.category?.name || ''}
            </Typography>
            {work.imageCount > 1 && (
              <Typography
                variant="caption"
                component="span"
                className="gallery-image-index"
                sx={{
                  color: '#8C8C8C',
                  flexShrink: 0,
                  fontSize: '0.72rem',
                  fontWeight: 400,
                  lineHeight: 1.4,
                  fontVariantNumeric: 'tabular-nums',
                  letterSpacing: '0.04em',
                  whiteSpace: 'nowrap',
                }}
              >
                {position}/{work.imageCount}
              </Typography>
            )}
          </Box>
          <Typography
            variant="body2"
            sx={{
              fontSize: '1rem',
              fontWeight: 500,
              color: '#EAEAEA',
              lineHeight: 1.45,
              letterSpacing: '0',
              mt: 0.25,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {work.title}
          </Typography>
        </Box>
      </>
    );
  };

  if (isEmpty) {
    return (
      <Box id="gallery" component="section" sx={{ py: { xs: 8, md: 9 }, bgcolor: '#060606' }}>
        <Container maxWidth="md">
          <Box
            sx={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              textAlign: 'center',
              py: 4,
              px: 3,
              border: '1px solid rgba(234,234,234,0.1)',
              borderRadius: 0,
              bgcolor: 'rgba(255,255,255,0.015)',
            }}
          >
            <PhotoLibraryOutlined sx={{ fontSize: 32, color: 'text.secondary', mb: 2 }} />
            <Typography variant="h4" sx={{ fontWeight: 500, fontSize: { xs: '1.25rem', md: '1.5rem' }, lineHeight: 1.4, mb: 1, textTransform: 'none' }}>精选作品整理中</Typography>
            <Typography variant="body2" sx={{ color: 'text.secondary', fontSize: '0.92rem', lineHeight: 1.7, mb: 3 }}>摄影作品正在陆续上架，欢迎前往画廊浏览全部内容。</Typography>
            <Button variant="outlined" onClick={() => navigate('/gallery')} className="interactable" sx={{ px: 4, py: 1.25, borderRadius: 0, textTransform: 'none' }}>
              前往画廊
            </Button>
          </Box>
        </Container>
      </Box>
    );
  }

  return (
    <>
      <Box id="gallery" sx={{ height: 0 }} />

      {/* 移动端：原生横向 swipe + scroll-snap */}
      <Box sx={{ display: { xs: 'block', md: 'none' }, bgcolor: '#060606', py: 6 }}>
        <Container maxWidth="xl" sx={{ mb: 4 }}>
          <Typography
            variant="h2"
            sx={{ display: 'flex', alignItems: 'baseline', flexWrap: 'wrap', columnGap: '0.85rem', rowGap: 0.5, mb: 2, textTransform: 'none' }}
          >
            <Box component="span" sx={{ fontSize: { xs: '2rem', md: '3rem' }, fontWeight: 600, lineHeight: 1.2, letterSpacing: '0.02em', color: '#EAEAEA' }}>
              画廊
            </Box>
            <Box
              component="span"
              sx={{
                fontFamily: "'Space Grotesk', sans-serif",
                fontSize: { xs: '1.05rem', md: '2rem' },
                fontWeight: 500,
                lineHeight: 1.2,
                letterSpacing: '0.12em',
                color: 'text.secondary',
              }}
            >
              GALLERY
            </Box>
          </Typography>
          <Typography variant="body1" sx={{ fontSize: { xs: '0.92rem', md: '1.05rem' }, lineHeight: 1.7, color: 'text.secondary' }}>
            精选作品集。在这里，光影不再是物理现象，而是叙事的语言。
          </Typography>
          {!isEmpty && (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mt: 1.5 }}>
              <Typography variant="caption" sx={{ color: 'primary.main', fontSize: '0.78rem', letterSpacing: '0.06em', lineHeight: 1.4 }}>左右滑动浏览 →</Typography>
              {!isLoading && workCount > 1 && (
                <Box data-testid="mobile-gallery-progress" sx={{ width: 96, height: 2, bgcolor: 'rgba(255,255,255,0.12)', borderRadius: 1, overflow: 'hidden' }}>
                  <Box
                    ref={mobileProgressFillRef}
                    sx={{ width: '100%', height: '100%', bgcolor: 'primary.main', transformOrigin: 'left center', transform: 'scaleX(0)', willChange: 'transform' }}
                  />
                </Box>
              )}
            </Box>
          )}
        </Container>
        <Box
          ref={mobileScrollerRef}
          data-testid="mobile-gallery-scroller"
          onScroll={handleMobileScroll}
          sx={{
            display: 'flex',
            gap: '1rem',
            px: { xs: '8vw', sm: '12.5vw' },
            overflowX: 'auto',
            overflowY: 'hidden',
            scrollSnapType: 'x mandatory',
            scrollPadding: { xs: '8vw', sm: '12.5vw' },
            WebkitOverflowScrolling: 'touch',
            pb: 2,
            '&::-webkit-scrollbar': { display: 'none' },
            scrollbarWidth: 'none',
          }}
        >
          {isLoading
            ? <SectionSkeleton
                count={8}
                variant="rectangular"
                layout="horizontal"
                itemSx={skeletonCardSx}
                containerSx={{ gap: '1rem' }}
              />
            : works.map((work) => (
                <Box
                  key={work.key}
                  className="interactable gallery-item"
                  role="button"
                  tabIndex={0}
                  onClick={() => handleWorkClick(work.slug)}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleWorkClick(work.slug); } }}
                  sx={getCardSx(getImageAspectRatio(work.displayImages[0]?.variants, 4 / 5) >= 1.2)}
                >
                  {renderCardBody(work)}
                </Box>
              ))}
        </Box>
      </Box>

      {/* 桌面端：sticky pin 横滚 */}
      <Box ref={wrapperRef} sx={{ display: { xs: 'none', md: 'block' }, position: 'relative', height: '200vh' }}>
        <Box
          sx={{
            height: '100vh',
            overflow: 'hidden',
            bgcolor: '#060606',
            position: 'sticky',
            top: 0,
            pt: '88px',
            pb: 3,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'flex-start',
          }}
        >
          <Container
            maxWidth="xl"
            sx={{
              mb: 4,
              flexShrink: 0,
              display: 'flex',
              alignItems: 'flex-end',
              justifyContent: 'space-between',
              gap: 3,
            }}
          >
            <Box>
              <Typography
                variant="h2"
                sx={{
                  display: 'flex',
                  alignItems: 'baseline',
                  columnGap: '0.85rem',
                  mb: 2,
                  textTransform: 'none',
                  '@media (max-height: 800px)': { mb: 1.5 },
                }}
              >
                <Box component="span" sx={{ fontSize: { xs: '2rem', md: '3rem' }, fontWeight: 600, lineHeight: 1.2, letterSpacing: '0.02em', color: '#EAEAEA', '@media (max-height: 800px)': { fontSize: '2.25rem' } }}>
                  画廊
                </Box>
                <Box
                  component="span"
                  sx={{
                    fontFamily: "'Space Grotesk', sans-serif",
                    fontSize: { xs: '1.05rem', md: '2rem' },
                    fontWeight: 500,
                    lineHeight: 1.2,
                    letterSpacing: '0.12em',
                    color: 'text.secondary',
                    '@media (max-height: 800px)': { fontSize: '1.5rem' },
                  }}
                >
                  GALLERY
                </Box>
              </Typography>
              <Typography variant="body1" sx={{ fontSize: { xs: '0.92rem', md: '1.05rem' }, lineHeight: 1.7, color: 'text.secondary' }}>
                精选作品集。在这里，光影不再是物理现象，而是叙事的语言。
              </Typography>
            </Box>
            {!isLoading && workCount > 1 && (
              <Box data-testid="gallery-progress" sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 1, pb: 0.5, flexShrink: 0 }}>
                <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.75rem', letterSpacing: '0.04em', lineHeight: 1.2 }}>
                  滚动浏览作品 →
                </Typography>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                  <Box data-testid="gallery-progress-track" sx={{ width: 160, height: 2, bgcolor: 'rgba(255,255,255,0.12)', borderRadius: 1, overflow: 'hidden' }}>
                    <Box
                      ref={progressFillRef}
                      data-testid="gallery-progress-fill"
                      sx={{ width: '100%', height: '100%', bgcolor: 'primary.main', transformOrigin: 'left center', transform: 'scaleX(0)', willChange: 'transform' }}
                    />
                  </Box>
                  <Typography
                    variant="caption"
                    sx={{ fontFamily: "'Space Grotesk', sans-serif", color: 'text.secondary', fontSize: '0.75rem', fontVariantNumeric: 'tabular-nums', letterSpacing: '0.08em', lineHeight: 1.2 }}
                  >
                    <Box component="span" ref={countLabelRef} data-testid="gallery-progress-count" sx={{ color: 'text.primary', fontWeight: 500 }}>
                      {`01 / ${formatCount(workCount)}`}
                    </Box>
                  </Typography>
                </Box>
              </Box>
            )}
          </Container>
          <Box
            ref={scrollerRef}
            data-testid="desktop-gallery-scroller"
            onFocusCapture={handleCardFocus}
            sx={{ display: 'flex', gap: '2rem', px: 4, width: 'max-content', willChange: 'transform' }}
          >
            {isLoading
              ? <SectionSkeleton
                  count={8}
                  variant="rectangular"
                  layout="horizontal"
                  itemSx={skeletonCardSx}
                  containerSx={{ gap: '2rem', px: 4, width: 'max-content' }}
                />
              : works.map((work) => (
                  <Box
                    key={work.key}
                    className="interactable gallery-item"
                    role="button"
                    tabIndex={0}
                    onClick={() => handleWorkClick(work.slug)}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleWorkClick(work.slug); } }}
                    sx={getCardSx(getImageAspectRatio(work.displayImages[0]?.variants, 4 / 5) >= 1.2)}
                  >
                    {renderCardBody(work)}
                  </Box>
                ))}
          </Box>
        </Box>
      </Box>

      <Box sx={{ bgcolor: '#060606', pt: { xs: 3, md: 2 }, pb: { xs: 6, md: 8 } }}>
        <Container maxWidth="xl">
          <Button variant="outlined" onClick={() => navigate('/gallery')} className="interactable" sx={{ px: 3.5, py: 1.25, borderRadius: 0, textTransform: 'none' }}>
            查看全部作品
          </Button>
        </Container>
      </Box>
    </>
  );
};

export default GallerySection;
