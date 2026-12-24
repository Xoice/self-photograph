import { Box, Typography, Container, Stack, Button } from '@mui/material';
import { useGSAP } from '@gsap/react';
import { gsap, ScrollTrigger } from '@/utils/gsap';
import { useRef, useEffect } from 'react';
import { useSiteConfig } from '@/hooks/useSiteConfig';
import ResponsiveImage from '@/components/ui/ResponsiveImage';
import { getImageSource, getImageSrcSet } from '@/utils/imageVariants';
import { prefersReducedMotion } from '@/utils/motion';
import { useLocation, useNavigate } from 'react-router-dom';
import { handleNavigation } from '@/utils/navigation';

const BioSection = () => {
  const sectionRef = useRef<HTMLDivElement>(null);
  const { data: config } = useSiteConfig();
  const navigate = useNavigate();
  const location = useLocation();
  const bioImage = config?.bioImage;

  const bioTitle = config?.bioTitle || '关于 Xoice';
  const bioBrandMatch = bioTitle.match(/^(.*?)\s+(Xoice)$/i);
  const bioParagraphs = config?.bioContent?.split('\n') || [
    '我是一名摄影师，专注于捕捉城市与星空的交汇点。每一张照片都是时间的切片，记录着光影的瞬间。',
    '从山川湖海到城市街角，我用镜头讲述那些被忽视的故事。摄影不仅是记录，更是对世界的重新诠释。',
  ];

  useGSAP(() => {
    if (prefersReducedMotion()) return;
    gsap.fromTo('.bio-image-wrap',
      { clipPath: 'inset(0 0 100% 0)', scale: 1.04 },
      {
        clipPath: 'inset(0 0 0% 0)', scale: 1, duration: 1.15, ease: 'power3.out',
        scrollTrigger: { trigger: sectionRef.current, start: 'top 85%' },
        onComplete: () => { gsap.set('.bio-image-wrap', { clearProps: 'transform,clipPath' }); },
      },
    );
    gsap.fromTo('.bio-content',
      { opacity: 0, y: 18 },
      {
        opacity: 1, y: 0, duration: 0.85, stagger: 0.12, ease: 'power2.out',
        scrollTrigger: { trigger: sectionRef.current, start: 'top 85%' },
      },
    );
  }, { scope: sectionRef, dependencies: [config, bioImage], revertOnUpdate: true });

  // 异步数据或相邻区块高度变化后刷新 ScrollTrigger 位置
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

  return (
    <Box
      ref={sectionRef}
      component="section"
      id="bio"
      sx={{
        py: { xs: 8, md: 12 },
        bgcolor: '#0C0B0A',
        borderTop: '1px solid rgba(255,255,255,0.06)',
        scrollMarginTop: '100px',
      }}
    >
      <Container maxWidth="xl">
        <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, gap: { xs: 4, md: 10 }, alignItems: 'center' }}>
          {bioImage && (
            <Box className="bio-image-wrap" sx={{ flex: { xs: '0 0 100%', md: '0 0 40%' }, maxWidth: { xs: '100%', md: '500px' }, position: 'relative', overflow: 'hidden', borderRadius: 1 }}>
              <ResponsiveImage
                src={getImageSource(bioImage, config?.bioImageVariants, 'medium')}
                alt={bioTitle}
                lazy
                fallbackSrc={bioImage}
                srcSet={getImageSrcSet(config?.bioImageVariants, 'medium')}
                sizes="(min-width: 900px) 500px, calc(100vw - 48px)"
                sx={{
                  width: '100%',
                  height: 'auto',
                  aspectRatio: '4/5',
                  objectFit: 'cover',
                  display: 'block',
                  borderRadius: 1,
                  filter: 'grayscale(20%)',
                  transition: 'filter 0.6s cubic-bezier(0.165, 0.84, 0.44, 1), transform 0.6s cubic-bezier(0.165, 0.84, 0.44, 1)',
                  '@media (hover: hover)': {
                    '&:hover': { filter: 'grayscale(0%)', transform: 'scale(1.03)' },
                  },
                }}
              />
            </Box>
          )}
          <Stack spacing={{ xs: 2.5, md: 3 }} sx={{ flex: 1, minWidth: 0 }}>
            <Box className="bio-content">
              <Box sx={{ width: 36, height: 3, bgcolor: 'primary.main', borderRadius: '2px', mb: { xs: 2.5, md: 3 } }} />
              <Typography
                variant="h2"
                sx={{
                  fontSize: { xs: '2rem', md: '3rem' },
                  fontWeight: 600,
                  lineHeight: 1.2,
                  letterSpacing: '0.02em',
                  textTransform: 'none',
                  color: '#EAEAEA',
                  display: 'flex',
                  alignItems: 'baseline',
                  flexWrap: 'wrap',
                  columnGap: '0.85rem',
                  rowGap: 1,
                }}
              >
                <Box component="span">{bioBrandMatch ? bioBrandMatch[1] : bioTitle}</Box>
                <Box
                  component="span"
                  className="bio-en-title"
                  sx={{
                    fontFamily: "'Space Grotesk', sans-serif",
                    fontSize: { xs: '1.05rem', md: '2rem' },
                    fontWeight: 500,
                    letterSpacing: bioBrandMatch ? '0.04em' : { xs: '0.14em', md: '0.12em' },
                    textTransform: bioBrandMatch ? 'none' : 'uppercase',
                    color: '#9E9E9E',
                    lineHeight: 1.2,
                    whiteSpace: 'nowrap',
                  }}
                >
                  {bioBrandMatch ? bioBrandMatch[2] : 'ABOUT'}
                </Box>
              </Typography>
            </Box>
            {bioParagraphs.map((para, idx) => (
              <Typography
                key={idx}
                className="bio-content"
                variant="body1"
                sx={{
                  fontSize: idx === 0 ? { xs: '1.05rem', md: '1.2rem' } : { xs: '1rem', md: '1.05rem' },
                  fontWeight: 400,
                  maxWidth: '62ch',
                  lineHeight: 1.85,
                  color: idx === 0 ? '#EAEAEA' : '#B8B8B8',
                  textAutospace: 'normal',
                  textWrap: 'pretty',
                }}
              >
                {para}
              </Typography>
            ))}
            <Box className="bio-content" sx={{ pt: { xs: 1, md: 1.5 } }}>
              <Button variant="outlined" size="large" className="interactable" href="#gallery" onClick={(event) => { event.preventDefault(); handleNavigation('gallery', navigate, location); }} sx={{ fontSize: '0.9rem', fontWeight: 500, letterSpacing: '0.04em', textTransform: 'none' }}>
                浏览作品
              </Button>
            </Box>
          </Stack>
        </Box>
      </Container>
    </Box>
  );
};

export default BioSection;
