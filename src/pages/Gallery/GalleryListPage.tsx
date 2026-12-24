import { useRef } from 'react';
import { useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { Box, Typography, Container, Skeleton, Link, Button, Pagination, LinearProgress } from '@mui/material';
import { useGSAP } from '@gsap/react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { gsap } from '@/utils/gsap';
import apiClient from '@/api/client';
import type { ImageVariants } from '@/types/api';
import { useGalleryCategories } from '@/hooks/useGalleryCategories';
import SEOHead from '@/components/ui/SEOHead';
import ResponsiveImage from '@/components/ui/ResponsiveImage';
import { PhotoLibraryOutlined } from '@mui/icons-material';
import { getImageAspectRatio, getImageSource, getImageSrcSet } from '@/utils/imageVariants';
import { prefersReducedMotion } from '@/utils/motion';
import { getFriendlyErrorMessage } from '@/utils/error';
import { canGoBackInApp, goBackWithFallback } from '@/utils/navigation';

interface GalleryWallItem {
  key: string;
  slug: string;
  title: string;
  category: { name: string; slug: string } | null;
  isFeatured: boolean;
  coverImage: string;
  coverImageVariants: ImageVariants | null;
  imageCount: number;
  position: number;
  shootDate?: string | null;
  publishedAt?: string | null;
}

interface GalleryWallResponse {
  items: GalleryWallItem[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
  totalImages: number;
}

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
  const { data, isLoading, isFetching, isError, error, refetch } = useQuery({
    queryKey: ['gallery-wall-items', { page: currentPage, pageSize: PAGE_SIZE, category: currentCategory }],
    queryFn: () =>
      apiClient.get<GalleryWallResponse>('/gallery/works/wall-items', {
        params: {
          page: currentPage,
          pageSize: PAGE_SIZE,
          ...(currentCategory ? { category: currentCategory } : {}),
        },
      }),
    placeholderData: keepPreviousData,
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
      { y: 24, opacity: 0 },
      {
        y: 0,
        opacity: 1,
        duration: 0.7,
        stagger: 0.06,
        ease: 'power3.out',
        scrollTrigger: {
          trigger: listTopRef.current,
          start: 'top 90%',
        },
      },
    );
  }, { scope: containerRef, dependencies: [categoryKey, works.length] });

  const filterItems = [
    { slug: '', name: '全部' },
    ...categories.map((cat) => ({ slug: cat.slug, name: cat.name })),
  ];

  return (
    <Box ref={containerRef} sx={{ minHeight: '100vh', bgcolor: '#050505', pt: { xs: 13, md: 14 }, pb: { xs: 8, md: 10 } }}>
      <SEOHead title="画廊" description="精选作品集。在这里，光影不再是物理现象，而是叙事的语言。" url="/gallery" />
      <Container maxWidth="xl">
        <Link
            component="button"
            type="button"
            onClick={() => {
              if (canGoBackInApp()) {
                goBackWithFallback(navigate, '/');
              } else {
                navigate('/');
              }
            }}
            sx={{
              display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.8125rem',
              color: '#888', textDecoration: 'none', border: 'none', bgcolor: 'transparent', p: 0, mb: '12px', height: '20px', cursor: 'pointer',
              '&:hover': { color: '#EAEAEA', textDecoration: 'none' },
            }}
          >
            {canGoBackInApp() ? '← 返回上一页' : '← 返回首页'}
          </Link>

        <Box sx={{ mb: 0 }}>
          <Typography
            variant="h1"
            component="h1"
            sx={{
              display: 'flex',
              alignItems: 'baseline',
              gap: '14px',
              fontSize: { xs: '2rem', md: '2.5rem' },
              fontWeight: 600,
              textTransform: 'none',
              letterSpacing: 0,
              lineHeight: 1.15,
              color: '#EAEAEA',
              mb: '6px',
            }}
          >
            <Box component="span">画廊</Box>
            <Box
              component="span"
              sx={{
                fontFamily: "'Space Grotesk', sans-serif",
                fontSize: { xs: '0.95rem', md: '1.125rem' },
                fontWeight: 400,
                letterSpacing: '0.12em',
                color: '#888',
              }}
            >
              GALLERY
            </Box>
          </Typography>
          <Typography
            variant="body1"
            sx={{
              fontSize: { xs: '0.875rem', md: '0.9rem' },
              lineHeight: 1.4,
              color: 'text.secondary',
            }}
          >
            光影与时间的切片
          </Typography>
        </Box>

        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mt: '12px', gap: 2 }}>
          <Box
            role="group"
            aria-label="作品分类筛选"
            sx={{
              display: 'flex',
              flexWrap: 'nowrap',
              gap: { xs: '20px', md: '28px' },
              overflowX: 'auto',
              scrollbarWidth: 'none',
              '&::-webkit-scrollbar': { display: 'none' },
            }}
          >
            {filterItems.map((item) => {
              const active = currentCategory === item.slug;
              return (
                <Box
                  key={item.slug || 'all'}
                  component="button"
                  type="button"
                  aria-pressed={active}
                  onClick={() => handleCategoryFilter(item.slug)}
                  sx={{
                    appearance: 'none',
                    flexShrink: 0,
                    bgcolor: 'transparent',
                    backgroundColor: 'transparent',
                    border: 'none',
                    boxShadow: 'none',
                    outline: 'none',
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                    fontSize: '0.875rem',
                    lineHeight: '20px',
                    py: '7px',
                    px: 0,
                    paddingBottom: '6px',
                    borderBottom: active ? '1px solid #E0A458' : '1px solid transparent',
                    color: active ? '#EAEAEA' : '#8C8C8C',
                    fontWeight: active ? 600 : 400,
                    letterSpacing: '0.03em',
                    transition: 'color 0.25s ease, border-color 0.25s ease',
                    '&:hover': { color: '#EAEAEA', bgcolor: 'transparent' },
                    '&:focus-visible': { color: '#EAEAEA', boxShadow: 'inset 0 -2px 0 #E0A458' },
                  }}
                >
                  {item.name}
                </Box>
              );
            })}
          </Box>
          {!isLoading && !isError && total > 0 && (
            <Typography
              variant="body2"
              sx={{ fontSize: '0.75rem', color: '#777', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', flexShrink: 0 }}
            >
              {total} 件作品
            </Typography>
          )}
        </Box>

        <Box sx={{ position: 'relative', height: 2, mt: '10px', mb: '16px', bgcolor: isFetching && !isLoading ? 'rgba(224,164,88,0.1)' : 'transparent' }}>
          {isFetching && !isLoading && (
            <LinearProgress
              color="primary"
              data-testid="gallery-fetching-progress"
              sx={{ position: 'absolute', inset: 0, height: 2, bgcolor: 'transparent' }}
            />
          )}
        </Box>

        <Box ref={listTopRef} data-testid="gallery-list-content">
        {isLoading ? (
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(3, minmax(0, 1fr))' },
              gap: { xs: '40px', sm: '32px', md: '44px 32px' },
            }}
          >
            {Array.from({ length: 6 }).map((_, i) => (
              <Box key={i}>
                <Skeleton variant="rectangular" sx={{ aspectRatio: i % 3 === 0 ? '16 / 10' : '4 / 5', height: 'auto', bgcolor: '#121212', borderRadius: 0 }} />
                <Skeleton variant="text" width="45%" sx={{ mt: '14px', bgcolor: '#121212' }} />
              </Box>
            ))}
          </Box>
        ) : (
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(3, minmax(0, 1fr))' },
              gap: { xs: '40px', sm: '32px', md: '44px 32px' },
              alignItems: 'start',
              transition: 'opacity 0.25s ease',
              opacity: isFetching && !isLoading ? 0.6 : 1,
            }}
          >
            {works.map((work, index) => {
              const ratio = Math.min(3, Math.max(0.65, getImageAspectRatio(work.coverImageVariants, 4 / 5)));
              const year = (work.shootDate || work.publishedAt || '').slice(0, 4);
              const meta = [
                work.category?.name,
                /^\d{4}$/.test(year) ? year : '',
                work.imageCount > 1 ? `${work.position}/${work.imageCount}` : '',
              ].filter(Boolean).join(' · ');

              return (
                <Box
                  key={work.key}
                  className="gallery-grid-item interactable"
                  data-work-slug={work.slug}
                  data-image-key={work.key}
                  role="link"
                  tabIndex={0}
                  aria-label={`查看作品：${work.title}`}
                  onClick={() => navigate(`/gallery/${work.slug}`, { state: { from: location.pathname + location.search } })}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      navigate(`/gallery/${work.slug}`, { state: { from: location.pathname + location.search } });
                    }
                  }}
                  sx={{
                    position: 'relative',
                    minWidth: 0,
                    bgcolor: 'transparent',
                    borderRadius: 0,
                    border: 'none',
                    boxShadow: 'none',
                    cursor: 'pointer',
                    '&:focus-visible': {
                      outline: '2px solid #E0A458',
                      outlineOffset: '6px',
                    },
                    '&:hover img, &:focus-visible img': { opacity: 0.88 },
                    '&:hover .work-caption-title': { color: '#E0A458' },
                  }}
                >
                  <Box
                    className="work-cover-frame"
                    sx={{
                      position: 'relative',
                      width: '100%',
                      aspectRatio: String(ratio),
                      overflow: 'hidden',
                      bgcolor: '#0A0A0A',
                      borderRadius: 0,
                    }}
                  >
                    <ResponsiveImage
                      src={getImageSource(work.coverImage, work.coverImageVariants, 'thumbnail')}
                      fallbackSrc={work.coverImage}
                      srcSet={getImageSrcSet(work.coverImageVariants, 'thumbnail')}
                      alt={work.title}
                      sizes="(min-width: 1200px) calc((min(100vw, 1536px) - 112px) / 3), (min-width: 600px) calc((100vw - 80px) / 2), calc(100vw - 32px)"
                      lazy={index >= 3}
                      fetchPriority={index < 3 ? 'high' : 'auto'}
                      sx={{
                        display: 'block',
                        width: '100%',
                        height: '100%',
                        objectFit: 'cover',
                        borderRadius: 0,
                        transition: 'opacity 0.4s ease',
                      }}
                    />
                  </Box>

                  <Box sx={{ mt: '14px', display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 1.5 }}>
                    <Box sx={{ display: 'flex', alignItems: 'baseline', gap: '8px', minWidth: 0, overflow: 'hidden' }}>
                      <Typography
                        className="work-caption-title"
                        variant="h6"
                        component="h2"
                        title={work.title}
                        sx={{
                          fontSize: '0.95rem',
                          fontWeight: 500,
                          lineHeight: 1.4,
                          letterSpacing: '0.01em',
                          textTransform: 'none',
                          color: '#EAEAEA',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          transition: 'color 0.3s ease',
                        }}
                      >
                        {work.title}
                      </Typography>
                      {work.isFeatured && (
                        <Typography
                          component="span"
                          sx={{ flexShrink: 0, fontSize: '0.72rem', lineHeight: 1.4, color: '#E0A458', whiteSpace: 'nowrap' }}
                        >
                          精选
                        </Typography>
                      )}
                    </Box>
                    {meta && (
                      <Typography
                        component="span"
                        sx={{ flexShrink: 0, fontSize: '0.78rem', lineHeight: 1.45, color: '#8C8C8C', fontWeight: 400, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}
                      >
                        {meta}
                      </Typography>
                    )}
                  </Box>
                </Box>
              );
            })}
          </Box>
        )}

        {isError && !isLoading && (
          <Box sx={{ textAlign: 'center', py: 10 }}>
            <Typography variant="h6" sx={{ color: 'text.secondary', mb: 3, fontSize: '1rem' }}>
              {getFriendlyErrorMessage(error, '作品加载失败，请稍后重试')}
            </Typography>
            <Button
              variant="contained"
              onClick={() => refetch()}
              sx={{ borderRadius: 0 }}
            >
              重新加载
            </Button>
          </Box>
        )}

        {!isError && !isLoading && works.length === 0 && (
          <Box sx={{ textAlign: 'center', py: 10 }}>
            <PhotoLibraryOutlined sx={{ fontSize: 48, color: 'primary.main', opacity: 0.7, mb: 2 }} />
            {currentCategory ? (
              <>
                <Typography variant="h6" sx={{ color: '#EAEAEA', mb: 1, fontSize: '1rem', textTransform: 'none' }}>
                  「{categories.find((cat) => cat.slug === currentCategory)?.name || currentCategory}」分类下暂无作品
                </Typography>
                <Typography variant="body2" sx={{ color: 'text.secondary', mb: 3 }}>
                  可以切换到其他分类或查看全部作品
                </Typography>
                <Button
                  variant="contained"
                  onClick={() => { handleCategoryFilter(''); scrollToListTop(); }}
                  sx={{ borderRadius: 0 }}
                >
                  查看全部作品
                </Button>
              </>
            ) : (
              <>
                <Typography variant="h6" sx={{ color: '#EAEAEA', mb: 3, fontSize: '1rem' }}>
                  作品整理中，敬请期待
                </Typography>
                <Button
                  variant="contained"
                  onClick={() => navigate('/')}
                  sx={{ borderRadius: 0 }}
                >
                  返回首页
                </Button>
              </>
            )}
          </Box>
        )}

        {!isError && totalPages > 1 && (
          <Box sx={{ display: 'flex', justifyContent: 'center', mt: 8 }}>
            <Pagination
              count={totalPages}
              page={currentPage}
              onChange={handlePageChange}
              color="primary"
              shape="rounded"
              size="medium"
              sx={{
                '& .MuiPagination-ul': { gap: '6px', flexWrap: 'wrap', justifyContent: 'center' },
                '& .MuiPaginationItem-root': {
                  borderRadius: 0,
                  bgcolor: 'transparent',
                  backgroundColor: 'transparent',
                  color: '#888',
                  minWidth: '36px',
                  width: '36px',
                  height: '36px',
                  fontSize: '0.85rem',
                  border: 'none',
                  margin: 0,
                  boxShadow: 'none',
                  '&:hover': { bgcolor: 'transparent', color: '#EAEAEA' },
                  '&.Mui-disabled': { color: 'rgba(255,255,255,0.22)' },
                },
                '& .MuiPaginationItem-root.Mui-selected': {
                  color: '#EAEAEA',
                  bgcolor: 'transparent',
                  backgroundColor: 'transparent',
                  borderBottom: '1px solid #E0A458',
                  borderRadius: 0,
                  fontWeight: 500,
                  '&:hover': { bgcolor: 'transparent', color: '#EAEAEA' },
                },
              }}
            />
          </Box>
        )}
        </Box>
      </Container>
    </Box>
  );
};

export default GalleryListPage;
