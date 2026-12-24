import { useCallback, useEffect, useState } from 'react';
import { Box, Typography, Container, Card, CardContent, Grid, CircularProgress, Button, Alert } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import apiClient from '@/api/client';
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

const DashboardPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [partialError, setPartialError] = useState(false);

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
      <Typography variant="h4" sx={{ mb: 1, fontWeight: 700 }}>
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
    </Container>
  );
};

export default DashboardPage;
