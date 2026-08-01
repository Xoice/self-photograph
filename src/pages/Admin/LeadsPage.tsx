import { useCallback, useEffect, useState } from 'react';
import type { PaginatedData } from '@/types/api';
import { getErrorMessage } from '@/utils/error';
import { updateEnrollmentStatus } from '@/api/leads';
import apiClient from '@/api/client';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  InputLabel,
  MenuItem,
  Pagination,
  Select,
  Stack,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  TextField,
  Typography,
  Paper,
} from '@mui/material';
import { Refresh } from '@mui/icons-material';

interface ContactLead {
  id: string;
  name: string;
  email: string;
  message: string;
  sourcePage: string | null;
  status: string;
  createdAt: string;
}

interface Enrollment {
  id: string;
  workshopId: string;
  name: string;
  phone: string;
  wechat: string | null;
  email: string | null;
  message: string | null;
  status: string;
  createdAt: string;
}

const leadStatusMap: Record<string, string> = {
  new: '新消息',
  read: '已读',
  replied: '已回复',
  archived: '已归档',
};

const enrollmentStatusMap: Record<string, string> = {
  new: '新报名',
  contacted: '已联系',
  confirmed: '已确认',
  cancelled: '已取消',
};

const statusColors: Record<string, string> = {
  new: '#4caf50',
  read: '#2196f3',
  replied: '#888',
  archived: '#666',
  contacted: '#2196f3',
  confirmed: '#4caf50',
  cancelled: '#f44336',
};

function StatusChip({ status }: { status: string }) {
  const color = statusColors[status] || '#888';
  return <Chip label={leadStatusMap[status] || enrollmentStatusMap[status] || status} size="small" sx={{ bgcolor: `${color}22`, color }} />;
}

