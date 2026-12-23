import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { Box, Typography, Container, Chip, Button, Skeleton, Alert, Stack } from '@mui/material';
import { ArrowBack, CalendarToday, LocationOn, CameraAlt, Home, ZoomIn } from '@mui/icons-material';
import { useRef, useState } from 'react';
import { useGSAP } from '@gsap/react';
import { gsap } from '@/utils/gsap';
import { useGalleryWork } from '@/hooks/useGalleryWork';
import SEOHead from '@/components/ui/SEOHead';
import ShareButton from '@/components/ui/ShareButton';
import Lightbox from '@/components/ui/Lightbox';
import ResponsiveImage from '@/components/ui/ResponsiveImage';
import { getImageSource, getImageSrcSet } from '@/utils/imageVariants';
import { prefersReducedMotion } from '@/utils/motion';
import { getFriendlyErrorMessage } from '@/utils/error';

const WorkDetailPage = () => {
  const { slug } = useParams<{ slug: string }>();
  const containerRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const location = useLocation();
  const fromState = (location.state as { from?: unknown } | null)?.from;
  const fromGallery = typeof fromState === 'string' && fromState.startsWith('/gallery') ? fromState : '/gallery';
  const { data: work, isLoading, isError, error, refetch } = useGalleryWork(slug || '');
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(0);

  useGSAP(() => {
    if (prefersReducedMotion() || !work || !containerRef.current) return;
    gsap.fromTo('.work-header',
      { y: 50, opacity: 0 },
      { y: 0, opacity: 1, duration: 1, ease: 'power3.out', clearProps: 'opacity,transform' },
    );
    const sections = gsap.utils.toArray<HTMLElement>('.work-section', containerRef.current);
    const triggers = sections.map((el) => gsap.fromTo(el,
      { y: 36, opacity: 0 },
      {
        y: 0,
        opacity: 1,
        duration: 0.8,
        ease: 'power3.out',
        clearProps: 'opacity,transform',
        scrollTrigger: {
          trigger: el,
          start: 'top 85%',
        },
      },
    ));
    return () => {
      triggers.forEach((tween) => {
        tween.scrollTrigger?.kill();
        tween.kill();
      });
    };
  }, { scope: containerRef, dependencies: [work] });

  if (isLoading) {
    return (
      <Box sx={{ bgcolor: '#050505', minHeight: '100vh', pt: { xs: 10, md: 15 }, pb: { xs: 8, md: 10 } }}>
        <Container maxWidth="lg">
          <Skeleton variant="text" width={200} height={40} sx={{ mb: 4, bgcolor: '#1a1a1a' }} />
          <Skeleton variant="text" width="60%" height={60} sx={{ mb: 2, bgcolor: '#1a1a1a' }} />
          <Skeleton variant="rectangular" width="100%" height={400} sx={{ mb: 4, bgcolor: '#1a1a1a' }} />
        </Container>
      </Box>
    );
  }

  const images = Array.from(
    new Set([work?.coverImage, ...(work?.images || [])].filter((url): url is string => Boolean(url))),
  );
  const extraImageEntries = images
    .map((url, index) => ({ url, index, variants: index === 0 ? work?.coverImageVariants : work?.imageVariants?.[index] }))
    .slice(1);

  if (isError || error || !work) {
    const status = (error as { status?: number; response?: { status?: number } } | null)?.status
      ?? (error as { response?: { status?: number } } | null)?.response?.status;
    const isNotFound = status === 404;
    return (
      <Box sx={{ bgcolor: '#050505', minHeight: '100vh', pt: { xs: 10, md: 15 }, pb: { xs: 8, md: 10 }, overflowX: 'clip' }}>
        <Container maxWidth="lg">
          <Stack direction="row" spacing={2} sx={{ mb: 4 }}>
            <Button
              onClick={() => navigate(fromGallery)}
              startIcon={<ArrowBack />}
              sx={{ color: '#EAEAEA', textTransform: 'none' }}
            >
              返回全部作品
            </Button>
            <Button
              onClick={() => navigate('/')}
              startIcon={<Home />}
              sx={{ color: '#EAEAEA', textTransform: 'none' }}
            >
              返回首页
            </Button>
          </Stack>
          {isNotFound ? (
            <Box sx={{ py: 8, textAlign: 'center', bgcolor: '#0a0a0a', borderRadius: 2, border: '1px solid rgba(255,255,255,0.06)' }}>
              <Typography variant="h4" sx={{ color: '#EAEAEA', mb: 2, fontWeight: 500 }}>
                该作品不存在或已下架
              </Typography>
              <Typography variant="body1" sx={{ color: 'text.secondary', mb: 4 }}>
                您可以前往画廊浏览其他精选摄影作品
              </Typography>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} justifyContent="center">
                <Button variant="contained" onClick={() => navigate('/gallery')} sx={{ bgcolor: 'primary.main', color: '#000', fontWeight: 600 }}>
                  查看全部作品
                </Button>
                <Button variant="outlined" onClick={() => navigate('/')} sx={{ color: '#EAEAEA' }}>
                  返回首页
                </Button>
              </Stack>
            </Box>
          ) : (
            <Box>
              <Alert severity="error" sx={{ bgcolor: '#1a1a1a', color: '#EAEAEA', mb: 3 }}>
                {getFriendlyErrorMessage(error, '作品加载失败，请稍后重试')}
              </Alert>
              <Button variant="outlined" onClick={() => refetch()} sx={{ color: 'primary.main', borderColor: 'primary.main' }}>
                重新加载
              </Button>
            </Box>
          )}
        </Container>
      </Box>
    );
  }

  return (
    <Box ref={containerRef} sx={{ bgcolor: '#050505', minHeight: '100vh', pt: { xs: 10, md: 15 }, pb: { xs: 8, md: 10 }, overflowX: 'clip' }}>
      <SEOHead
        title={work.title}
        description={work.summary}
        image={work.coverImage}
        url={`/gallery/${work.slug}`}
        type="article"
      />
      <Container maxWidth="lg">
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={{ xs: 0.5, sm: 2 }} sx={{ mb: 4, alignItems: { xs: 'flex-start', sm: 'center' } }}>
          <Button
            onClick={() => navigate(fromGallery)}
            startIcon={<ArrowBack />}
            sx={{ color: '#EAEAEA', textTransform: 'none', fontSize: '1rem', '&:hover': { color: 'primary.main' } }}
          >
            返回全部作品
          </Button>
          <Button
            onClick={() => navigate('/')}
            startIcon={<Home />}
            sx={{ color: '#EAEAEA', textTransform: 'none', fontSize: '1rem', '&:hover': { color: 'primary.main' } }}
          >
            返回首页
          </Button>
        </Stack>

        <Box className="work-header" sx={{ mb: 8 }}>
          <Stack direction="row" sx={{ mb: 3, flexWrap: 'wrap', gap: 1 }}>
            <Chip
              label={work.category?.name || '未分类'}
              sx={{
                bgcolor: 'rgba(224, 164, 88, 0.1)',
                color: 'primary.main',
                fontWeight: 500,
              }}
            />
            {work.tags.map((tag) => (
              <Chip key={tag} label={tag} sx={{ bgcolor: '#1a1a1a', color: '#888' }} />
            ))}
          </Stack>

          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: { xs: 'flex-start', sm: 'center' }, gap: 2 }}>
            <Typography variant="h1" sx={{ fontSize: { xs: '2.25rem', sm: '2.75rem', md: '4rem' }, fontWeight: 300, mb: 4, lineHeight: 1.2, minWidth: 0, overflowWrap: 'anywhere' }}>
              {work.title}
            </Typography>
            <Box sx={{ flexShrink: 0, mt: { xs: 0.5, sm: 1 } }}><ShareButton title={work.title} url={`/gallery/${work.slug}`} /></Box>
          </Box>

          <Typography variant="body1" sx={{ color: '#888', fontSize: '1.1rem', mb: 4, maxWidth: 800 }}>
            {work.summary}
          </Typography>

          <Stack direction="row" spacing={4} sx={{ flexWrap: 'wrap', gap: 2 }}>
            {work.location && (
              <Stack direction="row" spacing={1} alignItems="center">
                <LocationOn sx={{ color: 'primary.main', fontSize: 20 }} />
                <Typography variant="body2" sx={{ color: '#888' }}>{work.location}</Typography>
              </Stack>
            )}
            {work.shootDate && (
              <Stack direction="row" spacing={1} alignItems="center">
                <CalendarToday sx={{ color: 'primary.main', fontSize: 20 }} />
                <Typography variant="body2" sx={{ color: '#888' }}>
                  {new Date(work.shootDate).toLocaleDateString('zh-CN')}
                </Typography>
              </Stack>
            )}
            {work.cameraInfo && (
              <Stack direction="row" spacing={1} alignItems="center">
                <CameraAlt sx={{ color: 'primary.main', fontSize: 20 }} />
                <Typography variant="body2" sx={{ color: '#888' }}>{work.cameraInfo}</Typography>
              </Stack>
            )}
          </Stack>
        </Box>

        <Box
          className="work-section"
          onClick={() => { setLightboxIndex(0); setLightboxOpen(true); }}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setLightboxIndex(0); setLightboxOpen(true); } }}
          role="button"
          tabIndex={0}
          aria-label={`放大查看 ${work.title}`}
          sx={{
            position: 'relative',
            width: '100%',
            minHeight: { xs: 240, md: 420 },
            mb: 8,
            borderRadius: 1,
            overflow: 'hidden',
            bgcolor: '#0d0d0d',
            cursor: 'zoom-in',
            '&:hover .cover-zoom-hint': { bgcolor: 'rgba(0,0,0,0.75)', color: 'primary.main' },
          }}
        >
          <ResponsiveImage
            src={getImageSource(work.coverImage, work.coverImageVariants, 'medium')}
            fallbackSrc={work.coverImage}
            srcSet={getImageSrcSet(work.coverImageVariants, 'medium')}
            alt={work.title}
            sizes="(min-width: 1248px) 1104px, calc(100vw - 48px)"
            placeholderAspectRatio="16/9"
            sx={{
              width: '100%',
              height: 'auto',
              minHeight: { xs: 240, md: 420 },
              display: 'block',
              cursor: 'zoom-in',
              transition: 'opacity 0.3s',
              '&:hover': { opacity: 0.88 },
            }}
          />
          <Box
            className="cover-zoom-hint"
            sx={{
              position: 'absolute',
              right: { xs: 12, md: 20 },
              bottom: { xs: 12, md: 20 },
              display: 'inline-flex',
              alignItems: 'center',
              gap: 0.75,
              px: 1.75,
              py: 0.75,
              borderRadius: 999,
              bgcolor: 'rgba(0,0,0,0.6)',
              backdropFilter: 'blur(6px)',
              color: '#fff',
              fontSize: '0.85rem',
              pointerEvents: 'none',
              transition: 'background-color 0.25s ease, color 0.25s ease',
            }}
          >
            <ZoomIn sx={{ fontSize: 18 }} />
            放大查看
          </Box>
        </Box>

        {work.description && (
          <Box className="work-section" sx={{ mb: 8 }}>
            <Typography variant="h2" sx={{ fontSize: '1.5rem', fontWeight: 600, mb: 3, color: 'text.primary' }}>
              作品介绍
            </Typography>
            <Typography
              variant="body1"
              sx={{
                color: '#aaa',
                fontSize: '1.05rem',
                lineHeight: 1.85,
                maxWidth: { xs: '100%', md: 760 },
                whiteSpace: 'pre-line',
              }}
            >
              {work.description}
            </Typography>
          </Box>
        )}

        {extraImageEntries.length > 0 && (
          <Box className="work-section" sx={{ mb: 8 }}>
            <Typography variant="h2" sx={{ fontSize: '1.5rem', fontWeight: 600, mb: 3, color: 'text.primary' }}>
              更多图片
            </Typography>
            <Stack spacing={2}>
              {extraImageEntries.map(({ url, index, variants }) => (
                <ResponsiveImage
                  key={url}
                  src={getImageSource(url, variants, 'medium')}
                  fallbackSrc={url}
                  srcSet={getImageSrcSet(variants, 'medium')}
                  alt={`${work.title} - ${index + 1}`}
                  sizes="(min-width: 1248px) 1104px, calc(100vw - 48px)"
                  tabIndex={0}
                  role="button"
                  onClick={() => { setLightboxIndex(index); setLightboxOpen(true); }}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setLightboxIndex(index); setLightboxOpen(true); } }}
                  sx={{
                    width: '100%',
                    height: 'auto',
                    display: 'block',
                    cursor: 'pointer',
                    transition: 'opacity 0.3s',
                    '&:hover': { opacity: 0.85 },
                  }}
                />
              ))}
            </Stack>
          </Box>
        )}
      </Container>

      <Lightbox
        open={lightboxOpen}
        images={images}
        imageVariants={work.imageVariants}
        currentIndex={lightboxIndex}
        onClose={() => setLightboxOpen(false)}
        onNavigate={setLightboxIndex}
        alt={work.title}
      />
    </Box>
  );
};

export default WorkDetailPage;
