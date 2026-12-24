import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { PaginatedData } from '@/types/api';
import { getFriendlyErrorMessage } from '@/utils/error';
import { updateEnrollmentStatus } from '@/api/leads';
import apiClient from '@/api/client';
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
  IconButton,
  InputAdornment,
  InputLabel,
  MenuItem,
  Pagination,
  Select,
  Snackbar,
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
import { ContentCopy, Email, Refresh, Clear, Check } from '@mui/icons-material';

interface ContactLead {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  wechat?: string | null;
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

const enrollmentStatusFilterLabels: Record<string, string> = {
  new: '待处理',
  contacted: '已联系',
  confirmed: '已确认',
  cancelled: '已取消',
};

const statusColors: Record<string, string> = {
  new: '#E0A458',
  read: '#8EB4D9',
  replied: '#8FBA94',
  archived: '#9e9e9e',
  contacted: '#8EB4D9',
  confirmed: '#8FBA94',
  cancelled: '#8a8a8a',
};

function StatusChip({ status, labelMap }: { status: string; labelMap: Record<string, string> }) {
  const color = statusColors[status] || '#888';
  return <Chip label={labelMap[status] || status} size="small" sx={{ borderRadius: '2px', bgcolor: `${color}26`, color, border: `1px solid ${color}44` }} />;
}

const filterControlSx = {
  minHeight: 44,
  '& .MuiOutlinedInput-root': { minHeight: 44 },
};

const LeadsPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = searchParams.get('tab') === 'enrollments' ? 1 : 0;
  const [leads, setLeads] = useState<ContactLead[]>([]);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [contactLoading, setContactLoading] = useState(true);
  const [enrollLoading, setEnrollLoading] = useState(false);
  const [contactError, setContactError] = useState('');
  const [enrollError, setEnrollError] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [enrollStatusFilter, setEnrollStatusFilter] = useState('');
  const [keywordInput, setKeywordInput] = useState('');
  const [keyword, setKeyword] = useState('');
  const [enrollKeywordInput, setEnrollKeywordInput] = useState('');
  const [enrollKeyword, setEnrollKeyword] = useState('');
  const [leadPage, setLeadPage] = useState(1);
  const [enrollmentPage, setEnrollmentPage] = useState(1);
  const [leadsTotal, setLeadsTotal] = useState<number | null>(null);
  const [enrollmentsTotal, setEnrollmentsTotal] = useState<number | null>(null);
  const [leadTotalPages, setLeadTotalPages] = useState(1);
  const [enrollmentTotalPages, setEnrollmentTotalPages] = useState(1);
  const [detailItem, setDetailItem] = useState<ContactLead | null>(null);
  const [enrollmentDetail, setEnrollmentDetail] = useState<Enrollment | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ContactLead | null>(null);
  const [toast, setToast] = useState('');
  const [copiedKey, setCopiedKey] = useState('');

  const loadLeads = useCallback((page: number, signal: AbortSignal) => {
    setContactLoading(true);
    const params: Record<string, string | number> = { page, pageSize: 20 };
    if (statusFilter) params.status = statusFilter;
    if (keyword) params.keyword = keyword;
    apiClient.get<PaginatedData<ContactLead>>('/admin/leads/contact', { params, signal })
      .then((res) => {
        if (signal.aborted) return;
        setLeads(res.items || []);
        setLeadsTotal(res.pagination?.total ?? (res.items?.length || 0));
        setLeadTotalPages(res.pagination?.totalPages || 1);
        setContactError('');
      })
      .catch((err) => { if (!signal.aborted) { setLeads([]); setContactError(getFriendlyErrorMessage(err, '加载失败')); } })
      .finally(() => { if (!signal.aborted) setContactLoading(false); });
  }, [keyword, statusFilter]);

