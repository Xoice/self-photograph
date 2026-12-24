import { Box, Typography, Stack, Button, ButtonBase } from '@mui/material';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import gsap from 'gsap';
import { lazy, Suspense, useRef, useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useSiteConfig } from '@/hooks/useSiteConfig';
import { useGalleryWorks } from '@/hooks/useGalleryWorks';
import { useQuery } from '@tanstack/react-query';
import apiClient from '@/api/client';
import type { ImageVariants } from '@/types/api';
import ResponsiveImage from '@/components/ui/ResponsiveImage';
import SEOHead from '@/components/ui/SEOHead';
import { getImageSource, getImageSrcSet } from '@/utils/imageVariants';
import { handleNavigation } from '@/utils/navigation';
import { prefersReducedMotion, usePrefersReducedMotion } from '@/utils/motion';

const HeroCanvas = lazy(() => import('../../../components/three/HeroCanvas'));

// Three.js 加载完成前的纯 CSS fallback 背景
const HeroFallback = () => (
  <Box
    sx={{
      position: 'absolute',
      inset: 0,
      background: 'radial-gradient(ellipse at 50% 50%, #030310 0%, #010104 70%)',
      '&::before': {
        content: '""',
        position: 'absolute',
        inset: 0,
        backgroundImage: 'radial-gradient(circle, rgba(255,255,255,0.03) 1px, transparent 1px)',
        backgroundSize: '40px 40px',
        opacity: 0.5,
      },
    }}
  />
);

