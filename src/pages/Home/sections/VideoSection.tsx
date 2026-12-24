import { useState } from 'react';
import { Box, Typography, Container, Card, CardContent, Grid, Chip, Button } from '@mui/material';
import { PlayArrow, PlayCircleOutline, OndemandVideoOutlined, OpenInNew } from '@mui/icons-material';
import { useRef, useEffect } from 'react';
import { useGSAP } from '@gsap/react';
import { gsap, ScrollTrigger } from '@/utils/gsap';
import ResponsiveImage from '@/components/ui/ResponsiveImage';
import { useVideos } from '@/hooks/useVideos';
import { useSiteConfig } from '@/hooks/useSiteConfig';
import { safeExternalUrl } from '@/utils/safeExternalUrl';
import { getImageSource, getImageSrcSet, isPlaceholderImage } from '@/utils/imageVariants';
import { prefersReducedMotion } from '@/utils/motion';
import SectionSkeleton from '@/components/ui/SectionSkeleton';

const getPlatformLabel = (platform?: string) => {
  const trimmed = (platform || '').trim();
  if (!trimmed) return '观看视频';
  const normalized = trimmed.toLowerCase();
  if (normalized === 'bilibili' || normalized === 'b站') return '在 B 站观看';
  return `在 ${trimmed} 观看`;
};

const VideoCover = ({ video }: { video: { title: string; coverImage: string; coverImageVariants?: { thumbnail: string | null; medium: string | null; detail: string | null; original: string } | null } }) => {
  const [coverFailed, setCoverFailed] = useState(false);
  const showPlaceholder = isPlaceholderImage(video.coverImage) || coverFailed;

  return (
    <Box
      sx={{
        position: 'relative',
        aspectRatio: '16/9',
        overflow: 'hidden',
        bgcolor: '#141414',
        background: showPlaceholder
          ? 'radial-gradient(circle at 30% 25%, rgba(224,164,88,0.16), transparent 55%), linear-gradient(135deg, #1d1d22 0%, #101014 100%)'
          : undefined,
      }}
    >
      {showPlaceholder ? (
        <Box
          sx={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 1.5,
            px: 3,
          }}
        >
          <PlayCircleOutline sx={{ fontSize: 64, color: 'primary.main', opacity: 0.85 }} />
          <Typography
            variant="body2"
            sx={{
              color: 'text.secondary',
              fontWeight: 500,
              letterSpacing: '0.04em',
              textAlign: 'center',
              maxWidth: '100%',
              display: '-webkit-box',
              WebkitLineClamp: 2,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
            }}
          >
            {video.title}
          </Typography>
        </Box>
      ) : (
        <ResponsiveImage
          src={getImageSource(video.coverImage, video.coverImageVariants, 'thumbnail')}
          fallbackSrc={video.coverImage}
          srcSet={getImageSrcSet(video.coverImageVariants, 'thumbnail')}
          alt={video.title}
          sizes="(min-width: 900px) calc((min(100vw, 1536px) - 96px) / 3), (min-width: 600px) calc((100vw - 64px) / 2), calc(100vw - 48px)"
          onError={() => setCoverFailed(true)}
          sx={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            display: 'block',
            transition: 'transform 0.6s cubic-bezier(0.165, 0.84, 0.44, 1)',
          }}
        />
      )}
      <Box
        sx={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          bgcolor: 'rgba(0,0,0,0.4)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          opacity: 0,
          transition: 'opacity 0.35s ease',
          pointerEvents: 'none',
          '@media (hover: hover)': {
            '.video-card:hover &': { opacity: 1 },
          },
        }}
      >
        <PlayArrow sx={{ fontSize: 64, color: 'white' }} />
      </Box>
    </Box>
  );
};

