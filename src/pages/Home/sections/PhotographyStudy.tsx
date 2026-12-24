import { Box, Typography, Container, Card, CardContent, Chip, Button, Stack, Grid } from '@mui/material';
import { CalendarToday, LocationOn, People, ArrowForward, SchoolOutlined } from '@mui/icons-material';
import { useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useGSAP } from '@gsap/react';
import { gsap, ScrollTrigger } from '@/utils/gsap';
import { useWorkshops } from '@/hooks/useWorkshops';
import type { WorkshopStatus } from '@/types/api';
import ResponsiveImage from '@/components/ui/ResponsiveImage';
import { getImageSource, getImageSrcSet } from '@/utils/imageVariants';
import { prefersReducedMotion } from '@/utils/motion';
import SectionSkeleton from '@/components/ui/SectionSkeleton';

const statusMap: Record<WorkshopStatus, string> = {
  draft: '草稿',
  published: '已发布',
  registration_open: '报名中',
  full: '已满员',
  closed: '已结束',
};

const PhotographyStudy = () => {
  const sectionRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const { data, isLoading } = useWorkshops({ featured: true, pageSize: 2 });
  const workshops = data?.items ?? [];
  const isSingle = workshops.length === 1;
  const isEmpty = !isLoading && workshops.length === 0;

  useGSAP(() => {
    if (prefersReducedMotion()) return;
    if (data?.items?.length) {
      gsap.fromTo('.photography-study-card',
        { y: 28, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.8, stagger: 0.12, ease: 'power2.out',
          scrollTrigger: { trigger: sectionRef.current, start: 'top 88%' },
          onComplete: () => { gsap.set('.photography-study-card', { clearProps: 'transform' }); } },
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

  const handleCardClick = (slug: string) => {
    navigate(`/workshops/${slug}`);
  };

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    // 无有效日期时返回 null，调用方隐藏整行，避免渲染无意义的 "--"
    if (isNaN(d.getTime())) return null;
    return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
  };

  const isFull = (status: WorkshopStatus) => status === 'full';
  const isOpen = (status: WorkshopStatus) => status === 'registration_open';

  return (
    <Box
      component="section"
      ref={sectionRef}
      id="photographystudy"
      sx={{
        py: { xs: 8, md: 12 },
        bgcolor: '#080808',
        borderTop: '1px solid rgba(255,255,255,0.06)',
        scrollMarginTop: '100px',
      }}
    >
      <Container maxWidth="xl">
        <Box className="section-title" sx={{ mb: { xs: 5, md: 7 } }}>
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
              mb: 2.5,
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
            <SchoolOutlined sx={{ fontSize: 44, color: 'primary.main' }} />
            <Box>
              <Typography variant="h5" sx={{ fontWeight: 600, fontSize: '1.3rem', mb: 0.5 }}>研学活动筹备中，敬请期待</Typography>
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>新的摄影研学路线与行程正在规划，欢迎关注最新动态。</Typography>
            </Box>
            <Button
              variant="outlined"
              onClick={() => navigate('/workshops')}
              sx={{ borderRadius: '50px', textTransform: 'none', borderColor: 'rgba(224,164,88,0.4)', color: 'primary.main' }}
            >
              查看全部研学
            </Button>
          </Box>
        ) : (
          <Grid container spacing={4} justifyContent={isSingle ? 'center' : 'flex-start'}>
            {isLoading ? (
              <SectionSkeleton
                count={4}
                variant="rectangular"
                height={400}
                columns={{ xs: 12, md: 6 }}
                spacing={4}
              />
            ) : (
              workshops.map((workshop) => (
                <Grid size={isSingle ? { xs: 12, sm: 10, md: 7, lg: 6 } : { xs: 12, md: 6 }} key={workshop.id}>
                 <Card
                   className="photography-study-card interactable"
                   onClick={() => handleCardClick(workshop.slug)}
                    sx={{
                      maxWidth: isSingle ? 640 : undefined,
                      mx: isSingle ? 'auto' : undefined,
                      bgcolor: '#111',
                      border: '1px solid rgba(255,255,255,0.08)',
                      boxShadow: workshop.isFeatured ? '0 0 0 1px rgba(224,164,88,0.5)' : 'none',
                      transition: 'transform 0.35s cubic-bezier(0.165, 0.84, 0.44, 1), border-color 0.35s ease, box-shadow 0.35s ease',
                      height: '100%',
                      display: 'flex',
                      flexDirection: 'column',
                      cursor: 'pointer',
                      overflow: 'hidden',
                      '@media (hover: hover)': {
                        '&:hover': {
                          transform: 'translateY(-5px)',
                          borderColor: workshop.isFeatured ? 'rgba(224,164,88,0.6)' : 'rgba(255,255,255,0.2)',
                          boxShadow: workshop.isFeatured
                            ? '0 0 0 1px rgba(224,164,88,0.7), 0 20px 40px rgba(0,0,0,0.45)'
                            : '0 20px 40px rgba(0,0,0,0.4)',
                          '& img': { transform: 'scale(1.05)' },
                        },
                      },
                    }}
                   >
                    <Box sx={{ position: 'relative', aspectRatio: '16/9', overflow: 'hidden', bgcolor: '#161616' }}>
                      {workshop.coverImage && (
                        <ResponsiveImage
                          src={getImageSource(workshop.coverImage, workshop.coverImageVariants, 'thumbnail')}
                          fallbackSrc={workshop.coverImage}
                          srcSet={getImageSrcSet(workshop.coverImageVariants, 'thumbnail')}
                          alt={workshop.title}
                          sizes={isSingle ? '(min-width: 900px) 560px, calc(100vw - 48px)' : '(min-width: 900px) calc((min(100vw, 1536px) - 80px) / 2), calc(100vw - 48px)'}
                          sx={{
                            width: '100%',
                            height: '100%',
                            objectFit: 'cover',
                            display: 'block',
                            transition: 'transform 0.6s cubic-bezier(0.165, 0.84, 0.44, 1)',
                          }}
                        />
                      )}
                      {workshop.isFeatured && (
                        <Box
                          sx={{
                            position: 'absolute',
                            top: 12,
                            left: 12,
                            px: 1.25,
                            py: 0.25,
                            borderRadius: '50px',
                            bgcolor: 'primary.main',
                            color: '#111',
                            fontSize: '0.7rem',
                            fontWeight: 600,
                            lineHeight: 1.5,
                            letterSpacing: '0.04em',
                            pointerEvents: 'none',
                          }}
                        >
                          精选
                        </Box>
                      )}
                    </Box>
                    <CardContent sx={{ p: { xs: 3, md: 4 }, flexGrow: 1, display: 'flex', flexDirection: 'column' }}>
                      <Stack direction="row" spacing={1} sx={{ mb: 2, flexWrap: 'wrap', rowGap: 1 }}>
                        {workshop.tags.map((tag) => (
                          <Chip
                            key={tag}
                            label={tag}
                            size="small"
                            sx={{
                              bgcolor: workshop.isFeatured ? 'rgba(224, 164, 88, 0.2)' : 'rgba(255,255,255,0.05)',
                              color: workshop.isFeatured ? 'primary.main' : 'text.secondary',
                              fontSize: '0.75rem',
                              fontWeight: 400,
                              letterSpacing: '0.02em',
                              '&:hover': {
                                bgcolor: workshop.isFeatured ? 'rgba(224, 164, 88, 0.3)' : 'rgba(255,255,255,0.1)',
                              },
                            }}
                          />
                        ))}
                        <Chip
                          label={statusMap[workshop.status]}
                          size="small"
                          sx={{
                            bgcolor: workshop.status === 'registration_open' ? 'rgba(76,175,80,0.2)' : workshop.status === 'full' ? 'rgba(244,67,54,0.2)' : 'rgba(255,255,255,0.1)',
                            color: workshop.status === 'registration_open' ? '#4caf50' : workshop.status === 'full' ? '#f44336' : 'text.secondary',
                            fontSize: '0.75rem',
                            fontWeight: 400,
                            letterSpacing: '0.02em',
                          }}
                        />
                      </Stack>

                      <Typography variant="h6" sx={{ fontSize: { xs: '1rem', md: '1.125rem' }, mb: 1.5, fontWeight: 500, lineHeight: 1.45, letterSpacing: '0', textTransform: 'none', color: '#EAEAEA' }}>
                        {workshop.title}
                      </Typography>

                      <Typography variant="body2" sx={{ color: 'text.secondary', fontSize: '0.875rem', fontWeight: 400, mb: 3, lineHeight: 1.65, textAutospace: 'normal' }}>
                        {workshop.summary}
                      </Typography>

                      <Stack spacing={1.5} sx={{ mb: 3 }}>
                        {formatDate(workshop.startDate) && (
                          <Stack direction="row" spacing={1} alignItems="center" sx={{ color: 'text.secondary' }}>
                            <CalendarToday sx={{ fontSize: 18 }} />
                            <Typography variant="body2">{formatDate(workshop.startDate)}</Typography>
                          </Stack>
                        )}
                        <Stack direction="row" spacing={1} alignItems="center" sx={{ color: 'text.secondary' }}>
                          <LocationOn sx={{ fontSize: 18 }} />
                          <Typography variant="body2">{workshop.location}</Typography>
                        </Stack>
                        <Stack direction="row" spacing={1} alignItems="center" sx={{ color: 'text.secondary' }}>
                          <People sx={{ fontSize: 18 }} />
                          <Typography variant="body2">
                            {workshop.enrolledCount}/{workshop.capacity} 人
                          </Typography>
                        </Stack>
                      </Stack>

                      <Box sx={{ mt: 'auto' }}>
                        <Box sx={{ mb: 2 }}>
                          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                            {workshop.level} · {workshop.durationText}
                          </Typography>
                        </Box>

                        <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
                          <Typography variant="h5" sx={{ color: 'primary.main', fontWeight: 600, fontSize: { xs: '1.25rem', md: '1.35rem' }, lineHeight: 1.3 }}>
                            {(() => {
                              const unitMatch = workshop.priceText.match(/^(.*?)(\/.*)$/);
                              const amount = unitMatch ? unitMatch[1] : workshop.priceText;
                              const unit = unitMatch ? unitMatch[2] : '';
                              return (
                                <>
                                  <Box component="span" sx={{ fontFamily: "'Space Grotesk', sans-serif", fontVariantNumeric: 'tabular-nums', letterSpacing: '0.01em' }}>
                                    {amount}
                                  </Box>
                                  {unit && (
                                    <Box component="span" sx={{ fontSize: '0.85rem', fontWeight: 400, color: 'text.secondary', ml: 0.5 }}>
                                      {unit}
                                    </Box>
                                  )}
                                </>
                              );
                            })()}
                          </Typography>
                          <Button
                            variant={isFull(workshop.status) ? 'outlined' : 'contained'}
                            disabled={isFull(workshop.status)}
                            endIcon={workshop.isFeatured ? <ArrowForward sx={{ color: 'inherit' }} /> : null}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleCardClick(workshop.slug);
                            }}
                            sx={{
                              borderRadius: '50px',
                              px: 3,
                              textTransform: 'none',
                              fontWeight: 600,
                              boxShadow: 'none',
                              bgcolor: isOpen(workshop.status) ? 'primary.main' : undefined,
                              color: isOpen(workshop.status) ? '#000000' : undefined,
                              transition: 'background-color 0.3s ease, box-shadow 0.3s ease, transform 0.3s ease',
                              '@media (hover: hover)': {
                                '&:hover': {
                                  bgcolor: isOpen(workshop.status) ? 'primary.main' : undefined,
                                  opacity: isOpen(workshop.status) ? 0.9 : undefined,
                                  boxShadow: isOpen(workshop.status) ? '0 0 20px rgba(224, 164, 88, 0.4)' : undefined,
                                  transform: isOpen(workshop.status) ? 'translateY(-2px)' : undefined,
                                },
                              },
                            }}
                          >
                            {isFull(workshop.status) ? '已满员' : (workshop.isFeatured ? '查看详情' : '立即报名')}
                          </Button>
                        </Stack>
                      </Box>
                    </CardContent>
                  </Card>
                </Grid>
              ))
            )}
          </Grid>
        )}

        <Box sx={{ mt: { xs: 6, md: 7 }, textAlign: 'center', display: isEmpty ? 'none' : 'block' }}>
          <Button
            variant="outlined"
            onClick={() => navigate('/workshops')}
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
            {isEmpty ? '查看全部研学' : '查看更多课程'}
          </Button>
        </Box>
      </Container>
    </Box>
  );
};

export default PhotographyStudy;
