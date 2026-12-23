import { useRef, useLayoutEffect, useCallback, useMemo } from 'react';
import { Box, Typography, Container, Button } from '@mui/material';
import { PhotoLibraryOutlined } from '@mui/icons-material';
import { useGalleryWorks } from '@/hooks/useGalleryWorks';
import { useNavigate } from 'react-router-dom';
import ResponsiveImage from '@/components/ui/ResponsiveImage';
import { getImageSource, getImageSrcSet } from '@/utils/imageVariants';
import SectionSkeleton from '@/components/ui/SectionSkeleton';

const GallerySection = () => {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const { data, isLoading } = useGalleryWorks({ featured: true, pageSize: 8 });
  const works = useMemo(() => data?.items ?? [], [data]);
  const rafRef = useRef<number>(0);
  const isEmpty = !isLoading && works.length === 0;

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
    if (maxTranslate <= 0) {
      scroller.style.transform = 'translateX(0px)';
      return;
    }

    scroller.style.transform = `translateX(${-progress * maxTranslate}px)`;
  }, []);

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

  const handleWorkClick = (slug: string) => {
    navigate(`/gallery/${slug}`);
  };

  const cardSx = {
    width: { xs: 'min(76vw, 340px)', md: 400 },
    height: { xs: 'min(62svh, 480px)', md: 'min(600px, 56vh)' },
    minHeight: { xs: 300, md: 340 },
    flexShrink: 0,
    position: 'relative',
    overflow: 'hidden',
    borderRadius: 1,
    bgcolor: '#111',
    cursor: 'pointer',
    transition: 'transform 0.5s cubic-bezier(0.165,0.84,0.44,1), box-shadow 0.5s ease',
    scrollSnapAlign: 'center' as const,
    '&:hover': {
      transform: { xs: 'none', md: 'translateY(-8px)' },
      boxShadow: { xs: 'none', md: '0 20px 40px rgba(0,0,0,0.5)' },
    },
    '&:hover img': { transform: { xs: 'none', md: 'scale(1.08)' } },
    '&:hover .gallery-summary': { maxHeight: 80, opacity: 1, mt: 1 },
  };

  const infoOverlaySx = {
    position: 'absolute',
    bottom: 0,
    left: 0,
    width: '100%',
    p: { xs: 2.5, md: 3 },
    background: 'linear-gradient(to top, rgba(0,0,0,0.88) 0%, rgba(0,0,0,0.45) 65%, transparent 100%)',
  };

  const renderCardBody = (work: (typeof works)[number]) => (
    <>
      <ResponsiveImage
        src={getImageSource(work.coverImage, work.coverImageVariants, 'thumbnail')}
        fallbackSrc={work.coverImage}
        srcSet={getImageSrcSet(work.coverImageVariants, 'thumbnail')}
        alt={work.title}
        sizes="(min-width: 900px) 400px, min(76vw, 340px)"
        sx={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', transition: 'transform 0.7s cubic-bezier(0.165,0.84,0.44,1)' }}
      />
      <Box className="gallery-info" sx={infoOverlaySx}>
        {work.category?.name && (
          <Typography variant="caption" sx={{ color: 'primary.main', display: 'block', mb: 0.5, letterSpacing: '0.08em' }}>
            {work.category.name}
          </Typography>
        )}
        <Typography variant="h6" sx={{ fontSize: '1.15rem', fontWeight: 600, lineHeight: 1.3, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
          {work.title}
        </Typography>
        {work.summary && (
          <Typography
            className="gallery-summary"
            variant="body2"
            sx={{
              color: 'rgba(234,234,234,0.85)',
              maxHeight: 0,
              opacity: 0,
              overflow: 'hidden',
              transition: 'max-height 0.35s ease, opacity 0.35s ease, margin-top 0.35s ease',
              display: '-webkit-box',
              WebkitLineClamp: 2,
              WebkitBoxOrient: 'vertical',
            }}
          >
            {work.summary}
          </Typography>
        )}
      </Box>
    </>
  );

  if (isEmpty) {
    return (
      <Box id="gallery" component="section" sx={{ py: { xs: 8, md: 9 }, bgcolor: '#050505' }}>
        <Container maxWidth="md">
          <Box
            sx={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              textAlign: 'center',
              py: 4,
              px: 3,
              border: '1px dashed rgba(224,164,88,0.25)',
              borderRadius: 2,
              bgcolor: 'rgba(255,255,255,0.02)',
            }}
          >
            <PhotoLibraryOutlined sx={{ fontSize: 48, color: 'primary.main', mb: 2 }} />
            <Typography variant="h4" sx={{ fontWeight: 600, fontSize: '1.5rem', mb: 1 }}>精选作品整理中</Typography>
            <Typography variant="body2" sx={{ color: 'text.secondary', mb: 3 }}>摄影作品正在陆续上架，欢迎前往画廊浏览全部内容。</Typography>
            <Button variant="outlined" onClick={() => navigate('/gallery')} className="interactable" sx={{ px: 4, py: 1.25, borderRadius: '50px', borderColor: 'rgba(224,164,88,0.4)', color: 'primary.main', textTransform: 'none', '&:hover': { borderColor: 'primary.main', bgcolor: 'rgba(224,164,88,0.08)' } }}>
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
      <Box sx={{ display: { xs: 'block', md: 'none' }, bgcolor: '#050505', py: 6 }}>
        <Container maxWidth="xl" sx={{ mb: 4 }}>
          <Typography variant="h2" sx={{ fontSize: '2.5rem', fontWeight: 600, mb: 2 }}>画廊 Gallery</Typography>
          <Typography variant="body1" color="text.secondary">精选作品集。在这里，光影不再是物理现象，而是叙事的语言。</Typography>
          <Typography variant="caption" sx={{ display: 'block', mt: 1.5, color: 'primary.main', letterSpacing: '0.08em' }}>左右滑动浏览 →</Typography>
        </Container>
        <Box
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
                itemSx={cardSx}
                containerSx={{ gap: '1rem' }}
              />
            : works.map((work) => (
                <Box
                  key={work.id}
                  className="interactable gallery-item"
                  role="button"
                  tabIndex={0}
                  onClick={() => handleWorkClick(work.slug)}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleWorkClick(work.slug); } }}
                  sx={cardSx}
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
            bgcolor: '#050505',
            position: 'sticky',
            top: 0,
            pt: '88px',
            pb: 3,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'flex-start',
          }}
        >
          <Container maxWidth="xl" sx={{ mb: 4, flexShrink: 0 }}>
            <Typography variant="h2" sx={{ fontSize: { md: '4rem' }, fontWeight: 600, mb: 2, '@media (max-height: 800px)': { fontSize: '2.5rem', mb: 1.5 } }}>画廊 Gallery</Typography>
            <Typography variant="body1" color="text.secondary">精选作品集。在这里，光影不再是物理现象，而是叙事的语言。</Typography>
          </Container>
          <Box ref={scrollerRef} sx={{ display: 'flex', gap: '2rem', px: 4, width: 'max-content', willChange: 'transform' }}>
            {isLoading
              ? <SectionSkeleton
                  count={8}
                  variant="rectangular"
                  layout="horizontal"
                  itemSx={cardSx}
                  containerSx={{ gap: '2rem', px: 4, width: 'max-content' }}
                />
              : works.map((work) => (
                  <Box
                    key={work.id}
                    className="interactable gallery-item"
                    role="button"
                    tabIndex={0}
                    onClick={() => handleWorkClick(work.slug)}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleWorkClick(work.slug); } }}
                    sx={cardSx}
                  >
                    {renderCardBody(work)}
                  </Box>
                ))}
          </Box>
        </Box>
      </Box>

      <Box sx={{ display: 'flex', justifyContent: 'center', py: 8, bgcolor: '#050505' }}>
        <Button variant="outlined" onClick={() => navigate('/gallery')} className="interactable" sx={{ px: 4, py: 1.5, borderRadius: '50px', borderColor: 'rgba(255,255,255,0.2)', color: 'text.primary', textTransform: 'none', fontSize: '1rem', '&:hover': { borderColor: 'primary.main', bgcolor: 'rgba(255,255,255,0.05)' } }}>
          查看全部作品
        </Button>
      </Box>
    </>
  );
};

export default GallerySection;