const VideoSection = () => {
  const sectionRef = useRef<HTMLDivElement>(null);
  const { data, isLoading } = useVideos({ pageSize: 6, publishedOnly: true });
  const { data: config } = useSiteConfig();
  const videos = data?.items ?? [];
  const isEmpty = !isLoading && videos.length === 0;

  useGSAP(() => {
    if (prefersReducedMotion()) return;
    if (videos.length > 0) {
      gsap.fromTo('.video-card',
        { y: 24, scale: 0.96, opacity: 0 },
        {
          y: 0, scale: 1, opacity: 1, duration: 0.85, stagger: 0.12, ease: 'power3.out',
          scrollTrigger: { trigger: sectionRef.current, start: 'top 88%' },
          onComplete: () => { gsap.set('.video-card', { clearProps: 'transform' }); },
        },
      );
    }
    gsap.fromTo('.section-title',
      { opacity: 0, x: -16 },
      {
        opacity: 1, x: 0, duration: 0.85, ease: 'power2.out',
        scrollTrigger: { trigger: sectionRef.current, start: 'top 88%' },
      },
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

  return (
    <Box
      component="section"
      ref={sectionRef}
      id="video"
      sx={{
        py: { xs: 8, md: 11 },
        bgcolor: '#0C0B0A',
        borderTop: '1px solid rgba(255,255,255,0.06)',
        scrollMarginTop: '100px',
      }}
    >
      <Container maxWidth="xl">
        <Box className="section-title" sx={{ mb: { xs: 4, md: 6 } }}>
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
              mb: 2.5,
            }}
          >
            <Box component="span">影视作品</Box>
            <Box
              component="span"
              className="video-en-title"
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
              VIDEO
            </Box>
          </Typography>
          <Typography variant="body1" sx={{ fontSize: { xs: '0.95rem', md: '1.05rem' }, fontWeight: 400, color: 'text.secondary', maxWidth: '600px', lineHeight: 1.7 }}>
            教学视频与摄影现场记录
          </Typography>
        </Box>

        {isEmpty ? (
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
              border: '1px dashed rgba(224,164,88,0.25)',
              borderRadius: 2,
              bgcolor: 'rgba(255,255,255,0.02)',
            }}
          >
            <OndemandVideoOutlined sx={{ fontSize: 44, color: 'primary.main' }} />
            <Box>
              <Typography variant="h5" sx={{ fontWeight: 600, fontSize: '1.3rem', mb: 0.5 }}>视频内容筹备中</Typography>
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>摄影教学与幕后记录正在制作，敬请期待。</Typography>
            </Box>
            {safeExternalUrl(config?.socialLinks?.bilibili) && (
              <Button
                variant="outlined"
                href={safeExternalUrl(config?.socialLinks?.bilibili) ?? ''}
                target="_blank"
                rel="noopener noreferrer"
                sx={{ borderRadius: '50px', textTransform: 'none' }}
              >
                访问我的 B 站空间
              </Button>
            )}
          </Box>
        ) : (
        <>
        <Grid container spacing={4}>
          {isLoading ? (
            <SectionSkeleton
              count={6}
              variant="rectangular"
              height={350}
              columns={{ xs: 12, sm: 6, md: 4 }}
              spacing={4}
            />
          ) : (
            videos.map((video) => (
              <Grid size={{ xs: 12, sm: 6, md: 4 }} key={video.id}>
               <Card
                 className="video-card"
                 onClick={() => window.open(video.videoUrl, '_blank', 'noopener,noreferrer')}
                  sx={{
                    bgcolor: '#111',
                    border: '1px solid rgba(255,255,255,0.06)',
                    cursor: 'pointer',
                    height: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                    overflow: 'hidden',
                    transition: 'transform 0.35s cubic-bezier(0.165, 0.84, 0.44, 1), border-color 0.35s ease, box-shadow 0.35s ease',
                    '@media (hover: hover)': {
                      '&:hover': {
                        transform: 'translateY(-5px)',
                        borderColor: 'rgba(224,164,88,0.35)',
                        boxShadow: '0 20px 40px rgba(0,0,0,0.45)',
                        '& img': { transform: 'scale(1.05)' },
                      },
                    },
                  }}
                >
                  <Box sx={{ position: 'relative', overflow: 'hidden' }}>
                    <VideoCover video={video} />
                    {video.category && (
                      <Chip
                        label={video.category}
                        size="small"
                        sx={{
                          position: 'absolute',
                          top: 8,
                          left: 8,
                          bgcolor: video.category === '教学视频' ? 'rgba(255,87,34,0.9)' : 'rgba(76,175,80,0.9)',
                          color: 'white',
                          fontSize: '0.75rem',
                          fontWeight: 400,
                          letterSpacing: '0.02em',
                        }}
                      />
                    )}
                    {video.durationText && (
                      <Chip
                        label={video.durationText}
                        size="small"
                        sx={{
                          position: 'absolute',
                          bottom: 8,
                          right: 8,
                          bgcolor: 'rgba(0,0,0,0.8)',
                          color: 'white',
                          fontSize: '0.75rem',
                          fontWeight: 400,
                          letterSpacing: '0.02em',
                        }}
                      />
                    )}
                  </Box>
                  <CardContent sx={{ p: 3, pt: 2.5, flexGrow: 1, display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
                    <Typography variant="h6" sx={{ fontSize: { xs: '1rem', md: '1.125rem' }, mb: 1, fontWeight: 500, lineHeight: 1.45, letterSpacing: '0', textTransform: 'none', color: '#EAEAEA' }}>
                      {video.title}
                    </Typography>
                    <Typography variant="body2" sx={{ color: 'text.secondary', fontSize: '0.875rem', fontWeight: 400, mb: 2, lineHeight: 1.65, textAutospace: 'normal' }}>
                      {video.description}
                    </Typography>
                    <Button
                      startIcon={<OpenInNew />}
                      href={video.videoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      size="small"
                      onClick={(e) => e.stopPropagation()}
                      sx={{
                        color: 'primary.main',
                        textTransform: 'none',
                        px: 0,
                        py: 0.5,
                        mt: 'auto',
                        border: 'none',
                        minWidth: 0,
                        '&:hover': { bgcolor: 'transparent', color: 'primary.main' },
                      }}
                    >
                      {getPlatformLabel(video.platform)}
                    </Button>
                  </CardContent>
                </Card>
              </Grid>
            ))
          )}
        </Grid>

        {safeExternalUrl(config?.socialLinks?.bilibili) && (
          <Box sx={{ mt: { xs: 6, md: 7 }, textAlign: 'center' }}>
          <Button
            variant="outlined"
            href={safeExternalUrl(config?.socialLinks?.bilibili) ?? ''}
            target="_blank"
            rel="noopener noreferrer"
            sx={{
              px: 4,
              py: 1.5,
              borderRadius: '50px',
              borderColor: 'rgba(255,255,255,0.2)',
              color: 'text.primary',
              textTransform: 'none',
              fontSize: '1rem',
              '&:hover': {
                borderColor: 'primary.main',
                bgcolor: 'rgba(255,255,255,0.05)',
              },
            }}
          >
            访问我的 B 站空间
            </Button>
            </Box>
        )}
        </>
        )}
      </Container>
    </Box>
  );
};

export default VideoSection;