const LeadsPage = () => {
  const [tab, setTab] = useState(0);
  const [leads, setLeads] = useState<ContactLead[]>([]);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [keywordInput, setKeywordInput] = useState('');
  const [keyword, setKeyword] = useState('');
  const [leadPage, setLeadPage] = useState(1);
  const [enrollmentPage, setEnrollmentPage] = useState(1);
  const [leadTotalPages, setLeadTotalPages] = useState(1);
  const [enrollmentTotalPages, setEnrollmentTotalPages] = useState(1);
  const [detailItem, setDetailItem] = useState<ContactLead | null>(null);
  const [enrollmentDetail, setEnrollmentDetail] = useState<Enrollment | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ContactLead | null>(null);

  const loadLeads = useCallback((page: number, signal: AbortSignal) => {
    setLoading(true);
    const params: Record<string, string | number> = { page, pageSize: 20 };
    if (statusFilter) params.status = statusFilter;
    if (keyword) params.keyword = keyword;
    apiClient.get<PaginatedData<ContactLead>>('/admin/leads/contact', { params, signal })
      .then((res) => {
        if (signal.aborted) return;
        setLeads(res.items || []);
        setLeadTotalPages(res.pagination?.totalPages || 1);
        setError('');
      })
      .catch((err) => { if (!signal.aborted) { setLeads([]); setError(getErrorMessage(err, '加载失败')); } })
      .finally(() => { if (!signal.aborted) setLoading(false); });
  }, [keyword, statusFilter]);

  const loadEnrollments = useCallback((page: number, signal: AbortSignal) => {
    setLoading(true);
    apiClient.get<PaginatedData<Enrollment>>('/admin/leads/workshop-enrollments', { params: { page, pageSize: 20 }, signal })
      .then((res) => {
        if (signal.aborted) return;
        setEnrollments(res.items || []);
        setEnrollmentTotalPages(res.pagination?.totalPages || 1);
        setError('');
      })
      .catch((err) => { if (!signal.aborted) { setEnrollments([]); setError(getErrorMessage(err, '加载失败')); } })
      .finally(() => { if (!signal.aborted) setLoading(false); });
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      const next = keywordInput.trim();
      if (next !== keyword) {
        setKeyword(next);
        setLeadPage(1);
      }
    }, 400);
    return () => clearTimeout(timer);
  }, [keywordInput, keyword]);

  useEffect(() => {
    const controller = new AbortController();
    if (tab === 0) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- 根据当前标签和分页同步外部请求
      loadLeads(leadPage, controller.signal);
    } else {
      loadEnrollments(enrollmentPage, controller.signal);
    }
    return () => controller.abort();
  }, [tab, leadPage, enrollmentPage, loadLeads, loadEnrollments]);

  const handleSearch = () => {
    const next = keywordInput.trim();
    setLeadPage(1);
    if (next === keyword) {
      const controller = new AbortController();
      loadLeads(1, controller.signal);
    } else {
      setKeyword(next);
    }
  };

  const handleUpdateStatus = async (id: string, status: string) => {
    try {
      await apiClient.patch(`/admin/leads/contact/${id}/status`, { status });
      setLeads((prev) => prev.map((lead) => lead.id === id ? { ...lead, status } : lead));
      setDetailItem((prev) => prev?.id === id ? { ...prev, status } : prev);
    } catch (err: unknown) {
      setError(getErrorMessage(err, '更新失败'));
    }
  };

  const handleEnrollmentStatus = async (id: string, status: string) => {
    try {
      await updateEnrollmentStatus(id, status);
      setEnrollments((prev) => prev.map((item) => item.id === id ? { ...item, status } : item));
      setEnrollmentDetail((prev) => prev?.id === id ? { ...prev, status } : prev);
    } catch (err: unknown) {
      setError(getErrorMessage(err, '报名状态更新失败'));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await apiClient.delete(`/admin/leads/contact/${deleteTarget.id}`);
      setLeads((prev) => prev.filter((lead) => lead.id !== deleteTarget.id));
      setDeleteTarget(null);
    } catch (err: unknown) {
      setError(getErrorMessage(err, '删除失败'));
    }
  };

  const viewLead = (lead: ContactLead) => {
    setDetailItem(lead);
    if (lead.status === 'new') void handleUpdateStatus(lead.id, 'read');
  };

  return (
    <Container maxWidth="lg" sx={{ py: { xs: 2.5, md: 4 }, px: { xs: 2, md: 3 } }}>
      {error && <Alert severity="error" sx={{ mb: 3 }} onClose={() => setError('')}>{error}</Alert>}

      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ xs: 'stretch', sm: 'center' }} gap={2} sx={{ mb: 3 }}>
        <Typography variant="h4" sx={{ fontWeight: 700 }}>线索管理</Typography>
        <Button variant="contained" startIcon={<Refresh />} onClick={() => {
          const controller = new AbortController();
          if (tab === 0) loadLeads(leadPage, controller.signal); else loadEnrollments(enrollmentPage, controller.signal);
        }}>刷新</Button>
      </Stack>

      <Tabs value={tab} onChange={(_, value) => setTab(value)} sx={{ mb: 3, '& .MuiTab-root': { textTransform: 'none', fontWeight: 600 } }}>
        <Tab label={`联系线索 (${leads.length})`} />
        <Tab label={`研学报名 (${enrollments.length})`} />
      </Tabs>

      {tab === 0 && (
        <Stack direction={{ xs: 'column', sm: 'row' }} gap={1.5} sx={{ mb: 3 }}>
          <TextField label="搜索姓名/邮箱/内容" value={keywordInput} onChange={(event) => setKeywordInput(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') handleSearch(); }} size="small" fullWidth />
          <FormControl size="small" sx={{ minWidth: { sm: 130 } }}>
            <InputLabel>状态</InputLabel>
            <Select value={statusFilter} label="状态" onChange={(event) => { setStatusFilter(event.target.value); setLeadPage(1); }}>
              <MenuItem value="">全部</MenuItem>
              {Object.entries(leadStatusMap).map(([value, label]) => <MenuItem key={value} value={value}>{label}</MenuItem>)}
            </Select>
          </FormControl>
          <Button variant="outlined" onClick={handleSearch}>搜索</Button>
        </Stack>
      )}

      {loading ? <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}><CircularProgress sx={{ color: 'primary.main' }} /></Box> : tab === 0 ? (
        <>
          <Box sx={{ display: { xs: 'grid', md: 'none' }, gap: 1.5 }}>
            {leads.map((lead) => (
              <Box key={lead.id} sx={{ p: 2, bgcolor: '#111', border: '1px solid #222', borderRadius: 1 }}>
                <Stack direction="row" justifyContent="space-between" alignItems="flex-start" gap={2}>
                  <Box sx={{ minWidth: 0 }}><Typography sx={{ fontWeight: 600 }}>{lead.name}</Typography><Typography variant="caption" sx={{ color: 'text.secondary', overflowWrap: 'anywhere' }}>{lead.email}</Typography></Box>
                  <StatusChip status={lead.status} />
                </Stack>
                <Typography variant="body2" sx={{ mt: 1.5, color: 'text.secondary', whiteSpace: 'pre-wrap', display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{lead.message}</Typography>
                <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mt: 1.5 }}><Typography variant="caption" sx={{ color: '#666' }}>{new Date(lead.createdAt).toLocaleDateString('zh-CN')}</Typography><Stack direction="row"><Button size="small" onClick={() => viewLead(lead)}>查看</Button><Button size="small" color="error" onClick={() => setDeleteTarget(lead)}>删除</Button></Stack></Stack>
              </Box>
            ))}
            {leads.length === 0 && <Typography sx={{ py: 5, textAlign: 'center', color: 'text.secondary' }}>暂无联系线索</Typography>}
          </Box>
          <TableContainer component={Paper} sx={{ display: { xs: 'none', md: 'block' }, bgcolor: '#111', border: '1px solid #222', overflowX: 'auto' }}>
            <Table>
              <TableHead><TableRow>{['姓名', '邮箱', '内容', '来源', '状态', '时间', '操作'].map((label) => <TableCell key={label} sx={{ color: 'text.secondary' }}>{label}</TableCell>)}</TableRow></TableHead>
              <TableBody>{leads.map((lead) => <TableRow key={lead.id} sx={{ '&:hover': { bgcolor: 'rgba(255,255,255,0.03)' } }}>
                <TableCell>{lead.name}</TableCell><TableCell sx={{ fontFamily: 'monospace', fontSize: '0.85rem' }}>{lead.email}</TableCell>
                <TableCell sx={{ maxWidth: 300, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', cursor: 'pointer' }} onClick={() => viewLead(lead)}>{lead.message}</TableCell>
                <TableCell>{lead.sourcePage || '-'}</TableCell><TableCell><StatusChip status={lead.status} /></TableCell>
                <TableCell sx={{ color: 'text.secondary' }}>{new Date(lead.createdAt).toLocaleDateString('zh-CN')}</TableCell>
                <TableCell><Button size="small" onClick={() => viewLead(lead)}>查看</Button><Button size="small" color="error" onClick={() => setDeleteTarget(lead)}>删除</Button></TableCell>
              </TableRow>)}{leads.length === 0 && <TableRow><TableCell colSpan={7} sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>暂无联系线索</TableCell></TableRow>}</TableBody>
            </Table>
          </TableContainer>
          <Stack alignItems="center" sx={{ mt: 3 }}><Pagination count={leadTotalPages} page={leadPage} onChange={(_, value) => setLeadPage(value)} /></Stack>
        </>
      ) : (
        <>
          <Box sx={{ display: { xs: 'grid', md: 'none' }, gap: 1.5 }}>
            {enrollments.map((item) => <Box key={item.id} sx={{ p: 2, bgcolor: '#111', border: '1px solid #222', borderRadius: 1 }}>
              <Stack direction="row" justifyContent="space-between" alignItems="flex-start" gap={2}><Box><Typography sx={{ fontWeight: 600 }}>{item.name}</Typography><Typography variant="body2" sx={{ color: 'text.secondary' }}>{item.phone}</Typography></Box><StatusChip status={item.status} /></Stack>
              <Typography variant="body2" sx={{ mt: 1, color: 'text.secondary', overflowWrap: 'anywhere' }}>{item.email || '未填写邮箱'} · {item.wechat || '未填写微信'}</Typography>
              {item.message && <Typography variant="body2" sx={{ mt: 1, color: '#aaa', whiteSpace: 'pre-wrap' }}>{item.message}</Typography>}
              <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mt: 1.5 }}><Typography variant="caption" sx={{ color: '#666' }}>{new Date(item.createdAt).toLocaleDateString('zh-CN')}</Typography><Button size="small" onClick={() => setEnrollmentDetail(item)}>查看详情</Button></Stack>
            </Box>)}
            {enrollments.length === 0 && <Typography sx={{ py: 5, textAlign: 'center', color: 'text.secondary' }}>暂无研学报名</Typography>}
          </Box>
          <TableContainer component={Paper} sx={{ display: { xs: 'none', md: 'block' }, bgcolor: '#111', border: '1px solid #222', overflowX: 'auto' }}>
            <Table><TableHead><TableRow>{['姓名', '电话', '微信', '邮箱', '留言', '状态', '时间'].map((label) => <TableCell key={label} sx={{ color: 'text.secondary' }}>{label}</TableCell>)}</TableRow></TableHead>
              <TableBody>{enrollments.map((item) => <TableRow key={item.id} onClick={() => setEnrollmentDetail(item)} sx={{ cursor: 'pointer', '&:hover': { bgcolor: 'rgba(255,255,255,0.03)' } }}>
                <TableCell>{item.name}</TableCell><TableCell>{item.phone}</TableCell><TableCell>{item.wechat || '-'}</TableCell><TableCell>{item.email || '-'}</TableCell><TableCell>{item.message || '-'}</TableCell><TableCell><StatusChip status={item.status} /></TableCell><TableCell sx={{ color: 'text.secondary' }}>{new Date(item.createdAt).toLocaleDateString('zh-CN')}</TableCell>
              </TableRow>)}{enrollments.length === 0 && <TableRow><TableCell colSpan={7} sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>暂无研学报名</TableCell></TableRow>}</TableBody>
            </Table>
          </TableContainer>
          <Stack alignItems="center" sx={{ mt: 3 }}><Pagination count={enrollmentTotalPages} page={enrollmentPage} onChange={(_, value) => setEnrollmentPage(value)} /></Stack>
        </>
      )}

      <Dialog open={Boolean(detailItem)} onClose={() => setDetailItem(null)} maxWidth="sm" fullWidth>
        <DialogTitle>线索详情</DialogTitle><DialogContent data-lenis-prevent sx={{ maxHeight: '80vh' }}>{detailItem && <Stack spacing={2} sx={{ mt: 1 }}>
          <Box><Typography variant="body2" color="text.secondary">姓名</Typography><Typography>{detailItem.name}</Typography></Box><Box><Typography variant="body2" color="text.secondary">邮箱</Typography><Typography>{detailItem.email}</Typography></Box><Box><Typography variant="body2" color="text.secondary">来源</Typography><Typography>{detailItem.sourcePage || '-'}</Typography></Box><Box><Typography variant="body2" color="text.secondary">时间</Typography><Typography>{new Date(detailItem.createdAt).toLocaleString('zh-CN')}</Typography></Box><Box><Typography variant="body2" color="text.secondary">留言内容</Typography><Typography sx={{ whiteSpace: 'pre-wrap', lineHeight: 1.8 }}>{detailItem.message}</Typography></Box>
          <FormControl fullWidth size="small"><InputLabel>状态</InputLabel><Select value={detailItem.status} label="状态" onChange={(event) => handleUpdateStatus(detailItem.id, event.target.value)}>{Object.entries(leadStatusMap).map(([value, label]) => <MenuItem key={value} value={value}>{label}</MenuItem>)}</Select></FormControl>
        </Stack>}</DialogContent><DialogActions><Button onClick={() => setDetailItem(null)}>关闭</Button></DialogActions>
      </Dialog>

      <Dialog open={Boolean(enrollmentDetail)} onClose={() => setEnrollmentDetail(null)} maxWidth="sm" fullWidth>
        <DialogTitle>报名详情</DialogTitle><DialogContent data-lenis-prevent sx={{ maxHeight: '80vh' }}>{enrollmentDetail && <Stack spacing={2} sx={{ mt: 1 }}>
          <Box><Typography variant="body2" color="text.secondary">姓名</Typography><Typography>{enrollmentDetail.name}</Typography></Box><Box><Typography variant="body2" color="text.secondary">电话</Typography><Typography>{enrollmentDetail.phone}</Typography></Box><Box><Typography variant="body2" color="text.secondary">微信</Typography><Typography>{enrollmentDetail.wechat || '-'}</Typography></Box><Box><Typography variant="body2" color="text.secondary">邮箱</Typography><Typography>{enrollmentDetail.email || '-'}</Typography></Box><Box><Typography variant="body2" color="text.secondary">留言</Typography><Typography sx={{ whiteSpace: 'pre-wrap' }}>{enrollmentDetail.message || '-'}</Typography></Box>
          <FormControl fullWidth size="small"><InputLabel>报名状态</InputLabel><Select value={enrollmentDetail.status} label="报名状态" onChange={(event) => handleEnrollmentStatus(enrollmentDetail.id, event.target.value)}>{Object.entries(enrollmentStatusMap).map(([value, label]) => <MenuItem key={value} value={value}>{label}</MenuItem>)}</Select></FormControl>
        </Stack>}</DialogContent><DialogActions><Button onClick={() => setEnrollmentDetail(null)}>关闭</Button></DialogActions>
      </Dialog>
      <ConfirmDialog open={Boolean(deleteTarget)} title="删除联系线索" description={`确定删除来自“${deleteTarget?.name || ''}”的联系线索？此操作不可撤销。`} onClose={() => setDeleteTarget(null)} onConfirm={handleDelete} />
    </Container>
  );
};

export default LeadsPage;
