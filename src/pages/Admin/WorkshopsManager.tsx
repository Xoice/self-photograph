import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, Typography, Container, Button, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Paper, IconButton, Chip, CircularProgress, Alert, Pagination, Stack } from '@mui/material';
import { Add, Edit, Delete } from '@mui/icons-material';
import apiClient from '@/api/client';
import type { WorkshopSummary, WorkshopStatus, PaginatedData } from '@/types/api';
import { getErrorMessage } from '@/utils/error';
import ConfirmDialog from '@/components/ui/ConfirmDialog';

const statusMap: Record<WorkshopStatus, string> = {
  draft: '草稿',
  published: '已发布',
  registration_open: '报名中',
  full: '已满员',
  closed: '已结束',
};

const WorkshopsManager = () => {
  const navigate = useNavigate();
  const [workshops, setWorkshops] = useState<WorkshopSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [deleteTarget, setDeleteTarget] = useState<WorkshopSummary | null>(null);

  const loadWorkshops = useCallback((pageNumber: number, signal?: AbortSignal) => {
    setLoading(true);
    setError('');
    apiClient.get<PaginatedData<WorkshopSummary>>('/admin/workshops', { params: { page: pageNumber, pageSize: 20 }, signal })
      .then((res) => { if (!signal?.aborted) { setWorkshops(res.items || []); setTotalPages(res.pagination?.totalPages || 1); } })
      .catch((err) => { if (!signal?.aborted) { setWorkshops([]); setError(getErrorMessage(err, '加载失败')); } })
      .finally(() => { if (!signal?.aborted) setLoading(false); });
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 分页变化后同步外部列表请求
    loadWorkshops(page, controller.signal);
    return () => controller.abort();
  }, [page, loadWorkshops]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setError('');
    try {
      await apiClient.delete(`/admin/workshops/${deleteTarget.id}`);
      setDeleteTarget(null);
      loadWorkshops(page);
    } catch (err: unknown) {
      setError(getErrorMessage(err, '删除失败'));
    }
  };

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      {error && (
        <Alert severity="error" sx={{ mb: 3, bgcolor: 'rgba(244,67,54,0.1)', color: '#f44336' }} onClose={() => setError('')}>
          {error}
        </Alert>
      )}

      <Box sx={{ display: 'flex', justifyContent: 'flex-start', alignItems: 'center', gap: 3, mb: 4, flexWrap: 'wrap' }}>
        <Typography variant="h4" sx={{ fontWeight: 700 }}>研学管理</Typography>
        <Button
          variant="contained"
          startIcon={<Add />}
          onClick={() => navigate('/admin/workshops/new')}
        >
          新增活动
        </Button>
      </Box>

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}><CircularProgress sx={{ color: 'primary.main' }} /></Box>
      ) : (
        <>
        <Box sx={{ display: { xs: 'grid', md: 'none' }, gap: 1.5 }}>
          {workshops.map((ws) => <Box key={ws.id} sx={{ p: 2, bgcolor: '#111', border: '1px solid #222', borderRadius: 1 }}>
            <Stack direction="row" justifyContent="space-between" alignItems="flex-start" gap={2}><Box sx={{ minWidth: 0 }}><Typography sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{ws.title}</Typography><Typography variant="body2" sx={{ color: 'text.secondary' }}>{statusMap[ws.status]} · {ws.enrolledCount}/{ws.capacity || '不限'}</Typography></Box><Chip label={ws.isPublished ? '已发布' : '草稿'} size="small" sx={{ color: ws.isPublished ? '#4caf50' : '#888', bgcolor: ws.isPublished ? 'rgba(76,175,80,0.2)' : 'rgba(255,255,255,0.1)' }} /></Stack>
            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mt: 1.5 }}><Typography variant="body2" sx={{ color: 'primary.main' }}>{ws.priceText || '价格待定'}</Typography><Box><IconButton size="small" onClick={() => navigate(`/admin/workshops/edit/${ws.id}`)} aria-label={`编辑 ${ws.title}`} sx={{ color: 'text.secondary' }}><Edit /></IconButton><IconButton size="small" onClick={() => setDeleteTarget(ws)} aria-label={`删除 ${ws.title}`} sx={{ color: '#f44336' }}><Delete /></IconButton></Box></Stack>
          </Box>)}
          {workshops.length === 0 && <Typography sx={{ py: 5, textAlign: 'center', color: 'text.secondary' }}>暂无研学活动</Typography>}
        </Box>
        <TableContainer component={Paper} sx={{ display: { xs: 'none', md: 'block' }, bgcolor: '#111', border: '1px solid #222', overflowX: 'auto' }}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell sx={{ color: 'text.secondary' }}>标题</TableCell>
                <TableCell sx={{ color: 'text.secondary' }}>状态</TableCell>
                <TableCell sx={{ color: 'text.secondary' }}>发布</TableCell>
                <TableCell sx={{ color: 'text.secondary' }}>名额</TableCell>
                <TableCell sx={{ color: 'text.secondary' }}>价格</TableCell>
                <TableCell sx={{ color: 'text.secondary' }}>操作</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {workshops.map((ws) => (
                <TableRow key={ws.id}>
                  <TableCell>{ws.title}</TableCell>
                  <TableCell>
                    <Chip label={statusMap[ws.status]} size="small" sx={{
                      bgcolor: ws.status === 'full' ? 'rgba(244,67,54,0.2)' : ws.status === 'registration_open' ? 'rgba(76,175,80,0.2)' : 'rgba(255,255,255,0.1)',
                      color: ws.status === 'full' ? '#f44336' : ws.status === 'registration_open' ? '#4caf50' : '#888',
                    }} />
                  </TableCell>
                  <TableCell>
                    <Chip label={ws.isPublished ? '已发布' : '草稿'} size="small" sx={{
                      bgcolor: ws.isPublished ? 'rgba(76,175,80,0.2)' : 'rgba(255,255,255,0.1)',
                      color: ws.isPublished ? '#4caf50' : '#888',
                    }} />
                  </TableCell>
                  <TableCell>{ws.enrolledCount}/{ws.capacity}</TableCell>
                  <TableCell>{ws.priceText}</TableCell>
                  <TableCell>
                    <IconButton size="small" onClick={() => navigate(`/admin/workshops/edit/${ws.id}`)} sx={{ color: 'text.secondary' }}><Edit /></IconButton>
                    <IconButton size="small" onClick={() => setDeleteTarget(ws)} sx={{ color: '#f44336' }} aria-label={`删除 ${ws.title}`}><Delete /></IconButton>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
        </>
      )}
      <Stack alignItems="center" sx={{ mt: 3 }}>
        <Pagination count={totalPages} page={page} onChange={(_, value) => setPage(value)} />
      </Stack>
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="删除研学活动"
        description={`确定删除“${deleteTarget?.title || ''}”？活动及其内容将被删除，此操作不可撤销。`}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </Container>
  );
};

export default WorkshopsManager;
