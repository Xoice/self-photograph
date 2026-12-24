import { useState } from 'react';
import type { KeyboardEvent, SyntheticEvent } from 'react';
import { Box, Typography, Container, Grid, Stack, Skeleton } from '@mui/material';
import TagChip from '@/components/ui/TagChip';
import { PlayArrow, PlayCircleOutline, OndemandVideoOutlined, OpenInNew, ArrowOutward } from '@mui/icons-material';
import { useRef, useEffect } from 'react';
import { useGSAP } from '@gsap/react';
import { gsap, ScrollTrigger } from '@/utils/gsap';
import ResponsiveImage from '@/components/ui/ResponsiveImage';
import { useVideos } from '@/hooks/useVideos';
import { useSiteConfig } from '@/hooks/useSiteConfig';
import { safeExternalUrl } from '@/utils/safeExternalUrl';
import { getImageSource, getImageSrcSet, isPlaceholderImage } from '@/utils/imageVariants';
import { prefersReducedMotion } from '@/utils/motion';
import type { VideoItem } from '@/types/api';

const getPlatformLabel = (platform?: string) => {
  const trimmed = (platform || '').trim();
  if (!trimmed) return '观看视频';
  const normalized = trimmed.toLowerCase();
  if (normalized === 'bilibili' || normalized === 'b站') return '在 B 站观看';
  return `在 ${trimmed} 观看`;
};

const openVideo = (videoUrl: string) => {
  const safeUrl = safeExternalUrl(videoUrl);
  if (safeUrl) window.open(safeUrl, '_blank', 'noopener,noreferrer');
};

const VideoCover = ({
  video,
  mode,
}: {
  video: Pick<VideoItem, 'title' | 'coverImage' | 'coverImageVariants' | 'category' | 'durationText'>;
  mode: 'stage' | 'list';
}) => {
  const [coverFailed, setCoverFailed] = useState(false);
  const showPlaceholder = isPlaceholderImage(video.coverImage) || coverFailed;
  const isStage = mode === 'stage';
  const preferred = isStage ? 'medium' : 'thumbnail';

  return (
    <Box
      sx={{
        position: 'relative',
        width: '100%',
        aspectRatio: '16 / 9',
        overflow: 'hidden',
        borderRadius: 0,
        bgcolor: '#141414',
        background: showPlaceholder
          ? 'radial-gradient(circle at 30% 25%, rgba(224,164,88,0.14), transparent 55%), linear-gradient(135deg, #1d1d22 0%, #101014 100%)'
          : undefined,
      }}
    >
      {showPlaceholder ? (
        <Box
          sx={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <PlayCircleOutline sx={{ fontSize: isStage ? 56 : 24, color: 'primary.main', opacity: 0.85 }} />
        </Box>
      ) : (
        <ResponsiveImage
          src={getImageSource(video.coverImage, video.coverImageVariants, preferred)}
          fallbackSrc={video.coverImage}
          srcSet={getImageSrcSet(video.coverImageVariants, preferred)}
          alt={video.title}
          sizes={isStage ? '(min-width: 900px) 62vw, 100vw' : '(min-width: 900px) 136px, 116px'}
          onError={() => setCoverFailed(true)}
          sx={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            objectPosition: 'center 22%',
            display: 'block',
            transition: 'filter 0.25s ease, transform 0.6s cubic-bezier(0.165, 0.84, 0.44, 1)',
          }}
        />
      )}

      {isStage ? (
        <>
          <Box
            sx={{
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: 0,
              height: '35%',
              background: 'linear-gradient(to top, rgba(0,0,0,0.65), transparent)',
              pointerEvents: 'none',
            }}
          />
          {video.category && (
            <TagChip
              variant="media"
              label={video.category}
              sx={{ position: 'absolute', top: { xs: 10, md: 14 }, left: { xs: 10, md: 14 } }}
            />
          )}
          {video.durationText && (
            <TagChip
              variant="media"
              label={video.durationText}
              sx={{ position: 'absolute', bottom: { xs: 10, md: 14 }, right: { xs: 10, md: 14 } }}
            />
          )}
          <Box
            aria-hidden
            sx={{
              position: 'absolute',
              top: '50%',
              left: '50%',
              transform: 'translate(-50%, -50%)',
              width: { xs: 48, md: 68 },
              height: { xs: 48, md: 68 },
              borderRadius: '50%',
              border: '1.5px solid rgba(255,255,255,0.82)',
              bgcolor: 'rgba(0,0,0,0.28)',
              backdropFilter: 'blur(3px)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#FFFFFF',
              opacity: 0.9,
              transition: 'color 0.25s ease, border-color 0.25s ease, background-color 0.25s ease, scale 0.25s ease',
              pointerEvents: 'none',
              '.video-stage:hover &': {
                color: '#E0A458',
                borderColor: '#E0A458',
                bgcolor: 'rgba(0,0,0,0.42)',
                scale: '1.08',
              },
            }}
          >
            <PlayArrow sx={{ fontSize: { xs: 26, md: 34 }, ml: '2px' }} />
          </Box>
        </>
      ) : (
        <>
          {video.durationText && (
            <TagChip
              variant="media"
              label={video.durationText}
              sx={{
                position: 'absolute',
                bottom: 4,
                right: 4,
                height: 20,
                px: '6px',
                fontSize: '0.65rem',
                border: 'none',
                bgcolor: 'rgba(0,0,0,0.72)',
              }}
            />
          )}
        </>
      )}
    </Box>
  );
};

