import { useParams, useNavigate } from 'react-router-dom';
import { Box, Typography, Container, Grid, Button, Skeleton, Alert, Stack, Link, IconButton, Snackbar, Collapse } from '@mui/material';
import { ArrowBack, ExpandMore, ContentCopy, Check } from '@mui/icons-material';
import { useRef, useState, useCallback, useEffect, useMemo, type ReactNode } from 'react';
import { useGSAP } from '@gsap/react';
import { gsap } from '@/utils/gsap';
import { useWorkshop } from '@/hooks/useWorkshop';
import SEOHead from '@/components/ui/SEOHead';
import ShareButton from '@/components/ui/ShareButton';
import EnrollmentDialog from '@/components/ui/EnrollmentDialog';
import { getImageSource, getImageSrcSet, getImageAspectRatio, isPlaceholderImage } from '@/utils/imageVariants';
import { prefersReducedMotion } from '@/utils/motion';
import { getFriendlyErrorMessage } from '@/utils/error';

const formatCompactDate = (dateStr?: string | null) => {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return '';
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}.${mm}.${dd}`;
};

const formatDateRange = (startDate?: string | null, endDate?: string | null) => {
  const start = formatCompactDate(startDate);
  const end = formatCompactDate(endDate);
  if (start && end) {
    if (start.slice(0, 4) === end.slice(0, 4)) return `${start} – ${end.slice(5)}`;
    return `${start} – ${end}`;
  }
  if (start) return `${start} 起`;
  if (end) return `截至 ${end}`;
  return '日期待定';
};

const renderProtectedTitle = (title: string): ReactNode[] => {
  const parts = title.split(/("[^"]+"|“[^”]+”)/g);
  return parts.filter(Boolean).map((part, idx) => {
    const isQuoted = /^["“][\s\S]+["”]$/.test(part);
    if (!isQuoted) return part;
    const inner = part.replace(/^["“]|["”]$/g, '');
    return (
      <Box component="span" key={idx} sx={{ whiteSpace: 'nowrap' }}>
        {`“${inner}”`}
      </Box>
    );
  });
};

const parsePriceText = (priceText?: string | null) => {
  if (!priceText) return null;
  const match = priceText.match(/^\s*([¥￥]?\s*[\d,]+(?:\.\d+)?)\s*(.*)$/);
  if (!match) return null;
  const unit = match[2].replace(/^\s*\/\s*/, '').trim();
  return { amount: match[1].replace(/\s+/g, ''), unit };
};

const PriceDisplay = ({ priceText, compact = false }: { priceText?: string | null; compact?: boolean }) => {
  const parsed = parsePriceText(priceText);
  const amountFontSize = compact ? { xs: '1.25rem', md: '1.4rem' } : { xs: '1.75rem', md: '2rem' };
  const unitFontSize = compact ? '0.75rem' : { xs: '0.8rem', md: '0.85rem' };
  if (!parsed) {
    return (
      <Typography
        component="span"
        sx={{
          fontFamily: "'Space Grotesk', sans-serif",
          fontSize: amountFontSize,
          fontWeight: 700,
          letterSpacing: '-0.01em',
          color: '#E0A458',
          lineHeight: 1.2,
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        {priceText}
      </Typography>
    );
  }
  return (
    <Box sx={{ display: 'inline-flex', alignItems: 'baseline', flexWrap: 'nowrap', whiteSpace: 'nowrap' }}>
      <Box
        component="span"
        data-price-amount
        sx={{
          fontFamily: "'Space Grotesk', sans-serif",
          fontSize: amountFontSize,
          fontWeight: 700,
          letterSpacing: '-0.01em',
          color: '#E0A458',
          lineHeight: 1.2,
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        {parsed.amount}
      </Box>
      <Box
        component="span"
        data-price-unit
        sx={{
          fontSize: unitFontSize,
          fontWeight: 400,
          letterSpacing: 0,
          color: '#B8B8B8',
          ml: '0.4rem',
          lineHeight: 1.2,
        }}
      >
        {parsed.unit ? `/ ${parsed.unit}` : ''}
      </Box>
    </Box>
  );
};

const SectionHeading = ({ children, action }: { children: ReactNode; action?: ReactNode }) => (
  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2, mb: { xs: 3.5, md: 4 } }}>
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
      <Box aria-hidden sx={{ width: 20, height: 2, bgcolor: '#E0A458', flexShrink: 0 }} />
      <Typography
        component="h2"
        sx={{
          fontSize: '1.125rem',
          fontWeight: 500,
          color: '#EAEAEA',
          letterSpacing: '0.06em',
          lineHeight: 1.4,
          textTransform: 'none',
          m: 0,
        }}
      >
        {children}
      </Typography>
    </Box>
    {action}
  </Box>
);

const plainTextButtonSx = {
  border: 'none',
  boxShadow: 'none',
  bgcolor: 'transparent',
  backgroundImage: 'none',
  textTransform: 'none',
  '&:hover': { border: 'none', bgcolor: 'transparent', backgroundImage: 'none', boxShadow: 'none' },
};

const workshopStatusText: Record<string, string> = {
  registration_open: '报名中',
  full: '已满员',
  closed: '已截止',
  draft: '未开放',
  published: '即将开放',
};

const WorkshopDetailPage = () => {
  const { slug } = useParams<{ slug: string }>();
  const containerRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const { data: workshop, isLoading, isError, error, refetch } = useWorkshop(slug || '');
  const [enrollOpen, setEnrollOpen] = useState(false);
  const [wechatCopied, setWechatCopied] = useState(false);
  const [snackbarMsg, setSnackbarMsg] = useState('');
  const wechatTimerRef = useRef<ReturnType<typeof setTimeout>>(null);
  const [expandedDays, setExpandedDays] = useState<Set<number>>(() => new Set([0]));

  useEffect(() => () => {
    if (wechatTimerRef.current) clearTimeout(wechatTimerRef.current);
  }, []);

  const handleCopyWechat = async () => {
    const wechat = workshop?.contact?.wechat;
    if (!wechat) return;
    let ok = false;
    try {
      await navigator.clipboard.writeText(wechat);
      ok = true;
    } catch {
      const input = document.createElement('input');
      input.value = wechat;
      document.body.appendChild(input);
      input.select();
      ok = document.execCommand('copy');
      document.body.removeChild(input);
    }
    if (ok) {
      setWechatCopied(true);
      setSnackbarMsg('已复制微信号');
      if (wechatTimerRef.current) clearTimeout(wechatTimerRef.current);
      wechatTimerRef.current = setTimeout(() => setWechatCopied(false), 2000);
    } else {
      setSnackbarMsg('复制失败，请手动复制微信号');
    }
  };

  const itinerary = useMemo(
    () => [...(workshop?.itinerary ?? [])].sort((a, b) => a.dayIndex - b.dayIndex),
    [workshop?.itinerary],
  );
  const initializedItineraryRef = useRef<string | null>(null);

  useEffect(() => {
    if (itinerary.length > 0 && initializedItineraryRef.current !== slug) {
      initializedItineraryRef.current = slug || '';
      // eslint-disable-next-line react-hooks/set-state-in-effect -- 数据首次到达时默认全部展开，用户手动操作后不覆盖
      setExpandedDays(new Set(itinerary.map((_, idx) => idx)));
    }
  }, [slug, itinerary]);

  const toggleDay = useCallback((index: number) => {
    setExpandedDays((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  }, []);

  useGSAP(() => {
    if (prefersReducedMotion()) return;
    if (!workshop) return;
    gsap.fromTo('.expedition-header',
      { y: 24, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.9, ease: 'power3.out' },
    );
    gsap.fromTo('.expedition-section',
      { y: 32, opacity: 0 },
      {
        y: 0,
        opacity: 1,
        duration: 0.8,
        stagger: 0.12,
        ease: 'power3.out',
        scrollTrigger: {
          trigger: containerRef.current,
          start: 'top 80%',
        },
      },
    );
  }, { scope: containerRef, dependencies: [workshop] });

  if (isLoading) {
    return (
      <Box sx={{ bgcolor: '#050505', minHeight: '100vh', pt: { xs: 10, md: 12 }, pb: { xs: 8, md: 10 } }}>
        <Container maxWidth="lg">
          <Skeleton variant="text" width={120} height={24} sx={{ mb: 4, bgcolor: '#1a1a1a' }} />
          <Skeleton variant="text" width="70%" height={64} sx={{ mb: 2, bgcolor: '#1a1a1a' }} />
          <Skeleton variant="text" width="40%" height={28} sx={{ mb: 4, bgcolor: '#1a1a1a' }} />
          <Skeleton variant="rectangular" height={420} sx={{ bgcolor: '#111' }} />
        </Container>
      </Box>
    );
  }

  if (isError || error || !workshop) {
    const status = (error as { status?: number; response?: { status?: number } } | null)?.status
      ?? (error as { response?: { status?: number } } | null)?.response?.status;
    const isNotFound = status === 404;
    return (
      <Box sx={{ bgcolor: '#050505', minHeight: '100vh', pt: { xs: 10, md: 15 }, pb: { xs: 8, md: 10 } }}>
        <Container maxWidth="lg">
          <Stack direction="row" spacing={3} sx={{ mb: 5 }}>
            <Button
              variant="text"
              onClick={() => navigate('/workshops')}
              startIcon={<ArrowBack sx={{ fontSize: 16 }} />}
              sx={{ ...plainTextButtonSx, color: '#9E9E9E', fontSize: '0.85rem', p: 0, minWidth: 0, '&:hover': { ...plainTextButtonSx['&:hover'], color: '#EAEAEA' } }}
            >
              返回研学列表
            </Button>
            <Button
              variant="text"
              onClick={() => navigate('/')}
              sx={{ ...plainTextButtonSx, color: '#9E9E9E', fontSize: '0.85rem', p: 0, minWidth: 0, '&:hover': { ...plainTextButtonSx['&:hover'], color: '#EAEAEA' } }}
            >
              返回首页
            </Button>
          </Stack>
          {isNotFound ? (
            <Box sx={{ py: { xs: 8, md: 12 }, textAlign: 'center', borderTop: '1px solid rgba(255,255,255,0.08)', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
              <Typography variant="h4" sx={{ color: '#EAEAEA', mb: 2, fontWeight: 500, fontSize: { xs: '1.5rem', md: '1.85rem' }, textTransform: 'none' }}>
                该活动不存在或已下架
              </Typography>
              <Typography variant="body1" sx={{ color: 'text.secondary', mb: 5, fontSize: '0.95rem' }}>
                您可以查看其他正在开放的摄影研学活动
              </Typography>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} justifyContent="center" alignItems="center">
                <Button
                  variant="contained"
                  onClick={() => navigate('/workshops')}
                  sx={{ bgcolor: '#E0A458', color: '#050505', fontWeight: 600, height: 46, px: 4, borderRadius: '2px', border: 'none', '&:hover': { bgcolor: '#E0A458', filter: 'brightness(1.06)', boxShadow: 'none' } }}
                >
                  查看全部研学
                </Button>
                <Button
                  variant="text"
                  onClick={() => navigate('/')}
                  sx={{ ...plainTextButtonSx, color: '#B8B8B8', height: 44, '&:hover': { ...plainTextButtonSx['&:hover'], color: '#E0A458' } }}
                >
                  返回首页
                </Button>
              </Stack>
            </Box>
          ) : (
            <Box>
              <Alert severity="error" sx={{ bgcolor: '#141414', color: '#EAEAEA', mb: 3, border: '1px solid rgba(255,255,255,0.08)' }}>
                {getFriendlyErrorMessage(error, '活动加载失败，请稍后重试')}
              </Alert>
              <Button
                variant="outlined"
                onClick={() => refetch()}
                sx={{ color: '#E0A458', borderColor: 'rgba(224,164,88,0.4)', borderRadius: '2px', height: 44, '&:hover': { borderColor: '#E0A458', bgcolor: 'transparent' } }}
              >
                重新加载
              </Button>
            </Box>
          )}
        </Container>
      </Box>
    );
  }

  const hasCover = Boolean(workshop.coverImage) && !isPlaceholderImage(workshop.coverImage);
  const coverRatio = getImageAspectRatio(workshop.coverImageVariants, 16 / 9);
  const isPortraitCover = coverRatio < 1.2;
  const coverSrcSet = getImageSrcSet(workshop.coverImageVariants, 'medium')
    ?.map((item) => `${item.url} ${item.width}w`)
    .join(', ');
  const allDaysExpanded = itinerary.length > 0 && itinerary.every((_, idx) => expandedDays.has(idx));
  const statusText = workshopStatusText[workshop.status] || '即将开放';
  const isRegistrationOpen = workshop.status === 'registration_open';
  const remainingSeats = workshop.capacity ? Math.max(workshop.capacity - workshop.enrolledCount, 0) : null;
  const quotaText = workshop.status === 'full'
    ? '名额已满'
    : workshop.capacity
      ? (remainingSeats === 0 ? '名额已满' : `余 ${remainingSeats} / ${workshop.capacity} 人`)
      : `已报 ${workshop.enrolledCount} 人`;

  const metaItems = [
    { label: '出行时间', value: formatDateRange(workshop.startDate, workshop.endDate), nowrap: true },
    { label: '拍摄地点', value: workshop.location || '待定', nowrap: false },
    { label: '行程天数', value: workshop.durationText || (itinerary.length ? `${itinerary.length} 天` : '待定'), nowrap: true },
    { label: '剩余名额', value: quotaText, nowrap: true },
  ];

  return (
    <Box ref={containerRef} sx={{ bgcolor: '#050505', minHeight: '100vh', pt: { xs: 9.5, md: 10.5 }, pb: { xs: 8, md: 10 } }}>
      <SEOHead
        title={workshop.title}
        description={workshop.summary}
        image={getImageSource(workshop.coverImage, workshop.coverImageVariants, 'detail')}
        url={`/workshops/${workshop.slug}`}
        type="article"
      />
      <Container maxWidth="lg">
        <Button
          variant="text"
          onClick={() => navigate('/workshops')}
          startIcon={<ArrowBack sx={{ fontSize: 16 }} />}
          sx={{
            ...plainTextButtonSx,
            mb: { xs: 3, md: 3.5 },
            p: 0,
            minWidth: 0,
            minHeight: 24,
            color: '#9E9E9E',
            fontSize: '13.6px',
            lineHeight: 1.4,
            '& .MuiButton-startIcon': { mr: 0.75 },
            '&:hover': { ...plainTextButtonSx['&:hover'], color: '#FFFFFF' },
          }}
        >
          返回研学
        </Button>

        <Box className="expedition-header">
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2, mb: 2 }}>
            <Box sx={{ minHeight: 24 }}>
              {workshop.isFeatured ? (
                <Typography sx={{ fontSize: '12px', letterSpacing: '0.16em', color: '#E0A458', fontWeight: 500, textTransform: 'none', lineHeight: '24px' }}>
                  精选远征
                </Typography>
              ) : null}
            </Box>
            <Box
              sx={{
                display: 'inline-flex',
                alignItems: 'center',
                height: 26,
                px: '10px',
                borderRadius: '2px',
                border: isRegistrationOpen ? '1px solid rgba(224,164,88,0.3)' : '1px solid rgba(255,255,255,0.14)',
                color: isRegistrationOpen ? '#E0A458' : '#B8B8B8',
                fontSize: '0.75rem',
                lineHeight: 1,
                letterSpacing: '0.06em',
              }}
            >
              {statusText}
            </Box>
          </Box>

          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: { xs: 'flex-start', sm: 'center' }, gap: { xs: 1.5, sm: 3 } }}>
            <Typography
              component="h1"
              variant="h1"
              sx={{
                fontSize: { xs: '1.75rem', md: '3rem' },
                fontWeight: 500,
                color: '#EAEAEA',
                lineHeight: 1.35,
                letterSpacing: '0.01em',
                textTransform: 'none',
                overflowWrap: 'break-word',
                wordBreak: 'normal',
                textWrap: 'balance',
                m: 0,
                minWidth: 0,
              }}
            >
              {renderProtectedTitle(workshop.title)}
            </Typography>
            <Box sx={{ flexShrink: 0, mt: { xs: 0.5, sm: 0 } }}><ShareButton title={workshop.title} url={`/workshops/${workshop.slug}`} /></Box>
          </Box>

          {workshop.subtitle && (
            <Typography
              variant="h2"
              component="p"
              sx={{
                fontSize: { xs: '0.8rem', md: '0.95rem' },
                fontWeight: 400,
                letterSpacing: '0.14em',
                color: '#9E9E9E',
                textTransform: 'uppercase',
                lineHeight: 1.5,
                mt: 1.75,
                mb: 0,
              }}
            >
              {workshop.subtitle}
            </Typography>
          )}

          {hasCover && (
            <Box component="figure" sx={{ m: 0, mt: { xs: 3, md: 3.5 } }}>
              <Box
                sx={{
                  display: 'flex',
                  justifyContent: 'center',
                  alignItems: 'center',
                  bgcolor: '#080808',
                  width: '100%',
                  ...(isPortraitCover ? {} : { aspectRatio: `${Math.min(Math.max(coverRatio, 1.4), 2.4)}` }),
                  maxHeight: isPortraitCover ? 'none' : { xs: '52svh', md: '62vh' },
                  overflow: 'hidden',
                }}
              >
                <Box
                  component="img"
                  src={getImageSource(workshop.coverImage, workshop.coverImageVariants, 'medium')}
                  srcSet={coverSrcSet}
                  sizes={isPortraitCover ? '(min-width: 900px) 520px, 90vw' : '(min-width: 1200px) 1200px, 100vw'}
                  alt={workshop.title}
                  fetchPriority="high"
                  sx={isPortraitCover
                    ? {
                        display: 'block',
                        width: 'auto',
                        maxWidth: '100%',
                        height: { xs: '50svh', md: '56vh' },
                        objectFit: 'contain',
                        objectPosition: 'center 25%',
                        borderRadius: 0,
                      }
                    : {
                        display: 'block',
                        width: '100%',
                        height: '100%',
                        maxHeight: { xs: '52svh', md: '62vh' },
                        objectFit: 'cover',
                        objectPosition: 'center 25%',
                        borderRadius: 0,
                      }}
                />
              </Box>
              {workshop.location && (
                <Box component="figcaption" sx={{ fontSize: '0.78rem', color: '#888', mt: 1.5, letterSpacing: '0.04em' }}>
                  {workshop.location}{workshop.subtitle ? ` · ${workshop.subtitle}` : ''}
                </Box>
              )}
            </Box>
          )}

          <Box
            sx={{
              mt: { xs: 3.5, md: 4.5 },
              py: { xs: 2.25, md: 2.75 },
              borderTop: '1px solid rgba(255,255,255,0.08)',
              borderBottom: '1px solid rgba(255,255,255,0.08)',
              display: 'grid',
              gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, minmax(0, 1fr))' },
              rowGap: 2.5,
              columnGap: 2,
            }}
          >
            {metaItems.map((item) => (
              <Box key={item.label} sx={{ minWidth: 0 }}>
                <Typography sx={{ fontSize: '0.75rem', fontWeight: 400, color: '#8C8C8C', letterSpacing: '0.05em', mb: 0.6, lineHeight: 1.3 }}>
                  {item.label}
                </Typography>
                <Typography
                  sx={{
                    fontFamily: "'Space Grotesk', 'Noto Sans SC', sans-serif",
                    fontSize: { xs: '0.9rem', md: '0.95rem' },
                    color: '#EAEAEA',
                    fontWeight: 500,
                    lineHeight: 1.5,
                    fontVariantNumeric: 'tabular-nums',
                    textAutospace: 'normal',
                    whiteSpace: item.nowrap ? 'nowrap' : 'normal',
                  }}
                >
                  {item.value}
                </Typography>
              </Box>
            ))}
          </Box>

          {workshop.tags.length > 0 && (
            <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', gap: 1, mt: 2.5 }}>
              {workshop.tags.map((tag) => (
                <Box
                  key={tag}
                  sx={{
                    px: 1.25,
                    height: 24,
                    display: 'inline-flex',
                    alignItems: 'center',
                    fontSize: '0.75rem',
                    color: '#A8A8A8',
                    border: '1px solid rgba(255,255,255,0.1)',
                    borderRadius: '2px',
                  }}
                >
                  {tag}
                </Box>
              ))}
            </Stack>
          )}
        </Box>

        {workshop.content && (
          <Box className="expedition-section" sx={{ mt: { xs: 8, md: 10 } }}>
            <SectionHeading>活动介绍</SectionHeading>
            <Typography variant="body1" sx={{ color: '#B8B8B8', fontSize: '0.95rem', lineHeight: 1.9, textAutospace: 'normal', whiteSpace: 'pre-line', maxWidth: '860px' }}>
              {workshop.content}
            </Typography>
          </Box>
        )}

        {workshop.highlights && workshop.highlights.length > 0 && (
          <Box className="expedition-section" sx={{ mt: { xs: 8, md: 10 } }}>
            <SectionHeading>活动亮点</SectionHeading>
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', md: 'repeat(3, minmax(0, 1fr))' },
                gap: { xs: 4, md: 4.5 },
              }}
            >
              {workshop.highlights.map((h, idx) => (
                <Box key={idx} sx={{ borderTop: '1px solid rgba(255,255,255,0.08)', pt: 2.5 }}>
                  <Typography sx={{ fontFamily: "'Space Grotesk', sans-serif", color: '#8C8C8C', fontSize: '0.78rem', letterSpacing: '0.1em', mb: 1.5 }}>
                    {String(idx + 1).padStart(2, '0')}
                  </Typography>
                  <Typography sx={{ fontSize: '1.05rem', fontWeight: 500, color: '#EAEAEA', mb: 1, lineHeight: 1.45 }}>
                    {h.title}
                  </Typography>
                  <Typography sx={{ fontSize: '0.875rem', fontWeight: 400, color: '#B0B0B0', lineHeight: 1.75, textAutospace: 'normal' }}>
                    {h.content}
                  </Typography>
                </Box>
              ))}
            </Box>
          </Box>
        )}

        {itinerary.length > 0 && (
          <Box className="expedition-section" sx={{ mt: { xs: 8, md: 10 } }}>
            <SectionHeading
              action={
                <Stack direction="row" spacing={1}>
                  <Button
                    variant="text"
                    size="small"
                    onClick={() => setExpandedDays(new Set(itinerary.map((_, idx) => idx)))}
                    disabled={allDaysExpanded}
                    sx={{
                      ...plainTextButtonSx,
                      height: 32,
                      minHeight: 32,
                      px: 1,
                      fontSize: '13px',
                      color: '#9E9E9E',
                      '&:hover': { ...plainTextButtonSx['&:hover'], color: '#E0A458' },
                      '&.Mui-disabled': { color: '#555', bgcolor: 'transparent' },
                    }}
                  >
                    全部展开
                  </Button>
                  <Button
                    variant="text"
                    size="small"
                    onClick={() => setExpandedDays(new Set())}
                    disabled={expandedDays.size === 0}
                    sx={{
                      ...plainTextButtonSx,
                      height: 32,
                      minHeight: 32,
                      px: 1,
                      fontSize: '13px',
                      color: '#9E9E9E',
                      '&:hover': { ...plainTextButtonSx['&:hover'], color: '#E0A458' },
                      '&.Mui-disabled': { color: '#555', bgcolor: 'transparent' },
                    }}
                  >
                    全部收起
                  </Button>
                </Stack>
              }
            >
              行程安排
            </SectionHeading>
            <Box sx={{ borderBottom: '1px solid rgba(255,255,255,0.07)' }}>
              {itinerary.map((day, idx) => {
                const isExpanded = expandedDays.has(idx);
                return (
                  <Box key={day.dayIndex || idx} sx={{ borderTop: '1px solid rgba(255,255,255,0.07)' }}>
                    <Box
                      role="button"
                      tabIndex={0}
                      aria-expanded={isExpanded}
                      onClick={() => toggleDay(idx)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault();
                          toggleDay(idx);
                        }
                      }}
                      sx={{
                        display: 'grid',
                        gridTemplateColumns: { xs: '64px minmax(0, 1fr)', sm: '88px minmax(0, 1fr)' },
                        alignItems: 'center',
                        columnGap: 2,
                        py: 2.25,
                        cursor: 'pointer',
                        '&:hover .itinerary-day-title': { color: '#E0A458' },
                        '&:focus-visible': { outline: '1px solid rgba(224,164,88,0.6)', outlineOffset: '-1px' },
                      }}
                    >
                      <Typography
                        sx={{
                          fontFamily: "'Space Grotesk', sans-serif",
                          fontSize: '0.8rem',
                          fontWeight: 500,
                          letterSpacing: '0.1em',
                          color: '#E0A458',
                          bgcolor: 'transparent',
                          lineHeight: 1.4,
                          whiteSpace: 'nowrap',
                        }}
                      >
                        DAY {String(idx + 1).padStart(2, '0')}
                      </Typography>
                      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, minWidth: 0 }}>
                        <Typography
                          className="itinerary-day-title"
                          sx={{
                            fontSize: { xs: '0.95rem', md: '1rem' },
                            fontWeight: 500,
                            color: '#EAEAEA',
                            lineHeight: 1.5,
                            textTransform: 'none',
                            textAutospace: 'normal',
                            transition: 'color 0.2s',
                          }}
                        >
                          {day.title}
                        </Typography>
                        <ExpandMore
                          sx={{
                            color: '#777',
                            fontSize: 20,
                            flexShrink: 0,
                            transform: isExpanded ? 'rotate(180deg)' : 'rotate(0deg)',
                            transition: 'transform 0.25s ease',
                          }}
                        />
                      </Box>
                    </Box>
                    <Collapse in={isExpanded}>
                      <Typography
                        sx={{
                          pl: { xs: '80px', sm: '104px' },
                          pr: 4,
                          pb: 2.75,
                          color: '#B0B0B0',
                          fontSize: '0.9rem',
                          fontWeight: 400,
                          lineHeight: 1.8,
                          textAutospace: 'normal',
                        }}
                      >
                        {day.content}
                      </Typography>
                    </Collapse>
                  </Box>
                );
              })}
            </Box>
          </Box>
        )}

        {(workshop.feeIncludes?.length > 0 || workshop.feeExcludes?.length > 0) && (
          <Box className="expedition-section" sx={{ mt: { xs: 8, md: 10 } }}>
            <SectionHeading>费用说明</SectionHeading>
            <Grid container spacing={{ xs: 4, md: 6 }}>
              {workshop.feeIncludes?.length > 0 && (
                <Grid size={{ xs: 12, md: 6 }}>
                  <Typography sx={{ fontSize: '0.8rem', color: '#888', letterSpacing: '0.1em', mb: 2 }}>费用包含</Typography>
                  <Stack spacing={1.25}>
                    {workshop.feeIncludes.map((item, idx) => (
                      <Box key={idx} sx={{ display: 'flex', gap: 1.25, fontSize: '0.9rem', fontWeight: 400, color: '#B8B8B8', lineHeight: 1.85, textAutospace: 'normal' }}>
                        <Box component="span" sx={{ color: '#666', flexShrink: 0 }}>-</Box>
                        <Box component="span">{item}</Box>
                      </Box>
                    ))}
                  </Stack>
                </Grid>
              )}
              {workshop.feeExcludes?.length > 0 && (
                <Grid size={{ xs: 12, md: 6 }}>
                  <Typography sx={{ fontSize: '0.8rem', color: '#888', letterSpacing: '0.1em', mb: 2 }}>费用不含</Typography>
                  <Stack spacing={1.25}>
                    {workshop.feeExcludes.map((item, idx) => (
                      <Box key={idx} sx={{ display: 'flex', gap: 1.25, fontSize: '0.9rem', fontWeight: 400, color: '#B8B8B8', lineHeight: 1.85, textAutospace: 'normal' }}>
                        <Box component="span" sx={{ color: '#666', flexShrink: 0 }}>-</Box>
                        <Box component="span">{item}</Box>
                      </Box>
                    ))}
                  </Stack>
                </Grid>
              )}
            </Grid>
          </Box>
        )}

        <Box
          className="expedition-section"
          sx={{
            mt: { xs: 8, md: 10 },
            py: { xs: 3.5, md: 4 },
            borderTop: '1px solid rgba(255,255,255,0.12)',
            borderBottom: '1px solid rgba(255,255,255,0.12)',
          }}
        >
          <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" alignItems={{ xs: 'flex-start', md: 'center' }} spacing={3}>
            <Box>
              <Typography sx={{ fontSize: '0.78rem', color: '#888', letterSpacing: '0.08em', mb: 1 }}>研学费用</Typography>
              <PriceDisplay priceText={workshop.priceText} />
              <Typography sx={{ fontSize: '0.8rem', color: '#888', mt: 1.25 }}>
                {[workshop.level, workshop.durationText].filter(Boolean).join(' · ')}{workshop.level || workshop.durationText ? ' · ' : ''}{statusText}
              </Typography>
            </Box>
            <Stack spacing={1.25} alignItems={{ xs: 'flex-start', md: 'flex-end' }}>
              <Button
                variant="contained"
                disabled={!isRegistrationOpen}
                onClick={() => setEnrollOpen(true)}
                sx={{
                  bgcolor: '#E0A458',
                  color: '#050505',
                  border: 'none',
                  borderRadius: '2px',
                  height: 48,
                  minWidth: 160,
                  px: 4,
                  fontSize: '0.95rem',
                  fontWeight: 600,
                  textTransform: 'none',
                  letterSpacing: '0.04em',
                  boxShadow: 'none',
                  '&:hover': { bgcolor: '#E0A458', filter: 'brightness(1.06)', boxShadow: 'none' },
                  '&.Mui-disabled': { bgcolor: 'rgba(255,255,255,0.08)', color: '#777' },
                }}
              >
                {isRegistrationOpen ? '立即报名' : '暂不可报名'}
              </Button>
              <Typography sx={{ fontSize: '0.78rem', color: '#777' }}>
                {isRegistrationOpen ? '提交意向后，领队将与您确认行程细节' : '当前场次已满员或截止，可联系咨询其他团期'}
              </Typography>
            </Stack>
          </Stack>
        </Box>

        {workshop.contact && (
          <Box className="expedition-section" sx={{ mt: { xs: 8, md: 10 }, mb: 2 }}>
            <SectionHeading>联系方式</SectionHeading>
            <Stack spacing={0.5} sx={{ maxWidth: 560 }}>
              {workshop.contact.phone && (
                <Box sx={{ display: 'flex', alignItems: 'center', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                  <Typography sx={{ width: 56, fontSize: '0.8rem', color: '#888', flexShrink: 0 }}>电话</Typography>
                  <Link
                    href={`tel:${workshop.contact.phone}`}
                    underline="none"
                    sx={{ color: '#EAEAEA', fontSize: '0.9rem', fontWeight: 400, fontVariantNumeric: 'tabular-nums', display: 'inline-block', py: 1.5, '&:hover': { color: '#E0A458' } }}
                  >
                    {workshop.contact.phone}
                  </Link>
                </Box>
              )}
              {workshop.contact.email && (
                <Box sx={{ display: 'flex', alignItems: 'center', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                  <Typography sx={{ width: 56, fontSize: '0.8rem', color: '#888', flexShrink: 0 }}>邮箱</Typography>
                  <Link
                    href={`mailto:${workshop.contact.email}`}
                    underline="none"
                    sx={{ color: '#EAEAEA', fontSize: '0.9rem', fontWeight: 400, display: 'inline-block', py: 1.5, wordBreak: 'break-all', '&:hover': { color: '#E0A458' } }}
                  >
                    {workshop.contact.email}
                  </Link>
                </Box>
              )}
              {workshop.contact.wechat && (
                <Box sx={{ display: 'flex', alignItems: 'center' }}>
                  <Typography sx={{ width: 56, fontSize: '0.8rem', color: '#888', flexShrink: 0 }}>微信</Typography>
                  <Typography sx={{ color: '#EAEAEA', fontSize: '0.9rem', fontWeight: 400 }}>{workshop.contact.wechat}</Typography>
                  <IconButton
                    size="small"
                    onClick={handleCopyWechat}
                    aria-label="复制微信号"
                    sx={{
                      ml: 1,
                      width: 36,
                      height: 36,
                      border: 'none',
                      bgcolor: 'transparent',
                      color: wechatCopied ? '#E0A458' : '#9E9E9E',
                      '&:hover': { bgcolor: 'rgba(255,255,255,0.05)', color: '#E0A458' },
                    }}
                  >
                    {wechatCopied ? <Check fontSize="small" /> : <ContentCopy sx={{ fontSize: 16 }} />}
                  </IconButton>
                  <Box component="span" aria-live="polite" sx={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>
                    {wechatCopied ? '已复制微信号' : ''}
                  </Box>
                </Box>
              )}
            </Stack>
          </Box>
        )}
      </Container>

      {isRegistrationOpen && (
        <Box
          data-testid="mobile-enroll-bar"
          sx={{
            display: { xs: 'flex', md: 'none' },
            position: 'fixed',
            bottom: 0,
            left: 0,
            right: 0,
            zIndex: 1100,
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 2,
            px: 2,
            pt: 1.5,
            pb: 'calc(12px + env(safe-area-inset-bottom))',
            bgcolor: 'rgba(6,6,6,0.94)',
            backdropFilter: 'blur(8px)',
            borderTop: '1px solid rgba(255,255,255,0.1)',
          }}
        >
          <Box sx={{ minWidth: 0 }}>
            <PriceDisplay priceText={workshop.priceText} compact />
          </Box>
          <Button
            variant="contained"
            onClick={() => setEnrollOpen(true)}
            sx={{
              bgcolor: '#E0A458',
              color: '#050505',
              fontWeight: 600,
              border: 'none',
              borderRadius: '2px',
              px: 3.5,
              height: 48,
              minHeight: 44,
              fontSize: '0.9rem',
              textTransform: 'none',
              flexShrink: 0,
              boxShadow: 'none',
              '&:hover': { bgcolor: '#E0A458', filter: 'brightness(1.06)', boxShadow: 'none' },
            }}
          >
            立即报名
          </Button>
        </Box>
      )}

      <Box aria-hidden data-testid="mobile-bar-spacer" sx={{ display: isRegistrationOpen ? { xs: 'block', md: 'none' } : 'none', height: 84 }} />

      <Snackbar
        open={Boolean(snackbarMsg)}
        autoHideDuration={2000}
        onClose={() => setSnackbarMsg('')}
        message={snackbarMsg}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        sx={{ bottom: { xs: isRegistrationOpen ? 100 : 24, md: 24 } }}
      />

      <EnrollmentDialog
        open={enrollOpen}
        onClose={() => setEnrollOpen(false)}
        workshopSlug={workshop.slug}
        workshopTitle={workshop.title}
      />
    </Box>
  );
};

export default WorkshopDetailPage;
