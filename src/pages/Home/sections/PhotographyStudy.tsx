import { Box, Typography, Container, Button, Stack, Grid, Link } from '@mui/material';
import { CalendarToday, LocationOn, PhotoCameraOutlined, SchoolOutlined } from '@mui/icons-material';
import TagChip from '@/components/ui/TagChip';
import { useRef, useEffect } from 'react';
import { useNavigate, useLocation, Link as RouterLink } from 'react-router-dom';
import { useGSAP } from '@gsap/react';
import { gsap, ScrollTrigger } from '@/utils/gsap';
import { useWorkshops } from '@/hooks/useWorkshops';
import type { WorkshopSummary, WorkshopStatus } from '@/types/api';
import ResponsiveImage from '@/components/ui/ResponsiveImage';
import { getImageSource, getImageSrcSet, isPlaceholderImage } from '@/utils/imageVariants';
import { prefersReducedMotion } from '@/utils/motion';
import SectionSkeleton from '@/components/ui/SectionSkeleton';

const statusMap: Record<WorkshopStatus, string> = {
  draft: '草稿',
  published: '已发布',
  registration_open: '报名中',
  full: '已满员',
  closed: '已结束',
};

const bannerHeightSx = {
  xs: '62svh',
  md: '72vh',
};

const bannerMinHeightSx = { xs: '420px', md: '480px' };
const bannerMaxHeightSx = { xs: '560px', md: '720px' };

const formatCompactDate = (dateStr: string) => {
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return null;
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return { year: d.getFullYear(), month, day };
};

const formatDateRange = (startStr: string, endStr?: string | null) => {
  const start = formatCompactDate(startStr);
  if (!start) return null;
  const startLabel = `${start.year}.${start.month}.${start.day}`;
  if (!endStr) return startLabel;
  const end = formatCompactDate(endStr);
  if (!end) return startLabel;
  const endLabel = end.year === start.year
    ? `${end.month}.${end.day}`
    : `${end.year}.${end.month}.${end.day}`;
  return `${startLabel} – ${endLabel}`;
};

const PriceLabel = ({ priceText, compact = false }: { priceText: string; compact?: boolean }) => {
  const unitMatch = priceText.match(/^(.*?)(\s*\/.*)$/);
  const amount = unitMatch ? unitMatch[1] : priceText;
  const unit = unitMatch ? unitMatch[2] : '';
  return (
    <Box
      component="span"
      sx={{
        display: 'inline-flex',
        alignItems: 'baseline',
        gap: 0.5,
        color: 'primary.main',
        fontWeight: 600,
        fontSize: compact ? '1.2rem' : { xs: '1.15rem', md: '1.35rem' },
        fontFamily: "'Space Grotesk', 'Noto Sans SC', sans-serif",
        lineHeight: 1.2,
      }}
    >
      <Box component="span">{amount}</Box>
      {unit && (
        <Box component="span" sx={{ fontSize: '0.85rem', fontWeight: 400, color: compact ? 'text.secondary' : 'rgba(234,234,234,0.75)' }}>
          {unit}
        </Box>
      )}
    </Box>
  );
};