const HeroSection = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const location = useLocation();
  const [canvasVisible, setCanvasVisible] = useState(true);
  const reducedMotion = usePrefersReducedMotion();
  const canvasEligible = useState(() => {
    if (typeof window === 'undefined') return false;
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    const deviceMemory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
    const lowPowerDevice = Boolean(connection?.saveData)
      || (typeof deviceMemory === 'number' && deviceMemory <= 2)
      || (navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 2);
    // HeroCanvas has a dedicated low-density mobile profile. Keep the galaxy
    // effect on normal phones/tablets, while still avoiding very low-power devices.
    return !lowPowerDevice;
  })[0];
  const { data: config } = useSiteConfig();
  const useGalaxy = canvasEligible && !reducedMotion;
  const [previewImageLoaded, setPreviewImageLoaded] = useState(false);
  // 降级分支用精选封面做背景（medium）；银河分支拉第 1 件精选做右下角小预览卡（thumbnail）
  const { data: fallbackGalleryData } = useGalleryWorks(
    { featured: true, pageSize: 1 },
    { enabled: !useGalaxy },
  );
  const { data: previewGalleryData, isLoading: previewLoading } = useQuery({
    queryKey: ['gallery-featured-images', 1],
    queryFn: () =>
      apiClient.get<{
        items: {
          key: string;
          slug: string;
          title: string;
          category: { name: string; slug: string } | null;
          imageCount: number;
          displayImages: { url: string; variants: ImageVariants | null; position: number }[];
        }[];
      }>('/gallery/works/featured-images', { params: { limit: 1 } }),
    enabled: useGalaxy,
  });
  const heroWork = !useGalaxy ? fallbackGalleryData?.items?.[0] : undefined;
  const heroImage = heroWork ? getImageSource(heroWork.coverImage, heroWork.coverImageVariants, 'medium') : undefined;
  const featuredWork = useGalaxy && !previewLoading ? previewGalleryData?.items?.[0] : undefined;
  const featuredPreviewImage = featuredWork?.displayImages?.[0];
  const featuredThumb = featuredPreviewImage
    ? getImageSource(featuredPreviewImage.url, featuredPreviewImage.variants, 'thumbnail')
    : undefined;

  const titleParts = config?.heroTitle?.trim().split(/\s+/) ?? [];
  const subtitle = config?.heroSubtitle?.trim() ?? '';
  const hasHeroCopy = titleParts.length > 0 || subtitle.length > 0;

  // 滚出视口后暂停 R3F 渲染循环，省 CPU
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => setCanvasVisible(entry.isIntersecting),
      { threshold: 0 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !hasHeroCopy || prefersReducedMotion()) return undefined;

    const context = gsap.context(() => {
      const tl = gsap.timeline();
      const titleSpans = container.querySelectorAll('.hero-title span');
      const subtitleElement = container.querySelector('.hero-subtitle');

      if (titleSpans.length > 0) {
        tl.from(titleSpans, {
          y: 100,
          opacity: 0,
          duration: 1.5,
          stagger: 0.2,
          ease: 'power4.out',
        });
      }
      if (subtitleElement) {
        tl.from(subtitleElement, {
          y: 20,
          opacity: 0,
          duration: 1,
          ease: 'power2.out',
        }, titleSpans.length > 0 ? '-=1' : undefined);
      }
    }, container);

    return () => context.revert();
  }, [hasHeroCopy]);

  // 文字 3D 视差：入场动画完成后启用，幅度小不影响可读性
  useEffect(() => {
    const el = containerRef.current;
    if (!el || prefersReducedMotion()) return undefined;

    let xToTitle: ReturnType<typeof gsap.quickTo> | null = null;
    let yToTitle: ReturnType<typeof gsap.quickTo> | null = null;
    let xToSub: ReturnType<typeof gsap.quickTo> | null = null;
    let yToSub: ReturnType<typeof gsap.quickTo> | null = null;
    let xToBg: ReturnType<typeof gsap.quickTo> | null = null;
    let yToBg: ReturnType<typeof gsap.quickTo> | null = null;

    // 延迟 2.5s 等入场动画跑完
    const initTimer = setTimeout(() => {
      const title = el.querySelector('.hero-title') as HTMLElement | null;
      const sub = el.querySelector('.hero-subtitle') as HTMLElement | null;
      const bgImg = el.querySelector('img[aria-hidden="true"]') as HTMLElement | null;

      if (title) {
        xToTitle = gsap.quickTo(title, 'x', { duration: 0.6, ease: 'power2.out' });
        yToTitle = gsap.quickTo(title, 'rotateX', { duration: 0.6, ease: 'power2.out' });
      }
      if (sub) {
        xToSub = gsap.quickTo(sub, 'x', { duration: 0.8, ease: 'power2.out' });
        yToSub = gsap.quickTo(sub, 'y', { duration: 0.8, ease: 'power2.out' });
      }
      if (bgImg) {
        xToBg = gsap.quickTo(bgImg, 'x', { duration: 1, ease: 'power2.out' });
        yToBg = gsap.quickTo(bgImg, 'y', { duration: 1, ease: 'power2.out' });
      }
    }, 2500);

    const onMove = (e: MouseEvent) => {
      const rect = el.getBoundingClientRect();
      // 归一化到 -0.5..0.5
      const px = (e.clientX - rect.left) / rect.width - 0.5;
      const py = (e.clientY - rect.top) / rect.height - 0.5;

      // 标题：水平偏移 + 轻微 rotateX 产生 3D 仰俯
      if (xToTitle) xToTitle(px * 8);
      if (yToTitle) yToTitle(py * 3);
      // 副标题：幅度更小
      if (xToSub) xToSub(px * 5);
      if (yToSub) yToSub(py * 4);
      // 背景图反向偏移，增加深度感
      if (xToBg) xToBg(px * -6);
      if (yToBg) yToBg(py * -4);
    };

    el.addEventListener('mousemove', onMove);

    return () => {
      clearTimeout(initTimer);
      el.removeEventListener('mousemove', onMove);
    };
  }, []);

  return (
    <Box
      ref={containerRef}
      component="section"
      id="hero"
      sx={{ height: '100vh', '@supports (height: 100dvh)': { height: '100dvh' }, width: '100%', position: 'relative', overflow: 'hidden', scrollMarginTop: '100px' }}
    >
      <SEOHead />
      {/* 降级背景与银河共用同一层叠顺序：fallback 始终垫底，Canvas 不透明背景绘制后自然覆盖 */}
      <Box sx={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', zIndex: 0 }}>
        <HeroFallback />
        {!useGalaxy && heroImage && (
          <ResponsiveImage
            src={heroImage}
            fallbackSrc={heroWork?.coverImage}
            alt=""
            srcSet={getImageSrcSet(heroWork?.coverImageVariants, 'medium')}
            sizes="100vw"
            lazy={false}
            fetchPriority="high"
            aria-hidden="true"
            sx={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              opacity: 0.35,
            }}
          />
        )}
        {useGalaxy && (
          <Suspense fallback={null}>
            <HeroCanvas visible={canvasVisible} />
          </Suspense>
        )}
      </Box>
      {/* 渐变遮罩 */}
      <Box
        sx={{
          position: 'absolute',
          inset: 0,
          background: 'linear-gradient(to bottom, rgba(5,5,5,0.6) 0%, rgba(5,5,5,0.4) 40%, rgba(5,5,5,0.8) 100%)',
          zIndex: 1,
        }}
      />

      <Stack
        justifyContent="center"
        alignItems="center"
        sx={{
          height: '100%',
          position: 'relative',
          zIndex: 10,
          pointerEvents: 'none',
          perspective: '800px',
          px: 2,
          '@media (max-height: 760px)': {
            pb: 4,
          },
        }}
      >
        {titleParts.length > 0 && (
          <Typography
            variant="h1"
            className="hero-title"
            sx={{
              textAlign: 'center',
              fontSize: { xs: '10vw', md: '7.6vw' },
              fontWeight: 700,
              lineHeight: 1.05,
              letterSpacing: { xs: '-0.02em', md: '-0.025em' },
              textShadow: '0 4px 30px rgba(0,0,0,0.8)',
              transformStyle: 'preserve-3d',
              willChange: 'transform',
            }}
          >
            {titleParts.map((part, idx) => (
              <Box
                key={idx}
                component="span"
                sx={idx === 0
                  ? {
                      display: 'block',
                      fontSize: '0.72em',
                      letterSpacing: '0.14em',
                      lineHeight: 1.2,
                      fontWeight: 600,
                    }
                  : {
                      display: 'block',
                      fontSize: '1em',
                      letterSpacing: '-0.025em',
                      lineHeight: 1.02,
                      fontWeight: 700,
                    }}
              >
                {part}
              </Box>
            ))}
          </Typography>
        )}
        {subtitle && (
          <Typography
            className="hero-subtitle"
            sx={{
              mt: 4,
              '@media (max-height: 760px)': { mt: 2 },
              fontFamily: "'Space Grotesk', sans-serif",
              fontSize: { xs: '0.75rem', md: '0.92rem' },
              fontWeight: 400,
              lineHeight: 1.7,
              textAlign: 'center',
              textWrap: 'balance',
              maxWidth: '100%',
              letterSpacing: { xs: '0.12em', md: '0.16em' },
              color: 'rgba(234,234,234,0.8)',
              textTransform: 'uppercase',
              textShadow: '0 2px 10px rgba(0,0,0,0.8)',
              willChange: 'transform',
            }}
          >
            {subtitle}
          </Typography>
        )}
        <Stack
          className="hero-cta"
          direction="row"
          flexWrap="wrap"
          justifyContent="center"
          spacing={2}
          useFlexGap
          sx={{
            mt: 4,
            '@media (max-height: 760px)': { mt: 3 },
            pointerEvents: 'auto',
            opacity: 0,
            animation: 'heroCtaFade 0.9s cubic-bezier(0.22, 1, 0.36, 1) 1s forwards',
            '@keyframes heroCtaFade': {
              from: { opacity: 0, transform: 'translateY(16px)' },
              to: { opacity: 1, transform: 'translateY(0)' },
            },
            '@media (prefers-reduced-motion: reduce)': {
              animation: 'none',
              opacity: 1,
            },
            ...(reducedMotion ? { animation: 'none', opacity: 1 } : {}),
          }}
        >
          <Button
            variant="contained"
            color="primary"
            onClick={() => handleNavigation('gallery', navigate, location)}
            endIcon={<ArrowForwardIcon sx={{ fontSize: 16 }} />}
            sx={{
              px: { xs: 3, md: 4 },
              py: 1.25,
              minWidth: 136,
              fontWeight: 600,
              fontSize: { xs: '0.85rem', md: '0.88rem' },
              textTransform: 'none',
              letterSpacing: '0.04em',
              transition: 'background-color 0.25s ease, transform 0.25s ease',
              '&:hover': {
                transform: 'translateY(-2px)',
              },
              '&:active': {
                transform: 'translateY(0)',
              },
            }}
          >
            浏览作品
          </Button>
          <Button
            variant="outlined"
            onClick={() => handleNavigation('photographystudy', navigate, location)}
            sx={{
              bgcolor: 'rgba(6,6,6,0.45)',
              borderRadius: 0,
              px: { xs: 3, md: 4 },
              py: 1.25,
              minWidth: 136,
              fontWeight: 500,
              fontSize: { xs: '0.85rem', md: '0.88rem' },
              textTransform: 'none',
              letterSpacing: '0.04em',
              transition: 'background-color 0.25s ease, border-color 0.25s ease, color 0.25s ease, transform 0.25s ease',
              '&:hover': {
                bgcolor: 'rgba(6,6,6,0.65)',
                transform: 'translateY(-2px)',
              },
              '&:active': {
                transform: 'translateY(0)',
              },
            }}
          >
            摄影研学
          </Button>
        </Stack>
      </Stack>

      {featuredWork && featuredThumb && featuredPreviewImage && (
        <Box
          component="button"
          type="button"
          className="hero-featured-preview"
          aria-label={`查看精选作品：${featuredWork.title}`}
          onClick={() => navigate(`/gallery/${featuredWork.slug}`, { state: { from: `${location.pathname}${location.search}${location.hash || '#hero'}` } })}
          sx={{
            display: { xs: 'none', lg: 'block' },
            position: 'absolute',
            right: { lg: 40, xl: 56 },
            bottom: { lg: 40 },
            width: 224,
            zIndex: 12,
            p: 1,
            textAlign: 'left',
            font: 'inherit',
            cursor: 'pointer',
            bgcolor: 'rgba(8,8,8,0.88)',
            border: '1px solid rgba(224,164,88,0.35)',
            borderRadius: '2px',
            overflow: 'hidden',
            opacity: previewImageLoaded ? 1 : 0,
            transition: 'opacity 0.6s ease, border-color 0.25s ease',
            '&:hover': {
              borderColor: 'rgba(224,164,88,0.7)',
              '& img': { opacity: 0.9 },
            },
            '&:focus-visible': {
              outline: '1px solid rgba(224,164,88,0.8)',
              outlineOffset: 2,
            },
          }}
        >
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              pb: '6px',
              fontSize: '12px',
              color: '#E0A458',
              letterSpacing: '0.08em',
            }}
          >
            <Box component="span">本期精选</Box>
            <Box component="span" aria-hidden="true" sx={{ fontSize: '13px', lineHeight: 1 }}>↗</Box>
          </Box>
          <Box
            component="img"
            src={featuredThumb}
            alt={featuredWork.title}
            loading="lazy"
            decoding="async"
            onLoad={() => setPreviewImageLoaded(true)}
            sx={{
              width: '100%',
              aspectRatio: featuredPreviewImage.variants?.width && featuredPreviewImage.variants?.height
              ? `${featuredPreviewImage.variants.width} / ${featuredPreviewImage.variants.height}`
              : '4 / 3',
              objectFit: 'cover',
              objectPosition: 'center 25%',
              display: 'block',
              borderRadius: 0,
              opacity: previewImageLoaded ? 1 : 0,
              transition: 'opacity 0.25s ease',
            }}
          />
          {featuredWork.category?.name && (
            <Box
              sx={{
                pt: 0.75,
                fontSize: '12px',
                color: '#9E9E9E',
                lineHeight: 1.3,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {featuredWork.category.name}
            </Box>
          )}
          <Box
            sx={{
              pt: 1,
              fontSize: '0.85rem',
              fontWeight: 500,
              color: '#EAEAEA',
              lineHeight: 1.4,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {featuredWork.title}
          </Box>
        </Box>
      )}

      <Box
        sx={{
          position: 'absolute',
          bottom: 'calc(24px + env(safe-area-inset-bottom, 0px))',
          '@media (max-height: 760px)': { bottom: 16 },
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 10,
          pointerEvents: 'auto',
          opacity: reducedMotion ? 1 : 0,
          animation: reducedMotion ? 'none' : 'heroCueFade 0.8s ease 1.4s forwards',
          '@keyframes heroCueFade': {
            from: { opacity: 0 },
            to: { opacity: 1 },
          },
          '@media (prefers-reduced-motion: reduce)': {
            animation: 'none',
            opacity: 1,
          },
        }}
      >
        <ButtonBase
          type="button"
          aria-label="向下滚动了解摄影师简介"
          onClick={() => handleNavigation('bio', navigate, location)}
          sx={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            minWidth: 88,
            minHeight: 44,
            p: 1,
            gap: 0.25,
            borderRadius: 0,
            color: 'rgba(234,234,234,0.62)',
            bgcolor: 'transparent',
            cursor: 'pointer',
            transition: 'color 0.25s ease',
            '&:hover': { color: 'primary.main' },
          }}
        >
          <Box
            component="span"
            sx={{
              fontSize: '0.78rem',
              fontWeight: 400,
              letterSpacing: '0.14em',
              textTransform: 'none',
              lineHeight: 1.4,
              color: 'rgba(234,234,234,0.75)',
              textShadow: '0 1px 8px rgba(0,0,0,0.7)',
              pl: '0.14em',
              boxSizing: 'content-box',
            }}
          >
            向下探索
          </Box>
          <Box
            component="svg"
            viewBox="0 0 24 24"
            aria-hidden="true"
            sx={{
              width: 20,
              height: 20,
              fill: 'none',
              stroke: 'currentColor',
              strokeWidth: 1.4,
              strokeLinecap: 'round',
              strokeLinejoin: 'round',
              animation: 'heroCueBreathe 1.8s ease-in-out infinite',
              '@keyframes heroCueBreathe': {
                '0%, 100%': { transform: 'translateY(0)', opacity: 0.55 },
                '50%': { transform: 'translateY(5px)', opacity: 1 },
              },
              '@media (prefers-reduced-motion: reduce)': {
                animation: 'none',
              },
            }}
          >
            <path d="M6 9l6 6 6-6" />
          </Box>
        </ButtonBase>
      </Box>
    </Box>
  );
};

export default HeroSection;
