import { useCallback, useEffect, useState } from 'react';
import { Box, Typography, Container, Button, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Paper, IconButton, Chip, Dialog, DialogTitle, DialogContent, DialogActions, TextField, CircularProgress, Alert, Switch, FormControlLabel, Pagination, Stack } from '@mui/material';
import { Add, Edit, Delete } from '@mui/icons-material';
import apiClient from '@/api/client';
import type { VideoItem, PaginatedData } from '@/types/api';
import { getErrorMessage } from '@/utils/error';
import ImageUploader from '@/components/ui/ImageUploader';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import { z } from 'zod';
import { zodFieldErrors, summarizeFieldErrors, type FieldErrors } from '@/utils/formValidation';

const videoSchema = z.object({
  title: z.string().trim().min(1, '请输入视频标题'),
  slug: z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, '请输入小写英文 URL 标识'),
  videoUrl: z.string().trim().url('请输入有效的视频链接').refine((value) => /^https?:\/\//i.test(value), '视频链接必须使用 http 或 https'),
  durationSeconds: z.number().int('时长必须是整数').min(0, '时长不能小于 0'),
  sortOrder: z.number().int('排序必须是整数').min(0, '排序不能小于 0'),
});

interface FormData {
  title: string;
  slug: string;
  description: string;
  videoUrl: string;
  coverImage: string;
  category: string;
  durationSeconds: number;
  isPublished: boolean;
  sortOrder: number;
}

const emptyForm: FormData = { title: '', slug: '', description: '', videoUrl: '', coverImage: '', category: '', durationSeconds: 0, isPublished: true, sortOrder: 0 };

