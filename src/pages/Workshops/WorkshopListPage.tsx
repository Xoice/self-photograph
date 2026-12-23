import { useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, Typography, Container, Grid, Skeleton, Chip, Stack, Button } from '@mui/material';
import { CalendarToday, LocationOn, People, ArrowBack, PhotoCamera } from '@mui/icons-material';
import { useGSAP } from '@gsap/react';
import { gsap } from '@/utils/gsap';
import { useWorkshops } from '@/hooks/useWorkshops';
import SEOHead from '@/components/ui/SEOHead';
import type { WorkshopStatus } from '@/types/api';
import ResponsiveImage from '@/components/ui/ResponsiveImage';
import { getImageSource, getImageSrcSet, isPlaceholderImage } from '@/utils/imageVariants';
import { prefersReducedMotion } from '@/utils/motion';

const statusMap: Record<WorkshopStatus, string> = {
  draft: '草稿',
  published: '已发布',
  registration_open: '报名中',
  full: '已满员',
  closed: '已结束',
};

const WorkshopListPage = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const { data, isLoading, isError, refetch } = useWorkshops({ pageSize: 100 });
  const workshops = data?.items ?? [];

  useGSAP(() => {
    if (prefersReducedMotion()) return;
    gsap.fromTo('.workshop-grid-item',
      { y: 50, opacity: 0 },
      {
        y: 0,
        opacity: 1,
        duration: 0.8,
        stagger: 0.1,
        ease: 'power3.out',
        scrollTrigger: {
          trigger: containerRef.current,
          start: 'top 80%',
        },
      },
    );
  }, { scope: containerRef, dependencies: [workshops.length] });

  return (
    <Box ref={containerRef} sx={{ minHeight: '100vh', bgcolor: '#0a0a0a', pt: { xs: 9, md: 12 }, pb: { xs: 8, md: 10 } }}>
      <SEOHead title="摄影研学" description="深入自然与文化的摄影研学之旅。" url="/workshops" />
      <Container maxWidth="xl">
        <Button
          onClick={() => navigate('/#photographystudy')}
          startIcon={<ArrowBack />}
          sx={{
            mb: 4,
            color: '#EAEAEA',
            textTransform: 'none',
            fontSize: '1rem',
            '&:hover': { color: 'primary.main' },
          }}
        >
          返回首页
        </Button>

        <Box sx={{ mb: 6 }}>
          <Typography variant="h1" sx={{ fontSize: { xs: '2.5rem', md: '4rem' }, fontWeight: 700, mb: 2 }}>
            摄影研学
          </Typography>
          <Typography variant="body1" sx={{ fontSize: '1.2rem', color: 'text.secondary', maxWidth: '600px' }}>
            深入自然与文化的摄影研学之旅。与志同道合的摄影爱好者一起，探索世界的美。
          </Typography>
        </Box>

        {isLoading ? (
          <Grid container spacing={3}>
            {Array.from({ length: 6 }).map((_, i) => (
              <Grid key={i} size={{ xs: 12, sm: 6, md: 4 }}>
                <Skeleton variant="rectangular" height={360} sx={{ bgcolor: '#1a1a1a', borderRadius: 1 }} />
              </Grid>
            ))}
          </Grid>
        ) : (
          <Grid container spacing={3}>
            {workshops.map((ws) => (
              <Grid key={ws.id} size={{ xs: 12, sm: 6, md: 4 }}>
                <Box
                  className="workshop-grid-item interactable"
                  role="button"
                  tabIndex={0}
                  onClick={() => navigate(`/workshops/${ws.slug}`)}
                  onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); navigate(`/workshops/${ws.slug}`); } }}
                  sx={{
                    bgcolor: '#111',
                    border: ws.isFeatured ? '2px solid' : '1px solid rgba(255,255,255,0.05)',
                    borderColor: ws.isFeatured ? 'primary.main' : 'transparent',
                    borderRadius: 1,
                    overflow: 'hidden',
                    cursor: 'pointer',
                    transition: 'all 0.5s cubic-bezier(0.165, 0.84, 0.44, 1)',
                    '&:hover': {
                      transform: 'translateY(-8px)',
                      borderColor: ws.isFeatured ? 'primary.main' : 'rgba(255,255,255,0.2)',
                      boxShadow: ws.isFeatured ? '0 20px 40px rgba(224, 164, 88, 0.2)' : '0 20px 40px rgba(0,0,0,0.4)',
                    },
                    '&:hover img': { transform: 'scale(1.08)' },
                  }}
                >
                  <Box sx={{ position: 'relative', aspectRatio: '16/9', overflow: 'hidden' }}>
                    {!isPlaceholderImage(ws.coverImage) ? (
                     <ResponsiveImage
                       src={getImageSource(ws.coverImage, ws.coverImageVariants, 'thumbnail')}
                       fallbackSrc={ws.coverImage}
                       srcSet={getImageSrcSet(ws.coverImageVariants, 'thumbnail')}
                       alt={ws.title}
                       sizes="(min-width: 900px) calc((min(100vw, 1200px) - 72px) / 3), (min-width: 600px) calc((100vw - 72px) / 2), calc(100vw - 48px)"
                      sx={{
                        width: '100%',
                        height: '100%',
                        objectFit: 'cover',
                        transition: 'transform 0.7s cubic-bezier(0.165, 0.84, 0.44, 1)',
                      }}
                     />
                    ) : (
                      // 无封面时渲染品牌色渐变占位，避免出现纯黑空块
                      <Box
                        aria-hidden
                        sx={{
                          width: '100%',
                          height: '100%',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          background: 'linear-gradient(135deg, rgba(224,164,88,0.16) 0%, rgba(224,164,88,0.04) 55%, rgba(255,255,255,0.02) 100%)',
                          color: 'rgba(224,164,88,0.55)',
                        }}
                      >
                        <PhotoCamera sx={{ fontSize: 40 }} />
                      </Box>
                    )}
                    {ws.isFeatured && (
                      <Chip
                        label="重磅推出"
                        size="small"
                        sx={{
                          position: 'absolute',
                          top: 12,
                          left: 12,
                          bgcolor: 'primary.main',
                          color: '#000',
                          fontWeight: 600,
                          fontSize: '0.75rem',
                        }}
                      />
                    )}
                    <Chip
                      label={statusMap[ws.status]}
                      size="small"
                      sx={{
                        position: 'absolute',
                        top: 12,
                        right: 12,
                        bgcolor: ws.status === 'registration_open' ? 'rgba(76,175,80,0.9)' : ws.status === 'full' ? 'rgba(244,67,54,0.9)' : 'rgba(255,255,255,0.2)',
                        color: '#fff',
                        fontWeight: 600,
                        fontSize: '0.75rem',
                      }}
                    />
                  </Box>

                  <Stack spacing={1.5} sx={{ p: { xs: 2, sm: 3 } }}>
                    <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', gap: 0.5 }}>
                      {ws.tags.map((tag) => (
                        <Chip
                          key={tag}
                          label={tag}
                          size="small"
                          sx={{
                            bgcolor: ws.isFeatured ? 'rgba(224,164,88,0.2)' : 'rgba(255,255,255,0.05)',
                            color: ws.isFeatured ? 'primary.main' : 'text.secondary',
                            fontSize: '0.7rem',
                          }}
                        />
                      ))}
                    </Stack>

                    <Typography variant="h6" sx={{ fontWeight: 600, lineHeight: 1.3 }}>
                      {ws.title}
                    </Typography>

                    {ws.summary && (
                      <Typography variant="body2" sx={{ color: 'text.secondary', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                        {ws.summary}
                      </Typography>
                    )}

                    <Stack spacing={0.5}>
                      {ws.startDate && (
                        <Stack direction="row" spacing={1} alignItems="center">
                          <CalendarToday sx={{ color: 'primary.main', fontSize: 16 }} />
                          <Typography variant="body2" sx={{ color: '#888', fontSize: '0.85rem' }}>
                            {new Date(ws.startDate).toLocaleDateString('zh-CN')}
                            {ws.endDate ? ` - ${new Date(ws.endDate).toLocaleDateString('zh-CN')}` : ''}
                          </Typography>
                        </Stack>
                      )}
                      {ws.location && (
                        <Stack direction="row" spacing={1} alignItems="center">
                          <LocationOn sx={{ color: 'primary.main', fontSize: 16 }} />
                          <Typography variant="body2" sx={{ color: '#888', fontSize: '0.85rem' }}>{ws.location}</Typography>
                        </Stack>
                      )}
                      {ws.capacity && (
                        <Stack direction="row" spacing={1} alignItems="center">
                          <People sx={{ color: 'primary.main', fontSize: 16 }} />
                          <Typography variant="body2" sx={{ color: '#888', fontSize: '0.85rem' }}>
                            {ws.enrolledCount}/{ws.capacity}人
                          </Typography>
                        </Stack>
                      )}
                    </Stack>

                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', pt: 1 }}>
                      <Typography variant="h6" sx={{ color: 'primary.main', fontWeight: 600 }}>
                        {ws.priceText}
                      </Typography>
                      <Chip
                        label={ws.level}
                        size="small"
                        sx={{ bgcolor: 'rgba(255,255,255,0.08)', color: '#888' }}
                      />
                    </Box>
                  </Stack>
                </Box>
              </Grid>
            ))}
          </Grid>
        )}

        {isError && !isLoading && (
          <Box sx={{ textAlign: 'center', py: 10 }}>
            <Typography variant="h6" sx={{ color: 'text.secondary', mb: 3 }}>
              研学活动加载失败，请稍后重试
            </Typography>
            <Button variant="outlined" onClick={() => refetch()}>重新加载</Button>
          </Box>
        )}

        {!isError && !isLoading && workshops.length === 0 && (
          <Box sx={{ textAlign: 'center', py: 10 }}>
            <Typography variant="h6" sx={{ color: 'text.secondary' }}>
              暂无研学活动
            </Typography>
          </Box>
        )}
      </Container>
    </Box>
  );
};

export default WorkshopListPage;
