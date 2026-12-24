import { useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, Typography, Container, Grid, Skeleton, Chip, Stack, Button } from '@mui/material';
import { ArrowBack, PhotoCamera } from '@mui/icons-material';
import { useGSAP } from '@gsap/react';
import { gsap } from '@/utils/gsap';
import { useWorkshops } from '@/hooks/useWorkshops';
import SEOHead from '@/components/ui/SEOHead';
import type { WorkshopStatus } from '@/types/api';
import ResponsiveImage from '@/components/ui/ResponsiveImage';
import { getImageSource, getImageSrcSet, isPlaceholderImage } from '@/utils/imageVariants';
import { prefersReducedMotion } from '@/utils/motion';

const statusMap: Record<WorkshopStatus, string> = {
  draft: '未开放',
  published: '即将开放',
  registration_open: '报名中',
  full: '已满员',
  closed: '已结束',
};

const formatCompactDate = (dateStr?: string | null) => {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return '';
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}.${mm}.${dd}`;
};

const formatListDateRange = (startDate?: string | null, endDate?: string | null) => {
  const start = formatCompactDate(startDate);
  const end = formatCompactDate(endDate);
  if (start && end) return start.slice(0, 4) === end.slice(0, 4) ? `${start} – ${end.slice(5)}` : `${start} – ${end}`;
  if (start) return `${start} 起`;
  if (end) return `截至 ${end}`;
  return '';
};

const WorkshopListPage = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const { data, isLoading, isError, refetch } = useWorkshops({ pageSize: 100 });
  const workshops = data?.items ?? [];

  useGSAP(() => {
    if (prefersReducedMotion()) return;
    gsap.fromTo('.workshop-grid-item',
      { y: 32, opacity: 0 },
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
    <Box ref={containerRef} sx={{ minHeight: '100vh', bgcolor: '#080808', pt: { xs: 9.5, md: 11 }, pb: { xs: 8, md: 10 } }}>
      <SEOHead title="摄影研学" description="深入自然与文化的摄影研学之旅。" url="/workshops" />
      <Container maxWidth="xl">
        <Button
          variant="text"
          onClick={() => navigate('/#photographystudy')}
          startIcon={<ArrowBack sx={{ fontSize: 16 }} />}
          sx={{
            mb: { xs: 3, md: 4 },
            p: 0,
            minWidth: 0,
            minHeight: 24,
            color: '#9E9E9E',
            fontSize: '13.6px',
            fontWeight: 400,
            textTransform: 'none',
            letterSpacing: '0.02em',
            border: 'none',
            bgcolor: 'transparent',
            boxShadow: 'none',
            '& .MuiButton-startIcon': { mr: 0.75 },
            '&:hover': {
              color: '#FFFFFF',
              border: 'none',
              bgcolor: 'transparent',
              boxShadow: 'none',
            },
          }}
        >
          返回首页
        </Button>

        <Box sx={{ mb: { xs: 5, md: 6.5 }, borderBottom: '1px solid rgba(255,255,255,0.08)', pb: { xs: 3.5, md: 4.5 } }}>
          <Typography
            variant="h1"
            sx={{
              fontSize: { xs: '2rem', md: '2.75rem' },
              fontWeight: 600,
              color: '#EAEAEA',
              textTransform: 'none',
              letterSpacing: '0.01em',
              lineHeight: 1.25,
              mb: 2,
            }}
          >
            摄影研学
          </Typography>
          <Typography variant="body1" sx={{ fontSize: { xs: '0.9rem', md: '1rem' }, color: 'text.secondary', maxWidth: '600px', lineHeight: 1.75 }}>
            深入自然与文化的摄影研学之旅。与志同道合的摄影爱好者一起，探索世界的美。
          </Typography>
        </Box>

        {isLoading ? (
          <Grid container spacing={3}>
            {Array.from({ length: 6 }).map((_, i) => (
              <Grid key={i} size={{ xs: 12, sm: 6, md: 4 }}>
                <Skeleton variant="rectangular" height={360} sx={{ bgcolor: '#1a1a1a', borderRadius: 0 }} />
              </Grid>
            ))}
          </Grid>
        ) : (
          <Grid container spacing={{ xs: 3, md: 3.5 }}>
            {workshops.map((ws) => {
              const isOpen = ws.status === 'registration_open';
              const dateRange = formatListDateRange(ws.startDate, ws.endDate);
              return (
                <Grid key={ws.id} size={{ xs: 12, sm: 6, md: 4 }}>
                  <Box
                    className="workshop-grid-item interactable"
                    role="button"
                    tabIndex={0}
                    onClick={() => navigate(`/workshops/${ws.slug}`)}
                    onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); navigate(`/workshops/${ws.slug}`); } }}
                    sx={{
                      bgcolor: '#0D0D0D',
                      border: '1px solid rgba(255,255,255,0.08)',
                      borderRadius: '2px',
                      overflow: 'hidden',
                      cursor: 'pointer',
                      transition: 'border-color 0.35s ease, transform 0.35s ease, box-shadow 0.35s ease',
                      '&:hover': {
                        transform: 'translateY(-3px)',
                        borderColor: 'rgba(224,164,88,0.4)',
                        boxShadow: '0 16px 32px rgba(0,0,0,0.4)',
                      },
                      '&:hover img': { transform: 'scale(1.04)' },
                    }}
                  >
                    <Box sx={{ position: 'relative', aspectRatio: '4/3', overflow: 'hidden', bgcolor: '#111' }}>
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
                            objectPosition: 'center 25%',
                            transition: 'transform 0.7s cubic-bezier(0.165, 0.84, 0.44, 1)',
                          }}
                        />
                      ) : (
                        <Box
                          aria-hidden
                          sx={{
                            width: '100%',
                            height: '100%',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            background: 'linear-gradient(135deg, rgba(224,164,88,0.1) 0%, rgba(224,164,88,0.03) 55%, rgba(255,255,255,0.02) 100%)',
                            color: 'rgba(224,164,88,0.4)',
                          }}
                        >
                          <PhotoCamera sx={{ fontSize: 36 }} />
                        </Box>
                      )}
                      {ws.isFeatured && (
                        <Chip
                          label="精选"
                          size="small"
                          sx={{
                            position: 'absolute',
                            top: 12,
                            left: 12,
                            height: 24,
                            borderRadius: '2px',
                            bgcolor: 'rgba(10,10,10,0.75)',
                            color: '#E0A458',
                            border: '1px solid rgba(224,164,88,0.4)',
                            fontWeight: 500,
                            fontSize: '0.72rem',
                            '& .MuiChip-label': { px: 1 },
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
                          height: 24,
                          borderRadius: '2px',
                          bgcolor: 'rgba(10,10,10,0.78)',
                          color: isOpen ? '#E0A458' : '#B8B8B8',
                          border: isOpen ? '1px solid rgba(224,164,88,0.35)' : '1px solid rgba(255,255,255,0.16)',
                          fontWeight: 400,
                          fontSize: '0.72rem',
                          letterSpacing: '0.04em',
                          '& .MuiChip-label': { px: 1 },
                        }}
                      />
                    </Box>

                    <Stack spacing={1.5} sx={{ p: { xs: 2.25, sm: 2.75 } }}>
                      <Typography
                        variant="h6"
                        sx={{
                          fontSize: { xs: '1.05rem', md: '1.125rem' },
                          fontWeight: 500,
                          color: '#EAEAEA',
                          lineHeight: 1.45,
                          letterSpacing: '0',
                          textTransform: 'none',
                        }}
                      >
                        {ws.title}
                      </Typography>

                      {ws.summary && (
                        <Typography variant="body2" sx={{ color: '#999', fontSize: '0.85rem', lineHeight: 1.65, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                          {ws.summary}
                        </Typography>
                      )}

                      <Stack spacing={0.6} sx={{ pt: 0.25 }}>
                        {dateRange && (
                          <Typography sx={{ color: '#A8A8A8', fontSize: '0.85rem', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>
                            {dateRange}
                          </Typography>
                        )}
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, fontSize: '0.85rem', color: '#888' }}>
                          <Typography component="span" sx={{ fontSize: 'inherit', color: 'inherit', textAutospace: 'normal' }}>{ws.location || '地点待定'}</Typography>
                          {ws.capacity ? (
                            <Typography component="span" sx={{ fontSize: 'inherit', color: 'inherit', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>
                              限 {ws.capacity} 人
                            </Typography>
                          ) : null}
                        </Box>
                      </Stack>

                      {ws.tags.length > 0 && (
                        <Stack direction="row" spacing={0.75} sx={{ flexWrap: 'wrap', gap: 0.75 }}>
                          {ws.tags.map((tag) => (
                            <Chip
                              key={tag}
                              label={tag}
                              size="small"
                              sx={{
                                height: 24,
                                borderRadius: '2px',
                                bgcolor: 'transparent',
                                border: '1px solid rgba(255,255,255,0.1)',
                                color: '#A8A8A8',
                                fontSize: '0.75rem',
                                fontWeight: 400,
                                letterSpacing: '0.02em',
                                '& .MuiChip-label': { px: 1 },
                              }}
                            />
                          ))}
                        </Stack>
                      )}

                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', pt: 1.25, mt: 'auto', borderTop: '1px solid rgba(255,255,255,0.07)' }}>
                        <Typography sx={{ color: '#E0A458', fontFamily: "'Space Grotesk', sans-serif", fontWeight: 600, fontSize: '0.85rem', fontVariantNumeric: 'tabular-nums' }}>
                          {ws.priceText}
                        </Typography>
                        <Chip
                          label={ws.level}
                          size="small"
                          sx={{
                            height: 24,
                            borderRadius: '2px',
                            bgcolor: 'rgba(255,255,255,0.04)',
                            color: '#A8A8A8',
                            fontSize: '0.75rem',
                            fontWeight: 400,
                            letterSpacing: '0.02em',
                            '& .MuiChip-label': { px: 1 },
                          }}
                        />
                      </Box>
                    </Stack>
                  </Box>
                </Grid>
              );
            })}
          </Grid>
        )}

        {isError && !isLoading && (
          <Box sx={{ textAlign: 'center', py: 10 }}>
            <Typography variant="h6" sx={{ color: 'text.secondary', mb: 3, fontSize: '1rem' }}>
              研学活动加载失败，请稍后重试
            </Typography>
            <Button
              variant="outlined"
              onClick={() => refetch()}
              sx={{ borderColor: 'rgba(224,164,88,0.4)', color: '#E0A458', borderRadius: '2px', height: 44, '&:hover': { borderColor: '#E0A458', bgcolor: 'transparent' } }}
            >
              重新加载
            </Button>
          </Box>
        )}

        {!isError && !isLoading && workshops.length === 0 && (
          <Box sx={{ textAlign: 'center', py: 10 }}>
            <Typography variant="h6" sx={{ color: 'text.secondary', fontSize: '1rem' }}>
              暂无研学活动
            </Typography>
          </Box>
        )}
      </Container>
    </Box>
  );
};

export default WorkshopListPage;
