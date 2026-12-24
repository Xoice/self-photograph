import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, Typography, Container, Button, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Paper, IconButton, Chip, CircularProgress, Alert, Pagination, Stack, TextField, MenuItem, FormControl, InputLabel, Select, InputAdornment } from '@mui/material';
import { Add, Edit, Delete, Clear } from '@mui/icons-material';
import apiClient from '@/api/client';
import type { WorkshopSummary, WorkshopStatus, PaginatedData } from '@/types/api';
import { getErrorMessage } from '@/utils/error';
import { Dialog, DialogTitle, DialogContent, DialogActions } from '@mui/material';

const statusMap: Record<WorkshopStatus, string> = {
  draft: '草稿',
  published: '已发布',
  registration_open: '报名中',
  full: '已满员',
  closed: '已结束',
};

const actionButtonSx = (color: string) => ({
  minWidth: { xs: 44, md: 40 },
  minHeight: { xs: 44, md: 40 },
  color,
});

const WorkshopsManager = () => {
  const navigate = useNavigate();
  const [workshops, setWorkshops] = useState<WorkshopSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [deleteTarget, setDeleteTarget] = useState<WorkshopSummary | null>(null);
  const [keywordInput, setKeywordInput] = useState('');
  const [keyword, setKeyword] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const loadWorkshops = useCallback((pageNumber: number, signal?: AbortSignal) => {
    setLoading(true);
    setError('');
    const params: Record<string, string | number> = { page: pageNumber, pageSize: 20 };
    if (keyword) params.keyword = keyword;
    if (statusFilter) params.status = statusFilter;
    apiClient.get<PaginatedData<WorkshopSummary>>('/admin/workshops', { params, signal })
      .then((res) => { if (!signal?.aborted) { setWorkshops(res.items || []); setTotalPages(res.pagination?.totalPages || 1); } })
      .catch((err) => { if (!signal?.aborted) { setWorkshops([]); setError(getErrorMessage(err, '加载失败')); } })
      .finally(() => { if (!signal?.aborted) setLoading(false); });
  }, [keyword, statusFilter]);

  useEffect(() => {
    const controller = new AbortController();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 分页变化后同步外部列表请求
    loadWorkshops(page, controller.signal);
    return () => controller.abort();
  }, [page, loadWorkshops]);

  useEffect(() => {
    const timer = setTimeout(() => {
      const next = keywordInput.trim();
      if (next !== keyword) {
        setKeyword(next);
        setPage(1);
      }
    }, 400);
    return () => clearTimeout(timer);
  }, [keywordInput, keyword]);

  const handleSearch = () => {
    const next = keywordInput.trim();
    setPage(1);
    if (next === keyword) {
      loadWorkshops(1);
    } else {
      setKeyword(next);
    }
  };

  const clearFilters = () => {
    setKeywordInput('');
    setKeyword('');
    setStatusFilter('');
    setPage(1);
  };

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

  const isFiltered = Boolean(keyword || keywordInput.trim() || statusFilter);
  const emptyState = isFiltered ? (
    <>
      <Typography sx={{ color: 'text.secondary' }}>未找到匹配的研学活动</Typography>
      <Button size="small" variant="outlined" onClick={clearFilters}>清空筛选</Button>
    </>
  ) : (
    <>
      <Typography sx={{ color: 'text.secondary' }}>暂无研学活动</Typography>
      <Button size="small" variant="contained" startIcon={<Add />} onClick={() => navigate('/admin/workshops/new')}>新建研学活动</Button>
    </>
  );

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
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems={{ sm: 'center' }} sx={{ ml: { sm: 'auto' }, width: { xs: '100%', sm: 'auto' } }}>
          <TextField
            label="搜索研学活动"
            placeholder="搜索标题或摘要…"
            value={keywordInput}
            onChange={(event) => setKeywordInput(event.target.value)}
            onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); handleSearch(); } }}
            size="small"
            fullWidth
            sx={{ minWidth: { sm: 240 } }}
            InputProps={{
              endAdornment: keywordInput ? (
                <InputAdornment position="end">
                  <IconButton size="small" aria-label="清空搜索" onClick={() => { setKeywordInput(''); setKeyword(''); setPage(1); }}>
                    <Clear fontSize="small" />
                  </IconButton>
                </InputAdornment>
              ) : null,
            }}
          />
          <FormControl size="small" sx={{ minWidth: { sm: 150 } }} fullWidth={false}>
            <InputLabel>状态</InputLabel>
            <Select
              value={statusFilter}
              label="状态"
              onChange={(event) => { setStatusFilter(event.target.value); setPage(1); }}
            >
              <MenuItem value="">全部状态</MenuItem>
              {(Object.keys(statusMap) as WorkshopStatus[]).map((value) => (
                <MenuItem key={value} value={value}>{statusMap[value]}</MenuItem>
              ))}
            </Select>
          </FormControl>
          <Button variant="outlined" onClick={handleSearch} sx={{ whiteSpace: 'nowrap', minHeight: 40 }}>搜索</Button>
        </Stack>
      </Box>

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}><CircularProgress sx={{ color: 'primary.main' }} /></Box>
      ) : (
        <>
        <Box sx={{ display: { xs: 'grid', md: 'none' }, gap: 1.5 }}>
          {workshops.map((ws) => <Box key={ws.id} sx={{ p: 2, bgcolor: '#111', border: '1px solid #222', borderRadius: 1 }}>
            <Stack direction="row" justifyContent="space-between" alignItems="flex-start" gap={2}><Box sx={{ minWidth: 0 }}><Typography sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{ws.title}</Typography><Typography variant="body2" sx={{ color: 'text.secondary' }}>{statusMap[ws.status]} · {ws.enrolledCount}/{ws.capacity || '不限'}</Typography></Box><Chip label={ws.isPublished ? '已发布' : '草稿'} size="small" sx={{ borderRadius: '2px', color: ws.isPublished ? '#4caf50' : '#888', bgcolor: ws.isPublished ? 'rgba(76,175,80,0.2)' : 'rgba(255,255,255,0.1)' }} /></Stack>
            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mt: 1.5 }}><Typography variant="body2" sx={{ color: 'primary.main' }}>{ws.priceText || '价格待定'}</Typography><Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}><IconButton size="small" onClick={() => navigate(`/admin/workshops/edit/${ws.id}`)} aria-label={`编辑 ${ws.title}`} sx={actionButtonSx('text.secondary')}><Edit /></IconButton><IconButton size="small" onClick={() => setDeleteTarget(ws)} aria-label={`删除 ${ws.title}`} sx={actionButtonSx('#E08E86')}><Delete /></IconButton></Box></Stack>
          </Box>)}
          {workshops.length === 0 && <Stack spacing={2} alignItems="center" sx={{ py: 5 }}>{emptyState}</Stack>}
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
                      borderRadius: '2px',
                      bgcolor: ws.status === 'full' ? 'rgba(244,67,54,0.2)' : ws.status === 'registration_open' ? 'rgba(76,175,80,0.2)' : 'rgba(255,255,255,0.1)',
                      color: ws.status === 'full' ? '#f44336' : ws.status === 'registration_open' ? '#4caf50' : '#888',
                    }} />
                  </TableCell>
                  <TableCell>
                    <Chip label={ws.isPublished ? '已发布' : '草稿'} size="small" sx={{
                      borderRadius: '2px',
                      bgcolor: ws.isPublished ? 'rgba(76,175,80,0.2)' : 'rgba(255,255,255,0.1)',
                      color: ws.isPublished ? '#4caf50' : '#888',
                    }} />
                  </TableCell>
                  <TableCell>{ws.enrolledCount}/{ws.capacity}</TableCell>
                  <TableCell>{ws.priceText}</TableCell>
                  <TableCell>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <IconButton size="small" onClick={() => navigate(`/admin/workshops/edit/${ws.id}`)} aria-label={`编辑 ${ws.title}`} sx={actionButtonSx('text.secondary')}><Edit /></IconButton>
                      <IconButton size="small" onClick={() => setDeleteTarget(ws)} aria-label={`删除 ${ws.title}`} sx={actionButtonSx('#E08E86')}><Delete /></IconButton>
                    </Box>
                  </TableCell>
                </TableRow>
              ))}
              {workshops.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} sx={{ py: 5, textAlign: 'center', color: 'text.secondary' }}>
                    <Stack spacing={2} alignItems="center">{emptyState}</Stack>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
        </>
      )}
      <Stack alignItems="center" sx={{ mt: 3 }}>
        <Pagination count={totalPages} page={page} onChange={(_, value) => setPage(value)} />
      </Stack>
      <Dialog open={Boolean(deleteTarget)} onClose={() => setDeleteTarget(null)} maxWidth="xs" fullWidth>
        <DialogTitle>删除研学活动</DialogTitle>
        <DialogContent>
          <Typography color="text.secondary" sx={{ lineHeight: 1.7 }}>
            {`确定删除“${deleteTarget?.title || ''}”？活动及其内容将被删除，此操作不可撤销。`}
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button variant="text" onClick={() => setDeleteTarget(null)}>取消</Button>
          <Button variant="contained" onClick={handleDelete} autoFocus sx={{ bgcolor: '#B85045', color: '#FFFFFF', '&:hover': { bgcolor: '#A3453B' } }}>确认删除</Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default WorkshopsManager;