  const loadEnrollments = useCallback((page: number, signal: AbortSignal) => {
    setEnrollLoading(true);
    const params: Record<string, string | number> = { page, pageSize: 20 };
    if (enrollStatusFilter) params.status = enrollStatusFilter;
    if (enrollKeyword) params.keyword = enrollKeyword;
    apiClient.get<PaginatedData<Enrollment>>('/admin/leads/workshop-enrollments', { params, signal })
      .then((res) => {
        if (signal.aborted) return;
        setEnrollments(res.items || []);
        setEnrollmentsTotal(res.pagination?.total ?? (res.items?.length || 0));
        setEnrollmentTotalPages(res.pagination?.totalPages || 1);
        setEnrollError('');
      })
      .catch((err) => { if (!signal.aborted) { setEnrollments([]); setEnrollError(getFriendlyErrorMessage(err, '加载失败')); } })
      .finally(() => { if (!signal.aborted) setEnrollLoading(false); });
  }, [enrollKeyword, enrollStatusFilter]);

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
    const timer = setTimeout(() => {
      const next = enrollKeywordInput.trim();
      if (next !== enrollKeyword) {
        setEnrollKeyword(next);
        setEnrollmentPage(1);
      }
    }, 400);
    return () => clearTimeout(timer);
  }, [enrollKeywordInput, enrollKeyword]);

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

  const handleTabChange = (value: number) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set('tab', value === 1 ? 'enrollments' : 'contact');
      return next;
    });
  };

  const handleSearch = () => {
    if (tab === 0) {
      const next = keywordInput.trim();
      setLeadPage(1);
      if (next === keyword) {
        const controller = new AbortController();
        loadLeads(1, controller.signal);
      } else {
        setKeyword(next);
      }
    } else {
      const next = enrollKeywordInput.trim();
      setEnrollmentPage(1);
      if (next === enrollKeyword) {
        const controller = new AbortController();
        loadEnrollments(1, controller.signal);
      } else {
        setEnrollKeyword(next);
      }
    }
  };

  const handleUpdateStatus = async (id: string, status: string) => {
    try {
      await apiClient.patch(`/admin/leads/contact/${id}/status`, { status });
      setLeads((prev) => prev.map((lead) => lead.id === id ? { ...lead, status } : lead));
      setDetailItem((prev) => prev?.id === id ? { ...prev, status } : prev);
    } catch (err: unknown) {
      setContactError(getFriendlyErrorMessage(err, '更新失败'));
    }
  };

  const handleEnrollmentStatus = async (id: string, status: string) => {
    try {
      await updateEnrollmentStatus(id, status);
      setEnrollments((prev) => prev.map((item) => item.id === id ? { ...item, status } : item));
      setEnrollmentDetail((prev) => prev?.id === id ? { ...prev, status } : prev);
    } catch (err: unknown) {
      setEnrollError(getFriendlyErrorMessage(err, '报名状态更新失败'));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await apiClient.delete(`/admin/leads/contact/${deleteTarget.id}`);
      setLeads((prev) => prev.filter((lead) => lead.id !== deleteTarget.id));
      setDeleteTarget(null);
    } catch (err: unknown) {
      setContactError(getFriendlyErrorMessage(err, '删除失败'));
    }
  };

  const viewLead = (lead: ContactLead) => {
    setDetailItem(lead);
    if (lead.status === 'new') void handleUpdateStatus(lead.id, 'read');
  };

  const copyValue = async (value: string, label: string, key: string) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const input = document.createElement('textarea');
      input.value = value;
      input.style.position = 'fixed';
      input.style.opacity = '0';
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
    }
    setToast(`已复制${label}`);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((prev) => (prev === key ? '' : prev)), 2000);
  };

  const renderContactRow = (label: string, value: string | null | undefined, kind: 'text' | 'phone' | 'email') => {
    if (!value) {
      return (
        <Box>
          <Typography variant="body2" color="text.secondary">{label}</Typography>
          <Typography sx={{ overflowWrap: 'anywhere' }}>-</Typography>
        </Box>
      );
    }
    const icon = copiedKey === value ? <Check fontSize="small" /> : <ContentCopy fontSize="small" />;
    return (
      <Box>
        <Typography variant="body2" color="text.secondary">{label}</Typography>
        <Stack direction="row" alignItems="center" gap={0.5} sx={{ mt: 0.5 }}>
          <Typography component="span" sx={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>{value}</Typography>
          {kind === 'phone' && (
            <IconButton component="a" href={`tel:${value}`} aria-label={`拨打${label}`} size="small" sx={{ minWidth: 44, minHeight: 44, color: 'text.secondary' }}>
              <Typography variant="caption" sx={{ fontWeight: 600 }}>拨打</Typography>
            </IconButton>
          )}
          {kind === 'email' && (
            <IconButton component="a" href={`mailto:${value}`} aria-label="发送邮件" size="small" sx={{ minWidth: 44, minHeight: 44, color: 'text.secondary' }}>
              <Email fontSize="small" />
            </IconButton>
          )}
          <IconButton aria-label={`复制${label}`} onClick={() => void copyValue(value, label === '电话' ? '手机号' : label, value)} size="small" sx={{ minWidth: 44, minHeight: 44, color: copiedKey === value ? 'success.main' : 'text.secondary' }}>
            {icon}
          </IconButton>
        </Stack>
      </Box>
    );
  };

  const loading = tab === 0 ? contactLoading : enrollLoading;
  const currentError = tab === 0 ? contactError : enrollError;
  const setCurrentError = tab === 0 ? setContactError : setEnrollError;
  const keywordValue = tab === 0 ? keywordInput : enrollKeywordInput;
  const setKeywordValue = tab === 0 ? setKeywordInput : setEnrollKeywordInput;

  return (
    <Container maxWidth="lg" sx={{ py: { xs: 2.5, md: 4 }, px: { xs: 2, md: 3 } }}>
      {currentError && <Alert severity="error" sx={{ mb: 3 }} onClose={() => setCurrentError('')}>{currentError}</Alert>}

      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ xs: 'stretch', sm: 'center' }} gap={2} sx={{ mb: 3 }}>
        <Typography variant="h4" sx={{ fontWeight: 700 }}>线索管理</Typography>
        <Button variant="outlined" startIcon={<Refresh />} sx={{ minHeight: 44 }} onClick={() => {
          const controller = new AbortController();
          if (tab === 0) loadLeads(leadPage, controller.signal); else loadEnrollments(enrollmentPage, controller.signal);
        }}>刷新</Button>
      </Stack>

      <Tabs value={tab} onChange={(_, value: number) => handleTabChange(value)} sx={{ mb: 3, '& .MuiTab-root': { textTransform: 'none', fontWeight: 600, minHeight: 48 } }}>
        <Tab label={leadsTotal !== null ? `联系线索 (${leadsTotal})` : '联系线索'} />
        <Tab label={enrollmentsTotal !== null ? `研学报名 (${enrollmentsTotal})` : '研学报名'} />
      </Tabs>

      <Stack direction={{ xs: 'column', sm: 'row' }} gap={1.5} sx={{ mb: 3 }}>
        <TextField
          label={tab === 0 ? '搜索姓名/邮箱/内容' : '搜索姓名/电话/微信/邮箱/研学'}
          value={keywordValue}
          onChange={(event) => setKeywordValue(event.target.value)}
          onKeyDown={(event) => { if (event.key === 'Enter') handleSearch(); }}
          fullWidth
          sx={filterControlSx}
          slotProps={{
            input: {
              endAdornment: keywordValue ? (
                <InputAdornment position="end">
                  <IconButton aria-label="清空搜索" onClick={() => {
                    setKeywordValue('');
                    if (tab === 0) { setKeyword(''); setLeadPage(1); } else { setEnrollKeyword(''); setEnrollmentPage(1); }
                  }} sx={{ width: 36, height: 36 }}>
                    <Clear fontSize="small" />
                  </IconButton>
                </InputAdornment>
              ) : undefined,
            },
          }}
        />
        <FormControl sx={{ minWidth: { sm: 140 }, ...filterControlSx }}>
          <InputLabel>状态</InputLabel>
          {tab === 0 ? (
            <Select value={statusFilter} label="状态" onChange={(event) => { setStatusFilter(event.target.value); setLeadPage(1); }}>
              <MenuItem value="">全部</MenuItem>
              {Object.entries(leadStatusMap).map(([value, label]) => <MenuItem key={value} value={value}>{label}</MenuItem>)}
            </Select>
          ) : (
            <Select value={enrollStatusFilter} label="状态" onChange={(event) => { setEnrollStatusFilter(event.target.value); setEnrollmentPage(1); }}>
              <MenuItem value="">全部</MenuItem>
              {Object.entries(enrollmentStatusFilterLabels).map(([value, label]) => <MenuItem key={value} value={value}>{label}</MenuItem>)}
            </Select>
          )}
        </FormControl>
        <Button variant="outlined" onClick={handleSearch} sx={{ minHeight: 44, minWidth: { sm: 88 } }}>搜索</Button>
      </Stack>

      {loading ? <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}><CircularProgress sx={{ color: 'primary.main' }} /></Box> : tab === 0 ? (
        <>
          <Box sx={{ display: { xs: 'grid', md: 'none' }, gap: 1.5 }}>
            {leads.map((lead) => (
              <Box key={lead.id} sx={{ p: 2, bgcolor: '#111', border: '1px solid #222', borderRadius: 1 }}>
                <Stack direction="row" justifyContent="space-between" alignItems="flex-start" gap={2}>
                  <Box sx={{ minWidth: 0 }}><Typography sx={{ fontWeight: 600 }}>{lead.name}</Typography><Typography variant="caption" sx={{ color: 'text.secondary', overflowWrap: 'anywhere' }}>{lead.email}</Typography></Box>
                  <StatusChip status={lead.status} labelMap={leadStatusMap} />
                </Stack>
                <Typography variant="body2" sx={{ mt: 1.5, color: 'text.secondary', whiteSpace: 'pre-wrap', display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{lead.message}</Typography>
                <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mt: 1.5 }}><Typography variant="caption" sx={{ color: '#666' }}>{new Date(lead.createdAt).toLocaleDateString('zh-CN')}</Typography><Stack direction="row"><Button size="small" variant="text" onClick={() => viewLead(lead)} sx={{ minHeight: 44 }}>查看</Button><Button size="small" variant="text" color="error" onClick={() => setDeleteTarget(lead)} sx={{ minHeight: 44, color: '#E08E86', '&:hover': { color: '#D97C74', bgcolor: 'rgba(224,142,134,0.08)' } }}>删除</Button></Stack></Stack>
              </Box>
            ))}
            {leads.length === 0 && <Typography sx={{ py: 5, textAlign: 'center', color: 'text.secondary' }}>暂无联系线索</Typography>}
          </Box>
          <TableContainer component={Paper} sx={{ display: { xs: 'none', md: 'block' }, bgcolor: '#111', border: '1px solid #222', overflowX: 'auto' }}>
            <Table>
              <TableHead><TableRow>{['姓名', '邮箱', '内容', '来源', '状态', '时间', '操作'].map((label) => <TableCell key={label} sx={{ color: 'text.secondary' }}>{label}</TableCell>)}</TableRow></TableHead>
              <TableBody>{leads.map((lead) => <TableRow key={lead.id} sx={{ '&:hover': { bgcolor: 'rgba(255,255,255,0.03)' } }}>
                <TableCell>{lead.name}</TableCell><TableCell sx={{ fontFamily: 'monospace', fontSize: '0.85rem', overflowWrap: 'anywhere' }}>{lead.email}</TableCell>
                <TableCell sx={{ maxWidth: 300, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', cursor: 'pointer' }} onClick={() => viewLead(lead)}>{lead.message}</TableCell>
                <TableCell>{lead.sourcePage || '-'}</TableCell><TableCell><StatusChip status={lead.status} labelMap={leadStatusMap} /></TableCell>
                <TableCell sx={{ color: 'text.secondary' }}>{new Date(lead.createdAt).toLocaleDateString('zh-CN')}</TableCell>
                <TableCell><Button size="small" variant="text" onClick={() => viewLead(lead)}>查看</Button><Button size="small" variant="text" color="error" onClick={() => setDeleteTarget(lead)} sx={{ color: '#E08E86', '&:hover': { color: '#D97C74', bgcolor: 'rgba(224,142,134,0.08)' } }}>删除</Button></TableCell>
              </TableRow>)}{leads.length === 0 && <TableRow><TableCell colSpan={7} sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>暂无联系线索</TableCell></TableRow>}</TableBody>
            </Table>
          </TableContainer>
          <Stack alignItems="center" sx={{ mt: 3 }}><Pagination count={leadTotalPages} page={leadPage} onChange={(_, value) => setLeadPage(value)} /></Stack>
        </>
      ) : (
        <>
          <Box sx={{ display: { xs: 'grid', md: 'none' }, gap: 1.5 }}>
            {enrollments.map((item) => <Box key={item.id} sx={{ p: 2, bgcolor: '#111', border: '1px solid #222', borderRadius: 1 }}>
              <Stack direction="row" justifyContent="space-between" alignItems="flex-start" gap={2}><Box><Typography sx={{ fontWeight: 600 }}>{item.name}</Typography><Typography variant="body2" sx={{ color: 'text.secondary' }}>{item.phone}</Typography></Box><StatusChip status={item.status} labelMap={enrollmentStatusMap} /></Stack>
              <Typography variant="body2" sx={{ mt: 1, color: 'text.secondary', overflowWrap: 'anywhere' }}>{item.email || '未填写邮箱'} · {item.wechat || '未填写微信'}</Typography>
              {item.message && <Typography variant="body2" sx={{ mt: 1, color: '#aaa', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{item.message}</Typography>}
              <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mt: 1.5 }}><Typography variant="caption" sx={{ color: '#666' }}>{new Date(item.createdAt).toLocaleDateString('zh-CN')}</Typography><Button size="small" onClick={() => setEnrollmentDetail(item)} sx={{ minHeight: 44 }}>查看详情</Button></Stack>
            </Box>)}
            {enrollments.length === 0 && <Typography sx={{ py: 5, textAlign: 'center', color: 'text.secondary' }}>暂无研学报名</Typography>}
          </Box>
          <TableContainer component={Paper} sx={{ display: { xs: 'none', md: 'block' }, bgcolor: '#111', border: '1px solid #222', overflowX: 'auto' }}>
            <Table><TableHead><TableRow>{['姓名', '电话', '微信', '邮箱', '留言', '状态', '时间'].map((label) => <TableCell key={label} sx={{ color: 'text.secondary' }}>{label}</TableCell>)}</TableRow></TableHead>
              <TableBody>{enrollments.map((item) => <TableRow key={item.id} onClick={() => setEnrollmentDetail(item)} sx={{ cursor: 'pointer', '&:hover': { bgcolor: 'rgba(255,255,255,0.03)' } }}>
                <TableCell>{item.name}</TableCell><TableCell>{item.phone}</TableCell><TableCell>{item.wechat || '-'}</TableCell><TableCell sx={{ maxWidth: 200, overflowWrap: 'anywhere' }}>{item.email || '-'}</TableCell><TableCell>{item.message || '-'}</TableCell><TableCell><StatusChip status={item.status} labelMap={enrollmentStatusMap} /></TableCell><TableCell sx={{ color: 'text.secondary' }}>{new Date(item.createdAt).toLocaleDateString('zh-CN')}</TableCell>
              </TableRow>)}{enrollments.length === 0 && <TableRow><TableCell colSpan={7} sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>暂无研学报名</TableCell></TableRow>}</TableBody>
            </Table>
          </TableContainer>
          <Stack alignItems="center" sx={{ mt: 3 }}><Pagination count={enrollmentTotalPages} page={enrollmentPage} onChange={(_, value) => setEnrollmentPage(value)} /></Stack>
        </>
      )}

      <Dialog open={Boolean(detailItem)} onClose={() => setDetailItem(null)} maxWidth="sm" fullWidth>
        <DialogTitle>线索详情</DialogTitle><DialogContent data-lenis-prevent sx={{ maxHeight: '80vh' }}>{detailItem && <Stack spacing={2} sx={{ mt: 1 }}>
          <Box><Typography variant="body2" color="text.secondary">姓名</Typography><Typography sx={{ overflowWrap: 'anywhere' }}>{detailItem.name}</Typography></Box>
          {renderContactRow('电话', detailItem.phone, 'phone')}
          {renderContactRow('微信', detailItem.wechat, 'text')}
          {renderContactRow('邮箱', detailItem.email, 'email')}
          <Box><Typography variant="body2" color="text.secondary">来源</Typography><Typography sx={{ overflowWrap: 'anywhere' }}>{detailItem.sourcePage || '-'}</Typography></Box>
          <Box><Typography variant="body2" color="text.secondary">时间</Typography><Typography>{new Date(detailItem.createdAt).toLocaleString('zh-CN')}</Typography></Box>
          <Box><Typography variant="body2" color="text.secondary">留言内容</Typography><Typography sx={{ whiteSpace: 'pre-wrap', lineHeight: 1.8, overflowWrap: 'anywhere' }}>{detailItem.message}</Typography></Box>
          <FormControl fullWidth><InputLabel>状态</InputLabel><Select value={detailItem.status} label="状态" onChange={(event) => handleUpdateStatus(detailItem.id, event.target.value)}>{Object.entries(leadStatusMap).map(([value, label]) => <MenuItem key={value} value={value}>{label}</MenuItem>)}</Select></FormControl>
        </Stack>}</DialogContent><DialogActions><Button onClick={() => setDetailItem(null)} sx={{ minHeight: 44 }}>关闭</Button></DialogActions>
      </Dialog>

      <Dialog open={Boolean(enrollmentDetail)} onClose={() => setEnrollmentDetail(null)} maxWidth="sm" fullWidth>
        <DialogTitle>报名详情</DialogTitle><DialogContent data-lenis-prevent sx={{ maxHeight: '80vh' }}>{enrollmentDetail && <Stack spacing={2} sx={{ mt: 1 }}>
          <Box><Typography variant="body2" color="text.secondary">姓名</Typography><Typography sx={{ overflowWrap: 'anywhere' }}>{enrollmentDetail.name}</Typography></Box>
          {renderContactRow('电话', enrollmentDetail.phone, 'phone')}
          {renderContactRow('微信号', enrollmentDetail.wechat, 'text')}
          {renderContactRow('邮箱', enrollmentDetail.email, 'email')}
          <Box><Typography variant="body2" color="text.secondary">留言</Typography><Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{enrollmentDetail.message || '-'}</Typography></Box>
          <FormControl fullWidth><InputLabel>报名状态</InputLabel><Select value={enrollmentDetail.status} label="报名状态" onChange={(event) => handleEnrollmentStatus(enrollmentDetail.id, event.target.value)}>{Object.entries(enrollmentStatusMap).map(([value, label]) => <MenuItem key={value} value={value}>{label}</MenuItem>)}</Select></FormControl>
        </Stack>}</DialogContent><DialogActions><Button onClick={() => setEnrollmentDetail(null)} sx={{ minHeight: 44 }}>关闭</Button></DialogActions>
      </Dialog>
      <Dialog open={Boolean(deleteTarget)} onClose={() => setDeleteTarget(null)} maxWidth="xs" fullWidth>
        <DialogTitle>删除联系线索</DialogTitle>
        <DialogContent>
          <Typography color="text.secondary" sx={{ lineHeight: 1.7 }}>
            {`确定删除来自“${deleteTarget?.name || ''}”的联系线索？此操作不可撤销。`}
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button variant="text" onClick={() => setDeleteTarget(null)}>取消</Button>
          <Button variant="contained" onClick={handleDelete} sx={{ bgcolor: '#B85045', color: '#FFFFFF', '&:hover': { bgcolor: '#A3453B' } }}>确认删除</Button>
        </DialogActions>
      </Dialog>
      <Snackbar open={Boolean(toast)} autoHideDuration={2500} onClose={() => setToast('')} message={toast} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }} />
    </Container>
  );
};

export default LeadsPage;