const PhotographyStudy = () => {
  const sectionRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const location = useLocation();
  const { data, isLoading } = useWorkshops({ featured: true, pageSize: 2 });
  const workshops = data?.items ?? [];
  const heroWorkshop = workshops[0];
  const secondaryWorkshop = workshops[1];
  const isEmpty = !isLoading && workshops.length === 0;

  useGSAP(() => {
    if (prefersReducedMotion()) return;
    if (workshops.length) {
      gsap.fromTo('.photography-study-banner',
        { opacity: 0 },
        {
          opacity: 1,
          duration: 1,
          ease: 'power2.out',
          scrollTrigger: { trigger: '.photography-study-banner', start: 'top 92%' },
        },
      );
      gsap.fromTo('.photography-study-banner-content',
        { y: 20, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.85,
          ease: 'power2.out',
          scrollTrigger: { trigger: '.photography-study-banner', start: 'top 88%' },
          onComplete: () => { gsap.set('.photography-study-banner-content', { clearProps: 'transform' }); },
        },
      );
      gsap.fromTo('.photography-study-secondary',
        { y: 24, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.8,
          ease: 'power2.out',
          scrollTrigger: { trigger: '.photography-study-secondary', start: 'top 90%' },
        },
      );
    }
    gsap.fromTo('.workshop-en-title',
      { opacity: 0, letterSpacing: '0.22em' },
      { opacity: 1, letterSpacing: '0.12em', duration: 1.1, ease: 'power2.out',
        scrollTrigger: { trigger: sectionRef.current, start: 'top 88%' } },
    );
    gsap.fromTo('.section-title-main',
      { opacity: 0, y: 12 },
      { opacity: 1, y: 0, duration: 0.85, ease: 'power2.out',
        scrollTrigger: { trigger: sectionRef.current, start: 'top 88%' } },
    );
  }, { scope: sectionRef, dependencies: [data], revertOnUpdate: true });

  useEffect(() => {
    const parent = sectionRef.current?.parentElement;
    if (!parent || typeof ResizeObserver === 'undefined') return undefined;
    let frame = 0;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => ScrollTrigger.refresh());
    });
    observer.observe(parent);
    return () => { observer.disconnect(); cancelAnimationFrame(frame); };
  }, []);

  const handleCardClick = (slug: string) => {
    navigate(`/workshops/${slug}`, { state: { from: location.pathname + location.search + location.hash || '/#photographystudy' } });
  };

  const isOpen = (status: WorkshopStatus) => status === 'registration_open';

  const heroCtaText = (workshop: WorkshopSummary) => {
    if (workshop.status === 'full') return '已满员 · 查看详情';
    if (isOpen(workshop.status)) return '查看详情与报名';
    return '查看详情';
  };

  const renderBannerMedia = (workshop: WorkshopSummary) => {
    const hasCover = Boolean(workshop.coverImage) && !isPlaceholderImage(workshop.coverImage);
    if (!hasCover) {
      return (
        <Box
          sx={{
            position: 'absolute',
            inset: 0,
            background: 'radial-gradient(ellipse at 70% 40%, rgba(224,164,88,0.14) 0%, rgba(20,20,20,0.9) 48%, #0A0A0A 100%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-end',
            pr: { xs: 4, md: 14 },
            color: 'rgba(255,255,255,0.1)',
          }}
        >
          <PhotoCameraOutlined sx={{ fontSize: { xs: 96, md: 180 }, fontWeight: 300 }} />
        </Box>
      );
    }
    return (
      <ResponsiveImage
        src={getImageSource(workshop.coverImage, workshop.coverImageVariants, 'medium')}
        fallbackSrc={workshop.coverImage}
        srcSet={getImageSrcSet(workshop.coverImageVariants, 'medium')}
        alt={workshop.title}
        sizes="100vw"
        lazy={false}
        sx={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          objectPosition: { xs: 'center 24%', md: '72% 28%' },
          display: 'block',
        }}
      />
    );
  };

  return (
    <Box
      component="section"
      ref={sectionRef}
      id="photographystudy"
      sx={{
        pt: { xs: 8, md: 12 },
        pb: { xs: 8, md: 12 },
        bgcolor: '#060606',
        borderTop: '1px solid rgba(255,255,255,0.06)',
        scrollMarginTop: '100px',
      }}
    >
      <Container maxWidth="xl">
        <Box
          className="section-title"
          sx={{
            mb: { xs: 4, md: 6 },
            display: 'flex',
            alignItems: { xs: 'flex-start', md: 'flex-end' },
            justifyContent: 'space-between',
            flexDirection: { xs: 'column', md: 'row' },
            gap: 2.5,
          }}
        >
          <Box>
            <Box sx={{ width: 36, height: 3, bgcolor: 'primary.main', borderRadius: '2px', mb: { xs: 2.5, md: 3 } }} />
            <Typography
              variant="h2"
              component="h2"
              className="section-title-main"
              sx={{
                fontSize: { xs: '2rem', md: '3rem' },
                fontWeight: 600,
                lineHeight: 1.2,
                letterSpacing: '0.02em',
                textTransform: 'none',
                color: '#EAEAEA',
                mb: 2,
                display: 'flex',
                alignItems: 'baseline',
                flexWrap: 'wrap',
                columnGap: '0.85rem',
                rowGap: 1,
              }}
            >
              <Box component="span">摄影研学</Box>
              <Box
                component="span"
                className="workshop-en-title"
                sx={{
                  fontFamily: "'Space Grotesk', sans-serif",
                  fontSize: { xs: '1.05rem', md: '2rem' },
                  fontWeight: 500,
                  letterSpacing: { xs: '0.14em', md: '0.12em' },
                  textTransform: 'uppercase',
                  color: '#9E9E9E',
                  lineHeight: 1.2,
                  whiteSpace: 'nowrap',
                }}
              >
                WORKSHOPS
              </Box>
            </Typography>
            <Typography variant="body1" sx={{ fontSize: { xs: '0.95rem', md: '1.05rem' }, fontWeight: 400, color: 'text.secondary', maxWidth: '600px', lineHeight: 1.7 }}>
              跟随 XOICE，探索摄影的无限可能
            </Typography>
          </Box>
          {!isEmpty && !isLoading && (
            <Link
              component={RouterLink}
              to="/workshops"
              underline="none"
              sx={{
                color: 'text.secondary',
                fontSize: '0.9rem',
                letterSpacing: '0.03em',
                whiteSpace: 'nowrap',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 0.75,
                transition: 'color 0.2s ease',
                '&:hover': { color: 'primary.main' },
              }}
            >
              更多研学活动 <Box component="span" sx={{ color: 'primary.main' }}>→</Box>
            </Link>
          )}
        </Box>
      </Container>

      {isLoading ? (
        <Box sx={{ width: '100%', height: bannerHeightSx, minHeight: bannerMinHeightSx, maxHeight: bannerMaxHeightSx, bgcolor: '#0A0A0A', overflow: 'hidden' }}>
          <SectionSkeleton
            count={1}
            variant="rectangular"
            height="100%"
            columns={{ xs: 12 }}
            spacing={0}
            containerSx={{ display: 'block', height: '100%', m: 0 }}
            itemSx={{ borderRadius: 0, height: '100%', bgcolor: '#141414' }}
          />
        </Box>
      ) : isEmpty ? (
        <Container maxWidth="xl">
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 3,
              flexWrap: 'wrap',
              justifyContent: 'center',
              textAlign: 'center',
              py: { xs: 4, md: 5 },
              px: 3,
              border: '1px solid rgba(234,234,234,0.1)',
              borderRadius: 0,
              bgcolor: 'rgba(255,255,255,0.015)',
            }}
          >
            <SchoolOutlined sx={{ fontSize: 32, color: 'text.secondary' }} />
            <Box>
              <Typography variant="h5" sx={{ fontWeight: 600, fontSize: '1.3rem', mb: 0.5 }}>研学活动筹备中，敬请期待</Typography>
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>新的摄影研学路线与行程正在规划，欢迎关注最新动态。</Typography>
            </Box>
            <Button
              variant="outlined"
              onClick={() => navigate('/workshops')}
              sx={{ px: 3, py: 1.25, borderRadius: 0, textTransform: 'none' }}
            >
              查看全部研学
            </Button>
          </Box>
        </Container>
      ) : (
        <>
          {heroWorkshop && (
            <Box
              className="photography-study-banner"
              data-testid="workshop-hero-banner"
              sx={{
                position: 'relative',
                width: '100%',
                height: bannerHeightSx,
                minHeight: bannerMinHeightSx,
                maxHeight: bannerMaxHeightSx,
                overflow: 'hidden',
                bgcolor: '#0A0A0A',
              }}
            >
              {renderBannerMedia(heroWorkshop)}
              <Box
                sx={{
                  position: 'absolute',
                  inset: 0,
                  pointerEvents: 'none',
                  background: [
                    'linear-gradient(90deg, rgba(6,6,6,0.92) 0%, rgba(6,6,6,0.72) 38%, rgba(6,6,6,0.25) 70%, rgba(6,6,6,0.45) 100%)',
                    'linear-gradient(to top, rgba(6,6,6,0.88) 0%, rgba(6,6,6,0.4) 28%, transparent 48%)',
                  ].join(', '),
                }}
              />
              <Container
                maxWidth="xl"
                sx={{
                  position: 'relative',
                  zIndex: 2,
                  height: '100%',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'flex-end',
                  pb: { xs: 5, md: 8 },
                }}
              >
                <Box className="photography-study-banner-content" sx={{ maxWidth: { xs: '100%', md: '720px' } }}>
                  <Stack
                    direction="row"
                    spacing={1.5}
                    alignItems="center"
                    flexWrap="wrap"
                    useFlexGap
                    sx={{ rowGap: 1, mb: 2, color: 'rgba(234,234,234,0.78)', fontSize: '11.5px' }}
                  >
                    <TagChip
                      label={statusMap[heroWorkshop.status]}
                      variant={isOpen(heroWorkshop.status) ? 'accent' : 'muted'}
                    />
                    {formatDateRange(heroWorkshop.startDate, heroWorkshop.endDate) && (
                      <Box component="span" sx={{ fontFamily: "'Space Grotesk', 'Noto Sans SC', sans-serif", whiteSpace: 'nowrap', letterSpacing: '0.04em' }}>
                        {formatDateRange(heroWorkshop.startDate, heroWorkshop.endDate)}
                      </Box>
                    )}
                    {heroWorkshop.location && (
                      <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, minWidth: 0 }}>
                        <LocationOn sx={{ fontSize: 13, color: 'rgba(234,234,234,0.6)', flexShrink: 0 }} />
                        <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {heroWorkshop.location}
                        </Box>
                      </Box>
                    )}
                  </Stack>

                  <Typography
                    variant="h3"
                    component="h3"
                    sx={{
                      fontSize: { xs: '1.65rem', md: '2.75rem' },
                      fontWeight: 600,
                      lineHeight: 1.25,
                      letterSpacing: '0.01em',
                      color: '#FFFFFF',
                      maxWidth: { xs: '100%', md: '680px' },
                      textShadow: '0 2px 16px rgba(0,0,0,0.5)',
                      textTransform: 'none',
                    }}
                  >
                    {heroWorkshop.title}
                  </Typography>

                  {heroWorkshop.summary && (
                    <Typography
                      variant="body2"
                      sx={{
                        mt: 1.5,
                        fontSize: { xs: '0.9rem', md: '1rem' },
                        color: 'rgba(234,234,234,0.8)',
                        maxWidth: '520px',
                        lineHeight: 1.65,
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                      }}
                    >
                      {heroWorkshop.summary}
                    </Typography>
                  )}

                  <Stack direction="row" alignItems="center" gap={3} flexWrap="wrap" useFlexGap sx={{ mt: 3 }}>
                    <Button
                      variant="contained"
                      onClick={() => handleCardClick(heroWorkshop.slug)}
                      sx={{
                        borderRadius: 0,
                        height: { xs: 46, md: 48 },
                        px: { xs: 3, md: 3.5 },
                        textTransform: 'none',
                        fontWeight: 600,
                        fontSize: '0.95rem',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {heroCtaText(heroWorkshop)}
                    </Button>
                    {heroWorkshop.priceText && <PriceLabel priceText={heroWorkshop.priceText} />}
                  </Stack>
                </Box>
              </Container>
            </Box>
          )}

          {secondaryWorkshop && (
            <Container maxWidth="xl" sx={{ mt: { xs: 5, md: 8 } }}>
              <Box
                className="photography-study-secondary"
                data-testid="workshop-secondary-card"
                sx={{
                  borderTop: '1px solid rgba(255,255,255,0.08)',
                  pt: { xs: 4, md: 6 },
                }}
              >
                <Grid container spacing={{ xs: 3, md: 6 }} alignItems="center">
                  <Grid size={{ xs: 12, md: 6 }}>
                    <Box
                      onClick={() => handleCardClick(secondaryWorkshop.slug)}
                      sx={{
                        position: 'relative',
                        aspectRatio: '16 / 9',
                        overflow: 'hidden',
                        bgcolor: '#0A0A0A',
                        cursor: 'pointer',
                        borderRadius: 0,
                        '&:hover img': { transform: 'scale(1.03)' },
                      }}
                    >
                      {secondaryWorkshop.coverImage && !isPlaceholderImage(secondaryWorkshop.coverImage) ? (
                        <ResponsiveImage
                          src={getImageSource(secondaryWorkshop.coverImage, secondaryWorkshop.coverImageVariants, 'medium')}
                          fallbackSrc={secondaryWorkshop.coverImage}
                          srcSet={getImageSrcSet(secondaryWorkshop.coverImageVariants, 'medium')}
                          alt={secondaryWorkshop.title}
                          sizes="(min-width: 900px) 50vw, 100vw"
                          sx={{
                            width: '100%',
                            height: '100%',
                            objectFit: 'cover',
                            objectPosition: 'center 30%',
                            display: 'block',
                            transition: 'transform 0.6s cubic-bezier(0.165, 0.84, 0.44, 1)',
                          }}
                        />
                      ) : (
                        <Box sx={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'radial-gradient(ellipse at center, rgba(224,164,88,0.1), #101010)' }}>
                          <PhotoCameraOutlined sx={{ fontSize: 48, color: 'rgba(255,255,255,0.2)' }} />
                        </Box>
                      )}
                    </Box>
                  </Grid>
                  <Grid size={{ xs: 12, md: 6 }}>
                    <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap" useFlexGap sx={{ rowGap: 1, mb: 2 }}>
                      <TagChip
                        label={statusMap[secondaryWorkshop.status]}
                        variant={isOpen(secondaryWorkshop.status) ? 'accent' : 'muted'}
                      />
                      {formatDateRange(secondaryWorkshop.startDate, secondaryWorkshop.endDate) && (
                        <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.78rem', fontFamily: "'Space Grotesk', 'Noto Sans SC', sans-serif", letterSpacing: '0.03em' }}>
                          {formatDateRange(secondaryWorkshop.startDate, secondaryWorkshop.endDate)}
                        </Typography>
                      )}
                    </Stack>
                    <Typography
                      variant="h3"
                      component="h3"
                      sx={{ fontSize: { xs: '1.35rem', md: '1.5rem' }, fontWeight: 500, lineHeight: 1.4, color: '#EAEAEA', textTransform: 'none', mb: 1.5 }}
                    >
                      {secondaryWorkshop.title}
                    </Typography>
                    {secondaryWorkshop.summary && (
                      <Typography variant="body2" sx={{ color: 'text.secondary', fontSize: '0.95rem', lineHeight: 1.75, mb: 2.5 }}>
                        {secondaryWorkshop.summary}
                      </Typography>
                    )}
                    <Stack spacing={1} sx={{ mb: 3, color: 'text.secondary' }}>
                      {secondaryWorkshop.location && (
                        <Stack direction="row" spacing={1} alignItems="center">
                          <LocationOn sx={{ fontSize: 16 }} />
                          <Typography variant="body2">{secondaryWorkshop.location}</Typography>
                        </Stack>
                      )}
                      {secondaryWorkshop.durationText && (
                        <Stack direction="row" spacing={1} alignItems="center">
                          <CalendarToday sx={{ fontSize: 15 }} />
                          <Typography variant="body2">{secondaryWorkshop.level} · {secondaryWorkshop.durationText}</Typography>
                        </Stack>
                      )}
                    </Stack>
                    <Stack direction="row" spacing={3} alignItems="center" flexWrap="wrap" useFlexGap sx={{ rowGap: 2 }}>
                      <Button
                        variant="outlined"
                        onClick={() => handleCardClick(secondaryWorkshop.slug)}
                        sx={{ borderRadius: 0, px: 3, py: 1.25, textTransform: 'none', minHeight: 44 }}
                      >
                        查看详情
                      </Button>
                      {secondaryWorkshop.priceText && <PriceLabel priceText={secondaryWorkshop.priceText} compact />}
                    </Stack>
                  </Grid>
                </Grid>
              </Box>
            </Container>
          )}
        </>
      )}
    </Box>
  );
};

export default PhotographyStudy;