const VideosManager = () => {
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editItem, setEditItem] = useState<VideoItem | null>(null);
  const [formData, setFormData] = useState<FormData>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [formErrors, setFormErrors] = useState<FieldErrors>({});
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [deleteTarget, setDeleteTarget] = useState<VideoItem | null>(null);

  const loadVideos = useCallback((pageNumber: number, signal?: AbortSignal) => {
    setLoading(true);
    setError('');
    apiClient.get<PaginatedData<VideoItem>>('/admin/videos', { params: { page: pageNumber, pageSize: 20 }, signal })
      .then((res) => { if (!signal?.aborted) { setVideos(res.items || []); setTotalPages(res.pagination?.totalPages || 1); } })
      .catch((err) => { if (!signal?.aborted) { setVideos([]); setError(getErrorMessage(err, '加载失败')); } })
      .finally(() => { if (!signal?.aborted) setLoading(false); });
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadVideos(page, controller.signal);
    return () => controller.abort();
  }, [page, loadVideos]);

  const handleEdit = (item: VideoItem) => {
    setEditItem(item);
    setFormData({
      title: item.title, slug: item.slug, description: item.description, videoUrl: item.videoUrl,
      coverImage: item.coverImage, category: item.category, durationSeconds: item.durationSeconds,
      isPublished: item.isPublished, sortOrder: item.sortOrder,
    });
    setDialogOpen(true);
    setFormErrors({});
  };

  const handleNew = () => {
    setEditItem(null);
    setFormData(emptyForm);
    setDialogOpen(true);
    setFormErrors({});
  };

  const handleSave = async () => {
    const result = videoSchema.safeParse(formData);
    if (!result.success) {
      const errors = zodFieldErrors(result.error);
      setFormErrors(errors);
      setError(summarizeFieldErrors(errors));
      return;
    }
    setSaving(true);
    setError('');
    setFormErrors({});
    try {
      const payload = { ...formData, platform: 'bilibili' };
      if (editItem) {
        await apiClient.patch(`/admin/videos/${editItem.id}`, payload);
      } else {
        await apiClient.post('/admin/videos', payload);
      }
      setDialogOpen(false);
      loadVideos(page);
    } catch (err: unknown) {
      setError(getErrorMessage(err, '保存失败'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setError('');
    try {
      await apiClient.delete(`/admin/videos/${deleteTarget.id}`);
      setDeleteTarget(null);
      loadVideos(page);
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
        <Typography variant="h4" sx={{ fontWeight: 700 }}>视频管理</Typography>
        <Button
          variant="contained"
          startIcon={<Add />}
          onClick={handleNew}
        >
          新增视频
        </Button>
      </Box>

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}><CircularProgress sx={{ color: 'primary.main' }} /></Box>
      ) : (
        <>
        <Box sx={{ display: { xs: 'grid', md: 'none' }, gap: 1.5 }}>
          {videos.map((video) => <Box key={video.id} sx={{ p: 2, bgcolor: '#111', border: '1px solid #222', borderRadius: 1 }}>
            <Stack direction="row" justifyContent="space-between" alignItems="flex-start" gap={2}><Box sx={{ minWidth: 0 }}><Typography sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{video.title}</Typography><Typography variant="body2" sx={{ color: 'text.secondary' }}>{video.category || '未分类'} · {video.durationText || '未设置时长'}</Typography></Box><Chip label={video.isPublished ? '已发布' : '草稿'} size="small" sx={{ color: video.isPublished ? '#4caf50' : '#888', bgcolor: video.isPublished ? 'rgba(76,175,80,0.2)' : 'rgba(255,255,255,0.1)' }} /></Stack>
            <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 1 }}><IconButton size="small" onClick={() => handleEdit(video)} aria-label={`编辑 ${video.title}`} sx={{ color: 'text.secondary' }}><Edit /></IconButton><IconButton size="small" onClick={() => setDeleteTarget(video)} aria-label={`删除 ${video.title}`} sx={{ color: '#f44336' }}><Delete /></IconButton></Box>
          </Box>)}
          {videos.length === 0 && <Typography sx={{ py: 5, textAlign: 'center', color: 'text.secondary' }}>暂无视频</Typography>}
        </Box>
        <TableContainer component={Paper} sx={{ display: { xs: 'none', md: 'block' }, bgcolor: '#111', border: '1px solid #222', overflowX: 'auto' }}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell sx={{ color: 'text.secondary' }}>标题</TableCell>
                <TableCell sx={{ color: 'text.secondary' }}>分类</TableCell>
                <TableCell sx={{ color: 'text.secondary' }}>时长</TableCell>
                <TableCell sx={{ color: 'text.secondary' }}>发布</TableCell>
                <TableCell sx={{ color: 'text.secondary' }}>操作</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {videos.map((video) => (
                <TableRow key={video.id} sx={{ '&:hover': { bgcolor: 'rgba(255,255,255,0.03)' } }}>
                  <TableCell>{video.title}</TableCell>
                  <TableCell>{video.category}</TableCell>
                  <TableCell>{video.durationText}</TableCell>
                  <TableCell>
                    <Chip label={video.isPublished ? '已发布' : '草稿'} size="small" sx={{
                      bgcolor: video.isPublished ? 'rgba(76,175,80,0.2)' : 'rgba(255,255,255,0.1)',
                      color: video.isPublished ? '#4caf50' : '#888',
                    }} />
                  </TableCell>
                  <TableCell>
                    <IconButton size="small" onClick={() => handleEdit(video)} sx={{ color: 'text.secondary' }}><Edit /></IconButton>
                    <IconButton size="small" onClick={() => setDeleteTarget(video)} sx={{ color: '#f44336' }} aria-label={`删除 ${video.title}`}><Delete /></IconButton>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
        </>
      )}

      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="sm" fullWidth >
        <DialogTitle>{editItem ? '编辑视频' : '新增视频'}</DialogTitle>
        <DialogContent data-lenis-prevent sx={{ maxHeight: '80vh', overflowY: 'auto' }}>
          <TextField label="标题" value={formData.title} onChange={(e) => setFormData({ ...formData, title: e.target.value })} fullWidth sx={{ mb: 2, mt: 1 }} error={!!formErrors.title} helperText={formErrors.title || ' '} />
          <TextField label="URL标识（英文）" value={formData.slug} onChange={(e) => setFormData({ ...formData, slug: e.target.value })} fullWidth sx={{ mb: 2 }} error={!!formErrors.slug} helperText={formErrors.slug || 'URL标识，英文，如 photo-basic'} />
          <TextField label="描述" value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} fullWidth multiline rows={2} sx={{ mb: 2 }} />
          <TextField label="视频链接" value={formData.videoUrl} onChange={(e) => setFormData({ ...formData, videoUrl: e.target.value })} fullWidth sx={{ mb: 2 }} error={!!formErrors.videoUrl} helperText={formErrors.videoUrl || '支持 http/https 链接'} />
          <Box sx={{ mb: 2 }}>
            <ImageUploader
              value={formData.coverImage}
              onChange={(url) => setFormData({ ...formData, coverImage: url })}
              label="封面图"
              aspectRatio={16 / 9}
            />
          </Box>
          <TextField label="分类" value={formData.category} onChange={(e) => setFormData({ ...formData, category: e.target.value })} fullWidth sx={{ mb: 2 }} />
          <TextField label="时长(秒)" type="number" value={formData.durationSeconds} onChange={(e) => setFormData({ ...formData, durationSeconds: parseInt(e.target.value) || 0 })} fullWidth sx={{ mb: 2 }} error={!!formErrors.durationSeconds} helperText={formErrors.durationSeconds || ' '} />
          <TextField label="排序" type="number" value={formData.sortOrder} onChange={(e) => setFormData({ ...formData, sortOrder: parseInt(e.target.value) || 0 })} fullWidth sx={{ mb: 2 }} error={!!formErrors.sortOrder} helperText={formErrors.sortOrder || ' '} />
          <FormControlLabel
            control={<Switch checked={formData.isPublished} onChange={(e) => setFormData({ ...formData, isPublished: e.target.checked })} sx={{ '& .MuiSwitch-switchBase.Mui-checked': { color: 'primary.main' }, '& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track': { bgcolor: 'primary.main' } }} />}
            label="发布"
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)}>取消</Button>
          <Button onClick={handleSave} disabled={saving} sx={{ color: 'primary.main' }}>{saving ? '保存中...' : '保存'}</Button>
        </DialogActions>
      </Dialog>
      <Stack alignItems="center" sx={{ mt: 3 }}>
        <Pagination count={totalPages} page={page} onChange={(_, value) => setPage(value)} />
      </Stack>
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="删除视频"
        description={`确定删除“${deleteTarget?.title || ''}”？此操作不可撤销。`}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </Container>
  );
};

export default VideosManager;
