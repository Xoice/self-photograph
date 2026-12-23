import { useRef } from 'react';
import { useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { Box, Typography, Container, Grid, Skeleton, Chip, Stack, Button, Pagination, LinearProgress } from '@mui/material';
import { useGSAP } from '@gsap/react';
import { gsap } from '@/utils/gsap';
import { useGalleryWorks } from '@/hooks/useGalleryWorks';
import { useGalleryCategories } from '@/hooks/useGalleryCategories';
import SEOHead from '@/components/ui/SEOHead';
import ResponsiveImage from '@/components/ui/ResponsiveImage';
import { Home, PhotoLibraryOutlined } from '@mui/icons-material';
import { getImageSource, getImageSrcSet } from '@/utils/imageVariants';
import { prefersReducedMotion } from '@/utils/motion';
import { getFriendlyErrorMessage } from '@/utils/error';

const PAGE_SIZE = 12;

const GalleryListPage = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const listTopRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const currentCategory = searchParams.get('category') || '';
  const rawPage = Number.parseInt(searchParams.get('page') || '1', 10);
  const currentPage = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;
  const { data: categories = [] } = useGalleryCategories();
  const { data, isLoading, isFetching, isError, error, refetch } = useGalleryWorks({
    page: currentPage,
    pageSize: PAGE_SIZE,
    category: currentCategory || undefined,
  });
  const works = data?.items ?? [];
  const pagination = data?.pagination;
  const totalPages = pagination?.totalPages ?? 0;
  const total = pagination?.total ?? 0;
  const categoryKey = currentCategory || 'all';

  const scrollToListTop = () => {
    const el = listTopRef.current;
    const top = el ? el.getBoundingClientRect().top + window.scrollY - 100 : 0;
    window.scrollTo({ top: Math.max(0, top), behavior: 'instant' });
  };

  const handleCategoryFilter = (slug: string) => {
    if (slug) {
      setSearchParams({ category: slug });
    } else {
      setSearchParams({});
    }
  };

  const handlePageChange = (_: unknown, value: number) => {
    const next = new URLSearchParams(searchParams);
    if (value > 1) next.set('page', String(value));
    else next.delete('page');
    setSearchParams(next);
    scrollToListTop();
  };

  useGSAP(() => {
    if (prefersReducedMotion() || works.length === 0) return;
    gsap.fromTo('.gallery-grid-item',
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
  }, { scope: containerRef, dependencies: [categoryKey, works.length] });

  return (
    <Box ref={containerRef} sx={{ minHeight: '100vh', bgcolor: '#050505', pt: { xs: 9, md: 12 }, pb: { xs: 8, md: 10 } }}>
      <SEOHead title="画廊" description="精选作品集。在这里，光影不再是物理现象，而是叙事的语言。" url="/gallery" />
      <Container maxWidth="xl">
        <Button
          onClick={() => navigate('/#gallery')}
          startIcon={<Home />}
          sx={{ mb: 4, color: '#EAEAEA', textTransform: 'none', fontSize: '0.9rem', '&:hover': { color: 'primary.main' } }}
        >
          返回首页
        </Button>
        <Box sx={{ mb: 4 }}>
          <Typography variant="h1" sx={{ fontSize: { xs: '2.5rem', md: '4rem' }, fontWeight: 700, mb: 2 }}>
            画廊
          </Typography>
          <Typography variant="body1" sx={{ fontSize: '1.2rem', color: 'text.secondary', maxWidth: '600px' }}>
            精选作品集。在这里，光影不再是物理现象，而是叙事的语言。
          </Typography>
        </Box>

        <Stack direction="row" spacing={1} sx={{ mb: 1, flexWrap: 'wrap', gap: 1 }}>
          <Chip
            label="全部"
            onClick={() => handleCategoryFilter('')}
            sx={{
              bgcolor: !currentCategory ? 'primary.main' : 'rgba(255,255,255,0.08)',
              color: !currentCategory ? '#000' : '#888',
              fontWeight: 600,
              '&:hover': { bgcolor: !currentCategory ? 'primary.main' : 'rgba(255,255,255,0.12)' },
            }}
          />
          {categories.map((cat) => (
            <Chip
              key={cat.id}
              label={cat.name}
              onClick={() => handleCategoryFilter(cat.slug)}
              sx={{
                bgcolor: currentCategory === cat.slug ? 'primary.main' : 'rgba(255,255,255,0.08)',
                color: currentCategory === cat.slug ? '#000' : '#888',
                fontWeight: 600,
                '&:hover': { bgcolor: currentCategory === cat.slug ? 'primary.main' : 'rgba(255,255,255,0.12)' },
              }}
            />
          ))}
        </Stack>

        <Box sx={{ position: 'relative', height: 2, mb: 3, bgcolor: isFetching && !isLoading ? 'rgba(224,164,88,0.1)' : 'transparent', borderRadius: 1 }}>
          {isFetching && !isLoading && (
            <LinearProgress
              color="primary"
              data-testid="gallery-fetching-progress"
              sx={{ position: 'absolute', inset: 0, height: 2, bgcolor: 'transparent' }}
            />
          )}
        </Box>

        <Box ref={listTopRef} data-testid="gallery-list-content">
          {!isLoading && !isError && total > 0 && (
            <Typography variant="body2" sx={{ color: 'text.secondary', mb: 3 }}>
              共 {total} 件作品{pagination ? ` · 第 ${currentPage}/${Math.max(totalPages, 1)} 页` : ''}
            </Typography>
          )}

        {isLoading ? (
          <Grid container spacing={3}>
            {Array.from({ length: 8 }).map((_, i) => (
              <Grid key={i} size={{ xs: 12, sm: 6, md: 4, lg: 3 }}>
                <Skeleton variant="rectangular" height={400} sx={{ bgcolor: '#1a1a1a', borderRadius: 1 }} />
              </Grid>
            ))}
          </Grid>
        ) : (
          <Grid container spacing={3}>
            {works.map((work) => (
              <Grid key={work.id} size={{ xs: 12, sm: 6, md: 4, lg: 3 }}>
                <Box
                  className="gallery-grid-item interactable"
                  role="button"
                  tabIndex={0}
                  onClick={() => navigate(`/gallery/${work.slug}`, { state: { from: location.pathname + location.search } })}
                  onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); navigate(`/gallery/${work.slug}`, { state: { from: location.pathname + location.search } }); } }}
                  sx={{
                    position: 'relative',
                    height: { xs: 'min(62svh, 420px)', sm: 400 },
                    bgcolor: '#111',
                    borderRadius: 1,
                    overflow: 'hidden',
                    cursor: 'pointer',
                    transition: 'transform 0.5s cubic-bezier(0.165, 0.84, 0.44, 1), box-shadow 0.5s ease',
                    '&:hover': {
                      transform: { xs: 'none', md: 'translateY(-8px)' },
                      boxShadow: { xs: 'none', md: '0 20px 40px rgba(0,0,0,0.5)' },
                    },
                    '&:focus-visible': {
                      outline: 'none',
                      boxShadow: { xs: 'inset 0 0 0 2px #E0A458', md: '0 20px 40px rgba(0,0,0,0.5), inset 0 0 0 2px #E0A458' },
                    },
                    '&:hover img, &:focus-visible img': { transform: { xs: 'none', md: 'scale(1.04)' } },
                    '&:hover .overlay, &:focus-visible .overlay': { opacity: { xs: 0, md: 1 } },
                    '&:hover .info, &:focus-visible .info': { transform: 'translateY(0)' },
                  }}
                >
                  <ResponsiveImage
                    src={getImageSource(work.coverImage, work.coverImageVariants, 'thumbnail')}
                    fallbackSrc={work.coverImage}
                    srcSet={getImageSrcSet(work.coverImageVariants, 'thumbnail')}
                    alt={work.title}
                    sizes="(min-width: 1200px) calc((min(100vw, 1536px) - 96px) / 4), (min-width: 900px) calc((100vw - 72px) / 3), (min-width: 600px) calc((100vw - 48px) / 2), calc(100vw - 48px)"
                    sx={{
                      opacity: isFetching && !isLoading ? 0.55 : 1,
                      pointerEvents: isFetching && !isLoading ? 'none' : 'auto',
                      width: '100%',
                      height: '100%',
                      objectFit: 'cover',
                      transition: 'transform 0.6s cubic-bezier(0.165, 0.84, 0.44, 1), opacity 0.25s ease',
                    }}
                  />
                  <Box
                    className="overlay"
                    sx={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      width: '100%',
                      height: '100%',
                      bgcolor: 'rgba(0,0,0,0.3)',
                      opacity: 0,
                      transition: 'opacity 0.4s ease',
                    }}
                  />
                  <Box
                    className="info"
                    sx={{
                      position: 'absolute',
                      bottom: 0,
                      left: 0,
                      width: '100%',
                      maxHeight: '52%',
                      overflow: 'hidden',
                      p: { xs: 2, md: 2.5 },
                      background: 'linear-gradient(to top, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.65) 60%, transparent 100%)',
                      transform: { xs: 'translateY(0)', md: 'translateY(100%)' },
                      transition: 'transform 0.4s cubic-bezier(0.165, 0.84, 0.44, 1)',
                    }}
                  >
                    <Stack direction="row" spacing={0.5} sx={{ mb: 0.75, flexWrap: 'nowrap', overflow: 'hidden' }}>
                      <Chip
                        label={work.category?.name || '未分类'}
                        size="small"
                        sx={{ height: 20, bgcolor: 'rgba(224,164,88,0.15)', color: 'primary.main', fontSize: '0.7rem', flexShrink: 0 }}
                      />
                      {work.tags?.slice(0, 2).map((tag) => (
                        <Chip
                          key={tag}
                          label={tag}
                          size="small"
                          sx={{ height: 20, bgcolor: 'rgba(255,255,255,0.12)', color: '#ccc', fontSize: '0.68rem', maxWidth: 96, flexShrink: 1 }}
                        />
                      ))}
                      {work.isFeatured && (
                        <Chip
                          label="精选"
                          size="small"
                          sx={{ height: 20, bgcolor: 'rgba(224,164,88,0.15)', color: 'primary.main', fontSize: '0.7rem', flexShrink: 0 }}
                        />
                      )}
                    </Stack>
                    <Typography
                      variant="h6"
                      sx={{
                        fontSize: '1rem',
                        fontWeight: 600,
                        lineHeight: 1.4,
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                      }}
                    >
                      {work.title}
                    </Typography>
                    {work.summary && (
                      <Typography
                        variant="body2"
                        sx={{
                          color: 'text.secondary',
                          mt: 0.5,
                          fontSize: '0.82rem',
                          lineHeight: 1.5,
                          display: '-webkit-box',
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: 'vertical',
                          overflow: 'hidden',
                        }}
                      >
                        {work.summary}
                      </Typography>
                    )}
                  </Box>
                </Box>
              </Grid>
            ))}
          </Grid>
        )}

        {isError && !isLoading && (
          <Box sx={{ textAlign: 'center', py: 10 }}>
            <Typography variant="h6" sx={{ color: 'text.secondary', mb: 3 }}>
              {getFriendlyErrorMessage(error, '作品加载失败，请稍后重试')}
            </Typography>
            <Button variant="outlined" onClick={() => refetch()}>重新加载</Button>
          </Box>
        )}

        {!isError && !isLoading && works.length === 0 && (
          <Box sx={{ textAlign: 'center', py: 10 }}>
            <PhotoLibraryOutlined sx={{ fontSize: 48, color: 'primary.main', opacity: 0.7, mb: 2 }} />
            {currentCategory ? (
              <>
                <Typography variant="h6" sx={{ color: '#EAEAEA', mb: 1 }}>
                  「{categories.find((cat) => cat.slug === currentCategory)?.name || currentCategory}」分类下暂无作品
                </Typography>
                <Typography variant="body2" sx={{ color: 'text.secondary', mb: 3 }}>
                  可以切换到其他分类或查看全部作品
                </Typography>
                <Button
                  variant="contained"
                  onClick={() => { handleCategoryFilter(''); scrollToListTop(); }}
                  sx={{ bgcolor: 'primary.main', color: '#000', fontWeight: 600, '&:hover': { bgcolor: 'rgba(224,164,88,0.85)' } }}
                >
                  查看全部作品
                </Button>
              </>
            ) : (
              <>
                <Typography variant="h6" sx={{ color: '#EAEAEA', mb: 3 }}>
                  作品整理中，敬请期待
                </Typography>
                <Button
                  variant="contained"
                  onClick={() => navigate('/')}
                  sx={{ bgcolor: 'primary.main', color: '#000', fontWeight: 600, '&:hover': { bgcolor: 'rgba(224,164,88,0.85)' } }}
                >
                  返回首页
                </Button>
              </>
            )}
          </Box>
        )}

        {!isError && totalPages > 1 && (
          <Stack alignItems="center" sx={{ mt: 6 }}>
            <Pagination
              count={totalPages}
              page={currentPage}
              onChange={handlePageChange}
              color="primary"
              size="large"
            />
          </Stack>
        )}
        </Box>
      </Container>
    </Box>
  );
};

export default GalleryListPage;
