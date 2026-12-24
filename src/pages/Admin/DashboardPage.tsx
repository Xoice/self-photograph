import { useCallback, useEffect, useState } from 'react';
import { Box, Typography, Container, Card, CardContent, Grid, CircularProgress, Button, Alert } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { PhotoLibraryOutlined, MailOutlineOutlined } from '@mui/icons-material';
import { useAuth } from '@/contexts/AuthContext';
import apiClient from '@/api/client';
import type { MediaItem } from '@/api/media';
import type { PaginatedData } from '@/types/api';

interface Stats {
  works: number | null;
  videos: number | null;
  workshops: number | null;
  leads: number | null;
  enrollments: number | null;
  media: number | null;
}

interface StatCard {
  label: string;
  value: number | null;
  path: string;
}

interface ContactLeadPreview {
  id: string;
  name: string;
  email: string;
  message: string;
  status: string;
  createdAt: string;
}

const leadStatusLabels: Record<string, string> = {
  new: '新线索',
  read: '已读',
  replied: '已回复',
  archived: '已归档',
};

const panelSx = {
  bgcolor: '#101010',
  border: '1px solid rgba(255,255,255,0.08)',
  borderRadius: 0,
  boxShadow: 'none',
  height: '100%',
};

function formatShortDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${mm}-${dd}`;
}

const DashboardPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [partialError, setPartialError] = useState(false);

  const [recentMedia, setRecentMedia] = useState<MediaItem[]>([]);
  const [mediaLoading, setMediaLoading] = useState(true);
  const [mediaFailed, setMediaFailed] = useState(false);
  const [failedImages, setFailedImages] = useState<string[]>([]);

  const [recentLeads, setRecentLeads] = useState<ContactLeadPreview[]>([]);
  const [leadsLoading, setLeadsLoading] = useState(true);
  const [leadsFailed, setLeadsFailed] = useState(false);

  const loadStats = useCallback(() => {
    if (!user) return;
    setLoading(true);
    setError(false);
    Promise.allSettled([
      apiClient.get('/admin/gallery/works'),
      apiClient.get('/admin/videos'),
      apiClient.get('/admin/workshops'),
      apiClient.get('/admin/leads/contact'),
      apiClient.get('/admin/leads/workshop-enrollments'),
      apiClient.get('/admin/media'),
    ]).then((results) => {
      const failed = results.filter((r) => r.status === 'rejected');
      if (failed.length === results.length) {
        setError(true);
        setPartialError(false);
        return;
      }
      const readTotal = (index: number): number | null => {
        const r = results[index];
        if (r.status !== 'fulfilled') return null;
        return (r.value as PaginatedData<unknown>)?.pagination?.total ?? 0;
      };
      setStats({
        works: readTotal(0),
        videos: readTotal(1),
        workshops: readTotal(2),
        leads: readTotal(3),
        enrollments: readTotal(4),
        media: readTotal(5),
      });
      setError(false);
      setPartialError(failed.length > 0);
    }).finally(() => {
      setLoading(false);
    });
  }, [user]);

  useEffect(() => {
    if (!user) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 挂载时拉取统计
    loadStats();

    let cancelled = false;

    apiClient.get<PaginatedData<MediaItem>>('/admin/media', { params: { page: 1, pageSize: 4 } })
      .then((res) => {
        if (cancelled) return;
        setRecentMedia(res.items || []);
        setMediaFailed(false);
      })
      .catch(() => {
        if (cancelled) return;
        setRecentMedia([]);
        setMediaFailed(true);
      })
      .finally(() => {
        if (!cancelled) setMediaLoading(false);
      });

    apiClient.get<PaginatedData<ContactLeadPreview>>('/admin/leads/contact', { params: { page: 1, pageSize: 4 } })
      .then((res) => {
        if (cancelled) return;
        setRecentLeads(res.items || []);
        setLeadsFailed(false);
      })
      .catch(() => {
        if (cancelled) return;
        setRecentLeads([]);
        setLeadsFailed(true);
      })
      .finally(() => {
        if (!cancelled) setLeadsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [user, loadStats]);

  const statCards: StatCard[] = stats ? [
    { label: '作品', value: stats.works, path: '/admin/works' },
    { label: '视频', value: stats.videos, path: '/admin/videos' },
    { label: '研学活动', value: stats.workshops, path: '/admin/workshops' },
    { label: '联系线索', value: stats.leads, path: '/admin/leads?tab=contact' },
    { label: '报名记录', value: stats.enrollments, path: '/admin/leads?tab=enrollments' },
    { label: '媒体文件', value: stats.media, path: '/admin/media' },
  ] : [];

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Typography variant="h4" sx={{ mb: 1, fontWeight: 700, fontSize: { xs: '1.75rem', md: '2rem' } }}>
        欢迎回来，{user?.name}
      </Typography>
      <Typography variant="body1" sx={{ mb: 4, color: 'text.secondary' }}>
        数据概览
      </Typography>

      {partialError && !loading && (
        <Alert
          severity="warning"
          sx={{ mb: 3 }}
          action={<Button color="inherit" variant="outlined" size="small" onClick={loadStats}>重新加载</Button>}
        >
          部分统计数据加载失败，显示的 -- 不代表数据为空
        </Alert>
      )}

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
          <CircularProgress sx={{ color: 'primary.main' }} />
        </Box>
      ) : error ? (
        <Box sx={{ textAlign: 'center', py: 4 }}>
          <Typography variant="body1" sx={{ color: 'text.secondary', mb: 2 }}>
            加载数据失败
          </Typography>
          <Button variant="contained" onClick={loadStats}>重试</Button>
        </Box>
      ) : (
        <Grid container spacing={3}>
          {statCards.map((card) => (
            <Grid key={card.label} size={{ xs: 12, sm: 6, md: 4 }}>
              <Card
                onClick={() => navigate(card.path)}
                sx={{
                  bgcolor: '#101010',
                  border: '1px solid rgba(255,255,255,0.08)',
                  borderRadius: 0,
                  boxShadow: 'none',
                  cursor: 'pointer',
                  transition: 'border-color 0.2s ease, background-color 0.2s ease',
                  '&:hover': {
                    borderColor: 'rgba(224,164,88,0.4)',
                    bgcolor: '#141414',
                    boxShadow: 'none',
                  },
                }}
              >
                <CardContent>
                  <Box sx={{ width: 24, height: 2, bgcolor: 'primary.main', mb: 2 }} />
                  <Typography variant="body2" sx={{ color: 'text.secondary', mb: 1 }}>
                    {card.label}
                  </Typography>
                  <Typography variant="h3" sx={{ color: '#EAEAEA', fontWeight: 600, fontSize: { xs: '2rem', md: '2.25rem' }, lineHeight: 1.2 }}>
                    {card.value === null ? '--' : card.value}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      )}

      <Box sx={{ mt: 4 }} data-testid="dashboard-preview-section">
        <Grid container spacing={3} alignItems="stretch">
          <Grid size={{ xs: 12, lg: 7 }}>
            <Box sx={{ ...panelSx, p: { xs: 2.5, md: 3 }, display: 'flex', flexDirection: 'column' }} data-testid="dashboard-recent-media">
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                  <Box sx={{ width: 16, height: 2, bgcolor: 'primary.main' }} />
                  <Typography sx={{ fontSize: '1rem', fontWeight: 600, color: '#EAEAEA' }}>
                    最近上传
                  </Typography>
                </Box>
                <Button
                  variant="text"
                  size="small"
                  onClick={() => navigate('/admin/media')}
                  sx={{ color: 'text.secondary', fontSize: '0.8rem', minWidth: 0, px: 1, '&:hover': { color: 'primary.main', bgcolor: 'transparent' } }}
                >
                  查看全部 →
                </Button>
              </Box>

              {mediaLoading ? (
                <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 180 }}>
                  <CircularProgress size={24} sx={{ color: 'primary.main' }} />
                </Box>
              ) : recentMedia.length === 0 ? (
                <Box
                  sx={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    minHeight: 180,
                    bgcolor: '#0C0C0C',
                    border: '1px dashed rgba(255,255,255,0.08)',
                    textAlign: 'center',
                    px: 3,
                  }}
                >
                  <PhotoLibraryOutlined sx={{ color: 'rgba(255,255,255,0.28)', fontSize: 30, mb: 1.5 }} />
                  <Typography sx={{ color: 'text.secondary', fontSize: '0.9rem' }}>
                    {mediaFailed ? '媒体列表暂时无法加载' : '暂无媒体文件'}
                  </Typography>
                  <Typography sx={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.78rem', mt: 0.75 }}>
                    {mediaFailed ? '可前往媒体库查看或稍后重试' : '上传作品图片后会在这里显示最近预览'}
                  </Typography>
                  {!mediaFailed && (
                    <Button
                      variant="outlined"
                      size="small"
                      onClick={() => navigate('/admin/media')}
                      sx={{ mt: 2, borderRadius: 0, fontSize: '0.8rem' }}
                    >
                      前往媒体库上传
                    </Button>
                  )}
                </Box>
              ) : (
                <Box
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: { xs: 'repeat(2, 1fr)', sm: 'repeat(4, 1fr)' },
                    gap: 2,
                  }}
                >
                  {recentMedia.map((item) => {
                    const thumbSrc = item.thumbnailUrl || item.url;
                    const broken = failedImages.includes(item.id) || !thumbSrc;
                    return (
                      <Box
                        key={item.id}
                        onClick={() => navigate('/admin/media')}
                        sx={{ cursor: 'pointer', minWidth: 0 }}
                      >
                        <Box
                          sx={{
                            aspectRatio: '4 / 3',
                            width: '100%',
                            bgcolor: '#0A0A0A',
                            border: '1px solid rgba(255,255,255,0.08)',
                            borderRadius: 0,
                            overflow: 'hidden',
                            transition: 'border-color 0.2s ease',
                            '&:hover': { borderColor: 'rgba(224,164,88,0.45)' },
                          }}
                        >
                          {broken ? (
                            <Box sx={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                              <PhotoLibraryOutlined sx={{ color: 'rgba(255,255,255,0.2)', fontSize: 24 }} />
                            </Box>
                          ) : (
                            <Box
                              component="img"
                              src={thumbSrc}
                              alt={item.fileName}
                              loading="lazy"
                              decoding="async"
                              onError={() => setFailedImages((prev) => (prev.includes(item.id) ? prev : [...prev, item.id]))}
                              sx={{
                                width: '100%',
                                height: '100%',
                                objectFit: 'cover',
                                display: 'block',
                                borderRadius: 0,
                              }}
                            />
                          )}
                        </Box>
                        <Typography
                          sx={{
                            mt: 1,
                            fontSize: '0.7rem',
                            color: 'rgba(255,255,255,0.48)',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {item.fileName}
                        </Typography>
                      </Box>
                    );
                  })}
                </Box>
              )}
            </Box>
          </Grid>

          <Grid size={{ xs: 12, lg: 5 }}>
            <Box sx={{ ...panelSx, p: { xs: 2.5, md: 3 }, display: 'flex', flexDirection: 'column' }} data-testid="dashboard-recent-leads">
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                  <Box sx={{ width: 16, height: 2, bgcolor: 'primary.main' }} />
                  <Typography sx={{ fontSize: '1rem', fontWeight: 600, color: '#EAEAEA' }}>
                    最近线索
                  </Typography>
                </Box>
                <Button
                  variant="text"
                  size="small"
                  onClick={() => navigate('/admin/leads')}
                  sx={{ color: 'text.secondary', fontSize: '0.8rem', minWidth: 0, px: 1, '&:hover': { color: 'primary.main', bgcolor: 'transparent' } }}
                >
                  查看全部 →
                </Button>
              </Box>

              {leadsLoading ? (
                <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', flex: 1, minHeight: 180 }}>
                  <CircularProgress size={24} sx={{ color: 'primary.main' }} />
                </Box>
              ) : recentLeads.length === 0 ? (
                <Box
                  sx={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flex: 1,
                    minHeight: 180,
                    bgcolor: '#0C0C0C',
                    border: '1px dashed rgba(255,255,255,0.08)',
                    textAlign: 'center',
                    px: 3,
                    py: 3,
                  }}
                >
                  <MailOutlineOutlined sx={{ color: 'rgba(255,255,255,0.28)', fontSize: 30, mb: 1.5 }} />
                  <Typography sx={{ color: 'text.secondary', fontSize: '0.9rem' }}>
                    {leadsFailed ? '线索列表暂时无法加载' : '暂无待处理线索'}
                  </Typography>
                  <Typography sx={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.78rem', mt: 0.75, lineHeight: 1.6 }}>
                    {leadsFailed ? '可前往线索管理查看或稍后重试' : '访客提交咨询后会出现在这里，可及时跟进回复'}
                  </Typography>
                </Box>
              ) : (
                <Box sx={{ display: 'flex', flexDirection: 'column', flex: 1, justifyContent: 'space-between' }}>
                  {recentLeads.map((lead, index) => (
                    <Box
                      key={lead.id}
                      onClick={() => navigate('/admin/leads')}
                      sx={{
                        py: 1.75,
                        borderTop: index === 0 ? 'none' : '1px solid rgba(255,255,255,0.06)',
                        cursor: 'pointer',
                        '&:hover .lead-name': { color: 'primary.main' },
                      }}
                    >
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2, mb: 0.5 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
                          <Typography className="lead-name" sx={{ fontSize: '0.88rem', fontWeight: 500, color: '#EAEAEA' }} noWrap>
                            {lead.name}
                          </Typography>
                          <Typography
                            sx={{
                              fontSize: '0.7rem',
                              color: lead.status === 'new' ? '#E0A458' : 'text.secondary',
                              flexShrink: 0,
                            }}
                          >
                            {leadStatusLabels[lead.status] || lead.status}
                          </Typography>
                        </Box>
                        <Typography sx={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.4)', flexShrink: 0 }}>
                          {formatShortDate(lead.createdAt)}
                        </Typography>
                      </Box>
                      <Typography
                        sx={{
                          fontSize: '0.8rem',
                          color: 'text.secondary',
                          display: '-webkit-box',
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: 'vertical',
                          overflow: 'hidden',
                          lineHeight: 1.5,
                        }}
                      >
                        {lead.message}
                      </Typography>
                    </Box>
                  ))}
                </Box>
              )}
            </Box>
          </Grid>
        </Grid>
      </Box>
    </Container>
  );
};

export default DashboardPage;
