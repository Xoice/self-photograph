import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { Box, Typography, Container, Button, Skeleton, Alert, Stack } from '@mui/material';
import { ArrowBack, Home } from '@mui/icons-material';
import { useState } from 'react';
import { useGalleryWork } from '@/hooks/useGalleryWork';
import SEOHead from '@/components/ui/SEOHead';
import ShareButton from '@/components/ui/ShareButton';
import Lightbox from '@/components/ui/Lightbox';
import ResponsiveImage from '@/components/ui/ResponsiveImage';
import { getImageSource, getImageSrcSet, getImageAspectRatio } from '@/utils/imageVariants';
import { goBackWithFallback } from '@/utils/navigation';
import { getFriendlyErrorMessage } from '@/utils/error';
import type { ImageVariants } from '@/types/api';

const formatShootDate = (value?: string | null) => {
  if (!value) return '';
  const datePart = value.split('T')[0];
  return /^\d{4}-\d{2}-\d{2}$/.test(datePart) ? datePart.replace(/-/g, '.') : datePart;
};

const WorkDetailPage = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const fromState = (location.state as { from?: unknown } | null)?.from;
  const fromGallery = typeof fromState === 'string' && (fromState.startsWith('/gallery') || fromState.startsWith('/#') || fromState === '/') ? fromState : '/gallery';
  const { data: work, isLoading, isError, error, refetch } = useGalleryWork(slug || '');
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(0);

  if (isLoading) {
    return (
      <Box sx={{ bgcolor: '#050505', minHeight: '100vh', pt: { xs: 11, md: 13 }, pb: { xs: 8, md: 10 } }}>
        <Box sx={{ maxWidth: 1104, mx: 'auto', px: { xs: 2.5, md: 4 } }}>
          <Skeleton variant="text" width={140} height={28} sx={{ mb: 3, bgcolor: '#141414' }} />
          <Skeleton variant="rectangular" width="100%" height={460} sx={{ mb: 4, bgcolor: '#101010', borderRadius: 0 }} />
          <Skeleton variant="text" width="45%" height={36} sx={{ bgcolor: '#141414' }} />
        </Box>
      </Box>
    );
  }

  const variantsByUrl = new Map<string, ImageVariants | null>();
  (work?.images || []).forEach((url, i) => {
    if (!variantsByUrl.has(url)) variantsByUrl.set(url, work?.imageVariants?.[i] ?? null);
  });
  if (work?.coverImage) {
    variantsByUrl.set(work.coverImage, work.coverImageVariants ?? variantsByUrl.get(work.coverImage) ?? null);
  }
  const galleryImages = Array.from(
    new Set(
      [
        work?.coverImage,
        ...(work?.images || []).filter((url) => url !== work?.coverImage),
      ].filter((url): url is string => Boolean(url)),
    ),
  );
  const galleryVariants = galleryImages.map((url) => variantsByUrl.get(url) ?? {
    original: url,
    thumbnail: null,
    medium: null,
    detail: null,
  });
  const extraImageEntries = galleryImages
    .slice(1)
    .map((url, i) => ({ url, index: i + 1, variants: variantsByUrl.get(url) }));

  if (isError || error || !work) {
    const status = (error as { status?: number; response?: { status?: number } } | null)?.status
      ?? (error as { response?: { status?: number } } | null)?.response?.status;
    const isNotFound = status === 404;
    return (
      <Box sx={{ bgcolor: '#050505', minHeight: '100vh', pt: { xs: 10, md: 15 }, pb: { xs: 8, md: 10 }, overflowX: 'clip' }}>
        <Container maxWidth="lg">
          <Stack direction="row" spacing={2} sx={{ mb: 4 }}>
            <Button
              variant="text"
              onClick={() => goBackWithFallback(navigate, fromGallery)}
              startIcon={<ArrowBack />}
              sx={{ color: 'text.secondary', borderRadius: 0 }}
            >
              返回全部作品
            </Button>
            <Button
              variant="text"
              onClick={() => navigate('/')}
              startIcon={<Home />}
              sx={{ color: 'text.secondary', borderRadius: 0 }}
            >
              返回首页
            </Button>
          </Stack>
          {isNotFound ? (
            <Box sx={{ py: 8, textAlign: 'center', bgcolor: '#0a0a0a', borderRadius: 0, border: '1px solid rgba(255,255,255,0.06)' }}>
              <Typography variant="h4" sx={{ color: '#EAEAEA', mb: 2, fontWeight: 500, fontSize: { xs: '1.5rem', md: '2rem' }, textTransform: 'none' }}>
                该作品不存在或已下架
              </Typography>
              <Typography variant="body1" sx={{ color: 'text.secondary', mb: 4 }}>
                您可以前往画廊浏览其他精选摄影作品
              </Typography>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} justifyContent="center">
                <Button variant="contained" onClick={() => navigate('/gallery')} sx={{ borderRadius: 0 }}>
                  查看全部作品
                </Button>
                <Button variant="outlined" onClick={() => navigate('/')} sx={{ borderRadius: 0 }}>
                  返回首页
                </Button>
              </Stack>
            </Box>
          ) : (
            <Box>
              <Alert severity="error" sx={{ bgcolor: '#1a1a1a', color: '#EAEAEA', borderRadius: '2px', mb: 3 }}>
                {getFriendlyErrorMessage(error, '作品加载失败，请稍后重试')}
              </Alert>
              <Button variant="contained" onClick={() => refetch()} sx={{ borderRadius: 0 }}>
                重新加载
              </Button>
            </Box>
          )}
        </Container>
      </Box>
    );
  }

  const formattedDate = formatShootDate(work.shootDate);
  const galleryCaption = [formattedDate, work.location, work.cameraInfo].filter(Boolean).join(' · ');
  const metaText = [
    work.category?.name,
    galleryCaption,
    galleryImages.length > 1 ? `共 ${galleryImages.length} 张` : '',
  ].filter(Boolean).join(' · ');
  const coverVariants = work.coverImageVariants;
  const coverWidth = coverVariants?.width;
  const coverHeight = coverVariants?.height;
  const hasCoverDims = typeof coverWidth === 'number' && coverWidth > 0 && typeof coverHeight === 'number' && coverHeight > 0;
  const coverRatio = getImageAspectRatio(coverVariants, 4 / 3);
  const isPortraitCover = coverRatio < 1;

  const openLightboxAt = (index: number) => {
    setLightboxIndex(index);
    setLightboxOpen(true);
  };

  return (
    <Box sx={{ bgcolor: '#050505', minHeight: '100vh', pt: { xs: 13, md: 14 }, pb: { xs: 10, md: 14 }, overflowX: 'clip' }}>
      <SEOHead
        title={work.title}
        description={work.summary}
        image={work.coverImage}
        url={`/gallery/${work.slug}`}
        type="article"
      />
      <Box sx={{ maxWidth: 1104, mx: 'auto', px: { xs: 2.5, md: 4 } }}>
        <Box
          component="nav"
          aria-label="作品导航"
          sx={{ height: 44, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
        >
          <Box
            component="button"
            type="button"
            onClick={() => goBackWithFallback(navigate, fromGallery)}
            sx={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              p: 0,
              border: 'none',
              outline: 'none',
              bgcolor: 'transparent',
              boxShadow: 'none',
              color: '#9E9E9E',
              fontSize: '0.85rem',
              fontFamily: 'inherit',
              lineHeight: 1.4,
              cursor: 'pointer',
              textDecoration: 'none',
              transition: 'color 0.2s ease',
              '&:hover': { color: '#EAEAEA', bgcolor: 'transparent' },
              '&:focus-visible': { color: '#EAEAEA' },
            }}
          >
            <ArrowBack sx={{ fontSize: 16 }} />
            返回画廊
          </Box>
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              '& .MuiIconButton-root': {
                color: '#9E9E9E',
                p: 0.75,
                borderRadius: 0,
                border: 'none',
                bgcolor: 'transparent',
                '&:hover': { color: '#EAEAEA', bgcolor: 'transparent' },
              },
              '& .MuiSvgIcon-root': { fontSize: 19 },
            }}
          >
            <ShareButton title={work.title} url={`/gallery/${work.slug}`} />
          </Box>
        </Box>

        <Box
          sx={{
            mt: { xs: 2, md: 3 },
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            width: '100%',
          }}
        >
          <Box
            onClick={() => openLightboxAt(0)}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openLightboxAt(0); } }}
            role="button"
            tabIndex={0}
            aria-label={`查看大图 ${work.title}`}
            sx={{
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              width: isPortraitCover ? 'auto' : '100%',
              maxWidth: '100%',
              borderRadius: 0,
              bgcolor: 'transparent',
              cursor: 'zoom-in',
              '&:focus-visible': { outline: '1px solid rgba(224,164,88,0.55)', outlineOffset: 4 },
            }}
          >
            <ResponsiveImage
              src={getImageSource(work.coverImage, coverVariants, 'medium')}
              fallbackSrc={work.coverImage}
              srcSet={getImageSrcSet(coverVariants, 'medium')}
              alt={work.title}
              lazy={false}
              fetchPriority="high"
              sizes="(min-width: 1104px) 1040px, calc(100vw - 40px)"
              placeholderAspectRatio={hasCoverDims ? `${coverWidth} / ${coverHeight}` : undefined}
              sx={hasCoverDims
                ? isPortraitCover
                  ? {
                      display: 'block',
                      width: 'auto',
                      height: { xs: '62svh', md: '78vh' },
                      maxWidth: '100%',
                      maxHeight: { xs: '62svh', md: '78vh' },
                      aspectRatio: `${coverWidth} / ${coverHeight}`,
                      objectFit: 'contain',
                      borderRadius: 0,
                      border: 'none',
                      bgcolor: '#050505',
                    }
                  : {
                      display: 'block',
                      width: '100%',
                      height: 'auto',
                      maxWidth: '100%',
                      maxHeight: { xs: '62svh', md: '78vh' },
                      aspectRatio: `${coverWidth} / ${coverHeight}`,
                      objectFit: 'contain',
                      borderRadius: 0,
                      border: 'none',
                      bgcolor: '#050505',
                    }
                : {
                    display: 'block',
                    width: '100%',
                    height: 'auto',
                    maxWidth: '100%',
                    maxHeight: { xs: '62svh', md: '78vh' },
                    minHeight: { xs: 200, md: 320 },
                    objectFit: 'contain',
                    borderRadius: 0,
                    border: 'none',
                    bgcolor: '#050505',
                  }}
            />
          </Box>
        </Box>

        <Box component="figure" sx={{ m: 0, mt: { xs: 3, md: 4.5 } }}>
          <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, alignItems: { xs: 'flex-start', sm: 'baseline' }, justifyContent: 'space-between', gap: { xs: 0.5, sm: 2 } }}>
            <Typography
              component="h1"
              variant="h1"
              sx={{
                fontSize: { xs: '1.625rem', md: '2rem' },
                fontWeight: 500,
                lineHeight: 1.35,
                letterSpacing: '0.01em',
                textTransform: 'none',
                overflowWrap: 'break-word',
                wordBreak: 'normal',
                textWrap: 'balance',
                color: '#EAEAEA',
                m: 0,
                minWidth: 0,
              }}
            >
              {work.title}
            </Typography>
          </Box>

          {metaText && (
            <Typography
              variant="body2"
              component="p"
              sx={{
                m: 0,
                mt: 1.25,
                fontSize: '0.8125rem',
                lineHeight: 1.7,
                color: '#A0A0A0',
                fontVariantNumeric: 'tabular-nums',
                letterSpacing: '0.02em',
                textAutospace: 'normal',
                overflowWrap: 'break-word',
              }}
            >
              {metaText}
            </Typography>
          )}

          {work.tags.length > 0 && (
            <Box sx={{ mt: 2, display: 'flex', flexWrap: 'wrap', columnGap: '14px', rowGap: '6px' }}>
              {work.tags.map((tag) => (
                <Typography
                  key={tag}
                  component="span"
                  sx={{ fontSize: '0.78rem', lineHeight: 1.5, color: '#8C8C8C', letterSpacing: '0.02em' }}
                >
                  #{tag}
                </Typography>
              ))}
            </Box>
          )}
        </Box>

        {(work.description || work.summary) && (
          <Box component="section" sx={{ mt: { xs: 6, md: 8 } }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 3 }}>
              <Box sx={{ width: 24, height: '1px', bgcolor: 'rgba(224,164,88,0.65)', flexShrink: 0 }} />
              <Typography
                component="h2"
                variant="body2"
                sx={{ m: 0, fontSize: '0.72rem', fontWeight: 400, lineHeight: 1.5, letterSpacing: '0.18em', color: '#888', textTransform: 'none' }}
              >
                手记 / NOTES
              </Typography>
            </Box>
            <Typography
              component="div"
              variant="body1"
              sx={{
                color: 'rgba(234,234,234,0.78)',
                fontSize: '1rem',
                lineHeight: 1.9,
                letterSpacing: '0.01em',
                textAutospace: 'normal',
                maxWidth: '600px',
                whiteSpace: 'pre-line',
              }}
            >
              {work.description || work.summary}
            </Typography>
          </Box>
        )}

        {extraImageEntries.length > 0 && (
          <Box component="section" sx={{ borderTop: '1px solid rgba(255,255,255,0.08)', pt: 6, mt: { xs: 8, md: 10 } }}>
            <Typography
              component="h2"
              variant="body2"
              sx={{ m: 0, mb: 5, fontSize: '0.72rem', fontWeight: 400, lineHeight: 1.5, letterSpacing: '0.18em', color: '#888', textTransform: 'none' }}
            >
              更多图片
            </Typography>
            <Stack spacing={{ xs: '40px', md: '56px' }}>
              {extraImageEntries.map(({ url, index, variants }, extraIndex) => {
                const vw = variants?.width;
                const vh = variants?.height;
                const hasDims = typeof vw === 'number' && vw > 0 && typeof vh === 'number' && vh > 0;
                const isPortrait = hasDims && vw / vh < 1;
                return (
                  <Box
                    key={url}
                    onClick={() => openLightboxAt(index)}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openLightboxAt(index); } }}
                    role="button"
                    tabIndex={0}
                    aria-label={`查看大图 ${work.title} ${extraIndex + 2}`}
                    sx={{
                      display: 'flex',
                      justifyContent: 'center',
                      alignItems: 'center',
                      width: '100%',
                      cursor: 'zoom-in',
                      '&:focus-visible': { outline: '1px solid rgba(224,164,88,0.55)', outlineOffset: 4 },
                    }}
                  >
                    <ResponsiveImage
                      src={getImageSource(url, variants, 'medium')}
                      fallbackSrc={url}
                      srcSet={getImageSrcSet(variants, 'medium')}
                      alt={`${work.title} ${extraIndex + 2}`}
                      sizes="(min-width: 1104px) 1040px, calc(100vw - 40px)"
                      placeholderAspectRatio={hasDims ? `${vw} / ${vh}` : undefined}
                      sx={{
                        display: 'block',
                        width: isPortrait ? 'auto' : '100%',
                        height: isPortrait ? '80vh' : 'auto',
                        maxWidth: '100%',
                        maxHeight: '80vh',
                        ...(hasDims ? { aspectRatio: `${vw} / ${vh}` } : {}),
                        objectFit: 'contain',
                        borderRadius: 0,
                        border: 'none',
                        bgcolor: '#050505',
                        cursor: 'zoom-in',
                      }}
                    />
                  </Box>
                );
              })}
            </Stack>
          </Box>
        )}
      </Box>

      <Lightbox
        open={lightboxOpen}
        images={galleryImages}
        imageVariants={galleryVariants}
        currentIndex={lightboxIndex}
        onClose={() => setLightboxOpen(false)}
        onNavigate={setLightboxIndex}
        alt={work.title}
        title={work.title}
        caption={galleryCaption}
      />
    </Box>
  );
};

export default WorkDetailPage;
