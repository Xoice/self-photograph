import { Box, Typography, Stack, Button, ButtonBase } from '@mui/material';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import gsap from 'gsap';
import { lazy, Suspense, useRef, useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useSiteConfig } from '@/hooks/useSiteConfig';
import { useGalleryWorks } from '@/hooks/useGalleryWorks';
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
  // 仅降级场景拉取精选封面，且 1200w medium 足够；银河场景不发起作品请求也不渲染背景图
  const { data: galleryData } = useGalleryWorks(
    { featured: true, pageSize: 1 },
    { enabled: !useGalaxy },
  );
  const heroWork = !useGalaxy ? galleryData?.items?.[0] : undefined;
  const heroImage = heroWork ? getImageSource(heroWork.coverImage, heroWork.coverImageVariants, 'medium') : undefined;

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
              bgcolor: 'primary.main',
              color: '#0a0a0a',
              border: '1px solid transparent',
              borderRadius: 0,
              px: { xs: 3, md: 4 },
              py: 1.25,
              minWidth: 136,
              fontWeight: 600,
              fontSize: { xs: '0.85rem', md: '0.88rem' },
              textTransform: 'none',
              letterSpacing: '0.04em',
              transition: 'all 0.25s cubic-bezier(0.165, 0.84, 0.44, 1)',
              '&:hover': {
                bgcolor: 'primary.main',
                borderColor: 'transparent',
                filter: 'brightness(1.08)',
                transform: 'translateY(-2px)',
                boxShadow: '0 8px 28px rgba(224,164,88,0.28)',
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
              border: '1px solid rgba(224,164,88,0.45)',
              color: '#EAEAEA',
              bgcolor: 'rgba(5,5,5,0.28)',
              backdropFilter: 'blur(8px)',
              borderRadius: 0,
              px: { xs: 3, md: 4 },
              py: 1.25,
              minWidth: 136,
              fontWeight: 500,
              fontSize: { xs: '0.85rem', md: '0.88rem' },
              textTransform: 'none',
              letterSpacing: '0.04em',
              transition: 'all 0.25s cubic-bezier(0.165, 0.84, 0.44, 1)',
              '&:hover': {
                borderColor: 'primary.main',
                color: 'primary.main',
                bgcolor: 'rgba(224,164,88,0.08)',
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