const VideoSection = () => {
  const sectionRef = useRef<HTMLDivElement>(null);
  const { data, isLoading } = useVideos({ pageSize: 6, publishedOnly: true });
  const { data: config } = useSiteConfig();
  const videos = data?.items ?? [];
  const featured = videos[0];
  const playlist = videos.slice(1, 4);
  const isEmpty = !isLoading && videos.length === 0;
  const bilibiliUrl = safeExternalUrl(config?.socialLinks?.bilibili);

  useGSAP(() => {
    if (prefersReducedMotion()) return;
    gsap.fromTo('.section-title',
      { opacity: 0, x: -16 },
      {
        opacity: 1, x: 0, duration: 0.85, ease: 'power2.out',
        scrollTrigger: { trigger: sectionRef.current, start: 'top 85%' },
      },
    );
    if (videos.length > 0) {
      gsap.fromTo('.video-reveal',
        { y: 16, opacity: 0 },
        {
          y: 0, opacity: 1, duration: 0.7, stagger: 0.08, ease: 'power2.out',
          clearProps: 'transform',
          scrollTrigger: { trigger: sectionRef.current, start: 'top 85%' },
          onComplete: () => { gsap.set('.video-reveal', { clearProps: 'transform' }); },
        },
      );
    }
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

  const handleStageKeyDown = (event: KeyboardEvent<HTMLDivElement>, videoUrl: string) => {
    if (event.key === 'Enter' || event.key === ' ') {
      if (event.target !== event.currentTarget) return;
      event.preventDefault();
      openVideo(videoUrl);
    }
  };

  const stopAndOpen = (event: SyntheticEvent) => {
    event.stopPropagation();
  };

  return (
    <Box
      component="section"
      ref={sectionRef}
      id="video"
      sx={{
        py: { xs: 8, md: 10 },
        bgcolor: 'background.default',
        borderTop: '1px solid rgba(255,255,255,0.06)',
        scrollMarginTop: '100px',
      }}
    >
      <Container maxWidth="xl">
        <Box
          className="section-title"
          sx={{
            mb: { xs: 4, md: 5 },
            display: 'flex',
            flexDirection: { xs: 'column', md: 'row' },
            alignItems: { xs: 'flex-start', md: 'flex-end' },
            justifyContent: 'space-between',
            gap: { xs: 2.5, md: 4 },
          }}
        >
          <Box>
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
            <Typography variant="body1" sx={{ fontSize: { xs: '0.95rem', md: '1.05rem' }, fontWeight: 400, color: 'text.secondary', mt: 2, lineHeight: 1.7 }}>
              教学视频与摄影现场记录
            </Typography>
          </Box>

          {bilibiliUrl && (
            <Box
              component="a"
              href={bilibiliUrl}
              target="_blank"
              rel="noopener noreferrer"
              sx={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 0.75,
                minHeight: 44,
                fontSize: '0.9rem',
                color: 'text.secondary',
                textDecoration: 'none',
                whiteSpace: 'nowrap',
                transition: 'color 0.2s ease',
                '&:hover': { color: 'primary.main' },
                '&:focus-visible': { outline: '2px solid #E0A458', outlineOffset: 4 },
              }}
            >
              访问我的 B 站空间
              <ArrowOutward sx={{ fontSize: 16 }} />
            </Box>
          )}
        </Box>

        {isEmpty ? (
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 3,
              flexWrap: 'wrap',
              py: { xs: 3, md: 4 },
              px: { xs: 2.5, md: 4 },
              border: '1px solid rgba(234,234,234,0.1)',
              borderRadius: 0,
              bgcolor: 'rgba(255,255,255,0.015)',
            }}
          >
            <OndemandVideoOutlined sx={{ fontSize: 30, color: 'text.secondary' }} />
            <Box sx={{ flex: 1, minWidth: 200 }}>
              <Typography variant="h5" sx={{ fontWeight: 600, fontSize: '1.15rem', mb: 0.5, color: '#EAEAEA' }}>视频内容筹备中</Typography>
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>摄影教学与幕后记录正在制作，敬请期待。</Typography>
            </Box>
          </Box>
        ) : isLoading || !featured ? (
          <Grid container spacing={{ xs: 3, md: 4 }}>
            <Grid size={{ xs: 12, md: 8 }}>
              <Skeleton variant="rectangular" sx={{ width: '100%', aspectRatio: '16 / 9', height: 'auto', borderRadius: 0, bgcolor: '#141414' }} />
              <Skeleton variant="text" width="45%" sx={{ fontSize: '1.5rem', mt: 1.5, bgcolor: '#141414' }} />
              <Skeleton variant="text" width="70%" sx={{ bgcolor: '#141414' }} />
            </Grid>
            <Grid size={{ xs: 12, md: 4 }}>
              {[0, 1, 2].map((item) => (
                <Box key={item} sx={{ display: 'flex', gap: 2, py: 2, borderTop: item === 0 ? 'none' : '1px solid rgba(255,255,255,0.08)' }}>
                  <Skeleton variant="rectangular" sx={{ width: { xs: 112, md: 136 }, aspectRatio: '16 / 9', height: 'auto', flexShrink: 0, borderRadius: 0, bgcolor: '#141414' }} />
                  <Box sx={{ flex: 1 }}>
                    <Skeleton variant="text" width="90%" sx={{ bgcolor: '#141414' }} />
                    <Skeleton variant="text" width="60%" sx={{ bgcolor: '#141414' }} />
                  </Box>
                </Box>
              ))}
            </Grid>
          </Grid>
        ) : (
          <Grid container spacing={{ xs: 3, md: 4 }} alignItems="stretch">
            <Grid size={{ xs: 12, md: playlist.length > 0 ? 8 : 10 }}>
              <Box
                className="video-stage video-reveal"
                role="link"
                tabIndex={0}
                aria-label={`${featured.title}（${getPlatformLabel(featured.platform)}）`}
                onClick={() => openVideo(featured.videoUrl)}
                onKeyDown={(event) => handleStageKeyDown(event, featured.videoUrl)}
                sx={{
                  cursor: 'pointer',
                  textDecoration: 'none',
                  outline: 'none',
                  '&:focus-visible': { outline: '2px solid #E0A458', outlineOffset: 4 },
                }}
              >
                <VideoCover video={featured} mode="stage" />
                <Box sx={{ mt: 2 }}>
                  <Typography
                    variant="h3"
                    sx={{
                      fontSize: { xs: '1.1rem', md: '1.5rem' },
                      fontWeight: 500,
                      lineHeight: 1.4,
                      letterSpacing: '0.01em',
                      color: '#EAEAEA',
                      transition: 'color 0.2s ease',
                      '.video-stage:hover &, .video-stage:focus-visible &': { color: 'primary.main' },
                    }}
                  >
                    {featured.title}
                  </Typography>
                  <Box
                    sx={{
                      mt: 1,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: 1.5,
                    }}
                  >
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, minWidth: 0, flex: 1 }}>
                      {featured.description && (
                        <Typography
                          variant="body2"
                          sx={{
                            fontSize: '0.875rem',
                            color: 'text.secondary',
                            lineHeight: 1.6,
                            display: '-webkit-box',
                            WebkitLineClamp: 1,
                            WebkitBoxOrient: 'vertical',
                            overflow: 'hidden',
                            minWidth: 0,
                          }}
                        >
                          {featured.description}
                        </Typography>
                      )}
                    </Box>
                    <Box
                      component="a"
                      href={safeExternalUrl(featured.videoUrl) ?? undefined}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={stopAndOpen}
                      sx={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 0.5,
                        minHeight: 40,
                        flexShrink: 0,
                        fontSize: '0.875rem',
                        fontWeight: 500,
                        color: 'primary.main',
                        textDecoration: 'none',
                        '&:hover': { textDecoration: 'underline', textUnderlineOffset: 4 },
                        '&:focus-visible': { outline: '2px solid #E0A458', outlineOffset: 2 },
                      }}
                    >
                      {getPlatformLabel(featured.platform)}
                      <OpenInNew sx={{ fontSize: 14 }} />
                    </Box>
                  </Box>
                  {(featured.category || featured.durationText) && (
                    <Typography variant="caption" sx={{ display: 'block', mt: 0.5, fontSize: '0.75rem', color: '#8C8C8C', letterSpacing: '0.03em' }}>
                      {[featured.category, featured.durationText].filter(Boolean).join(' · ')}
                    </Typography>
                  )}
                </Box>
              </Box>
            </Grid>

            {playlist.length > 0 && (
              <Grid size={{ xs: 12, md: 4 }} sx={{ minWidth: 0 }}>
                <Stack
                  className="video-playlist"
                  spacing={0}
                  component="div"
                  sx={{ height: '100%', justifyContent: 'flex-start' }}
                >
                  {playlist.map((video, index) => {
                    const href = safeExternalUrl(video.videoUrl) ?? undefined;
                    return (
                      <Box
                        key={video.id}
                        component={href ? 'a' : 'div'}
                        href={href}
                        target={href ? '_blank' : undefined}
                        rel={href ? 'noopener noreferrer' : undefined}
                        className="video-playlist-item video-reveal"
                        sx={{
                          display: 'flex',
                          alignItems: 'flex-start',
                          gap: { xs: 1.75, md: 2 },
                          pt: index === 0 ? { xs: 0, md: 0 } : { xs: 2, md: 2 },
                          pb: 2,
                          borderBottom: '1px solid rgba(255,255,255,0.08)',
                          textDecoration: 'none',
                          color: 'inherit',
                          cursor: 'pointer',
                          minHeight: 44,
                          '&:last-of-type': { borderBottom: '1px solid rgba(255,255,255,0.08)' },
                          '&:focus-visible': { outline: '2px solid #E0A458', outlineOffset: 4 },
                          '&:hover .playlist-thumb': { filter: 'brightness(1.12)' },
                          '&:hover .playlist-title': { color: '#E0A458' },
                        }}
                      >
                        <Box
                          sx={{
                            width: { xs: 112, md: 136 },
                            flexShrink: 0,
                          }}
                        >
                          <Box className="playlist-thumb" sx={{ transition: 'filter 0.2s ease' }}>
                            <VideoCover video={video} mode="list" />
                          </Box>
                        </Box>
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                          <Typography
                            className="playlist-title"
                            sx={{
                              fontSize: { xs: '0.9rem', md: '0.95rem' },
                              fontWeight: 500,
                              lineHeight: 1.45,
                              color: '#EAEAEA',
                              display: '-webkit-box',
                              WebkitLineClamp: 2,
                              WebkitBoxOrient: 'vertical',
                              overflow: 'hidden',
                              transition: 'color 0.2s ease',
                            }}
                          >
                            {video.title}
                          </Typography>
                          <Typography
                            sx={{
                              fontSize: '0.75rem',
                              color: '#8C8C8C',
                              mt: 1,
                              lineHeight: 1.4,
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                          >
                            {[video.durationText, video.category].filter(Boolean).join(' · ')}
                          </Typography>
                        </Box>
                      </Box>
                    );
                  })}
                </Stack>
              </Grid>
            )}
          </Grid>
        )}
      </Container>
    </Box>
  );
};

export default VideoSection;
