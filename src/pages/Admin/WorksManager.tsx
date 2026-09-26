import { useCallback, useEffect, useState } from 'react';
import { Box, Typography, Container, Button, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Paper, IconButton, Chip, Dialog, DialogTitle, DialogContent, DialogActions, TextField, CircularProgress, Alert, Switch, FormControlLabel, MenuItem, Select, InputLabel, FormControl, InputAdornment, Pagination, Stack } from '@mui/material';
import { Add, Edit, Delete } from '@mui/icons-material';
import apiClient from '@/api/client';
import type { GalleryWorkItem, GalleryCategory, PaginatedData } from '@/types/api';
import { getErrorMessage } from '@/utils/error';
import { titleToSlug } from '@/utils/slug';
import { checkSlug } from '@/api/gallery';
import ImageUploader from '@/components/ui/ImageUploader';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import { z } from 'zod';
import { zodFieldErrors, summarizeFieldErrors, type FieldErrors } from '@/utils/formValidation';

const workSchema = z.object({
  title: z.string().trim().min(1, '请输入作品标题'),
  slug: z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, '请输入小写英文 URL 标识'),
  summary: z.string().trim().min(1, '请输入作品摘要'),
  coverImage: z.string().trim().min(1, '请上传封面图'),
  sortOrder: z.number().int('排序必须是整数').min(0, '排序不能小于 0'),
});

interface FormData {
  title: string;
  slug: string;
  summary: string;
  description: string;
  coverImage: string;
  categoryId: string;
  isFeatured: boolean;
  isPublished: boolean;
  sortOrder: number;
}

const emptyForm: FormData = { title: '', slug: '', summary: '', description: '', coverImage: '', categoryId: '', isFeatured: false, isPublished: true, sortOrder: 0 };

const WorksManager = () => {
  const [works, setWorks] = useState<GalleryWorkItem[]>([]);
  const [categories, setCategories] = useState<GalleryCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editItem, setEditItem] = useState<GalleryWorkItem | null>(null);
  const [formData, setFormData] = useState<FormData>(emptyForm);
  const [saving, setSaving] = useState(false);
  // slug 自动化状态：是否被用户手动编辑过、查重中、查重结果提示
  const [slugTouched, setSlugTouched] = useState(false);
  const [slugChecking, setSlugChecking] = useState(false);
  const [slugHint, setSlugHint] = useState<{ type: 'available' | 'conflict' | 'error'; text: string } | null>(null);
  const [formErrors, setFormErrors] = useState<FieldErrors>({});
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [deleteTarget, setDeleteTarget] = useState<GalleryWorkItem | null>(null);
  // 关键词搜索：keywordInput 为输入框原始值，keyword 为防抖后提交给接口的值
  const [keywordInput, setKeywordInput] = useState('');
  const [keyword, setKeyword] = useState('');

  const loadWorks = useCallback((pageNumber: number, signal?: AbortSignal) => {
    setLoading(true);
    setError('');
    const params: Record<string, string | number> = { page: pageNumber, pageSize: 20 };
    if (keyword) params.keyword = keyword;
    apiClient.get<PaginatedData<GalleryWorkItem>>('/admin/gallery/works', { params, signal })
      .then((res) => { if (!signal?.aborted) { setWorks(res.items || []); setTotalPages(res.pagination?.totalPages || 1); } })
      .catch((err) => { if (!signal?.aborted) { setWorks([]); setError(getErrorMessage(err, '加载失败')); } })
      .finally(() => { if (!signal?.aborted) setLoading(false); });
  }, [keyword]);

  const loadCategories = useCallback((signal?: AbortSignal) => {
    apiClient.get<GalleryCategory[]>('/admin/gallery/categories', { signal })
      .then((res) => { if (!signal?.aborted) setCategories(res || []); })
      .catch((err) => { if (!signal?.aborted) setError(getErrorMessage(err, '加载分类失败')); });
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadWorks(page, controller.signal);
    loadCategories(controller.signal);
    return () => controller.abort();
  }, [page, loadWorks, loadCategories]);

  // 关键词防抖：停顿 400ms 后提交搜索并回到第一页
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
      loadWorks(1);
    } else {
      setKeyword(next);
    }
  };

  const handleEdit = (item: GalleryWorkItem) => {
    setEditItem(item);
    setFormData({
      title: item.title, slug: item.slug, summary: item.summary,       description: item.description || '',
      coverImage: item.coverImage, categoryId: item.categoryId || '',
      isFeatured: item.isFeatured, isPublished: item.isPublished, sortOrder: item.sortOrder,
    });
    // 编辑模式：已有 slug 视为手动设置，不被标题自动覆盖
    setSlugTouched(true);
    setSlugHint(null);
    setFormErrors({});
    setDialogOpen(true);
  };

  const handleNew = () => {
    setEditItem(null);
    setFormData(emptyForm);
    // 新建模式：slug 空白，允许标题失焦时自动填充
    setSlugTouched(false);
    setSlugHint(null);
    setFormErrors({});
    setDialogOpen(true);
  };

  // 标题失焦：未手动编辑过 slug 时，自动从标题生成
  const handleTitleBlur = async () => {
    if (slugTouched) return;
    const title = formData.title.trim();
    if (!title) return;
    const autoSlug = titleToSlug(title);
    if (!autoSlug || autoSlug === formData.slug) return;
    setFormData((prev) => ({ ...prev, slug: autoSlug }));
    await verifySlug(autoSlug);
  };

  // slug 失焦：实时查重，冲突自动采用建议后缀
  const handleSlugBlur = async () => {
    const slug = formData.slug.trim();
    if (!slug) { setSlugHint(null); return; }
    if (slug !== formData.slug) setFormData((prev) => ({ ...prev, slug }));
    await verifySlug(slug);
  };

  const verifySlug = async (slug: string) => {
    if (!slug) { setSlugHint(null); return; }
    setSlugChecking(true);
    setSlugHint(null);
    try {
      const result = await checkSlug(slug, editItem?.id);
      if (result.available) {
        setSlugHint({ type: 'available', text: 'URL 可用' });
      } else if (result.suggestion) {
        // 冲突：自动采用建议，并标记为未手动编辑（允许后续标题再覆盖）
        setFormData((prev) => ({ ...prev, slug: result.suggestion }));
        setSlugTouched(false);
        setSlugHint({ type: 'conflict', text: `原 slug 已存在，已自动改为 ${result.suggestion}` });
      } else {
        setSlugHint({ type: 'error', text: 'slug 已存在且无可用建议' });
      }
    } catch (err: unknown) {
      setSlugHint({ type: 'error', text: getErrorMessage(err, '校验失败，请提交时确认唯一性') });
    } finally {
      setSlugChecking(false);
    }
  };

  const handleSave = async () => {
    const result = workSchema.safeParse(formData);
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
      const payload: Record<string, unknown> = { ...formData };
      if (!payload.categoryId) payload.categoryId = null;
      if (editItem) {
        await apiClient.patch(`/admin/gallery/works/${editItem.id}`, payload);
      } else {
        await apiClient.post('/admin/gallery/works', payload);
      }
      setDialogOpen(false);
      loadWorks(page);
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
      await apiClient.delete(`/admin/gallery/works/${deleteTarget.id}`);
      setDeleteTarget(null);
      loadWorks(page);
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
        <Typography variant="h4" sx={{ fontWeight: 700 }}>作品管理</Typography>
        <Button
          variant="contained"
          startIcon={<Add />}
          onClick={handleNew}
        >
          新增作品
        </Button>
        <Stack direction="row" spacing={1.5} alignItems="center" sx={{ ml: 'auto', width: { xs: '100%', sm: 'auto' } }}>
          <TextField
            label="搜索标题/摘要"
            value={keywordInput}
            onChange={(event) => setKeywordInput(event.target.value)}
            onKeyDown={(event) => { if (event.key === 'Enter') handleSearch(); }}
            size="small"
            fullWidth
            sx={{ maxWidth: { sm: 300 } }}
          />
          <Button variant="outlined" onClick={handleSearch} sx={{ whiteSpace: 'nowrap' }}>搜索</Button>
        </Stack>
      </Box>

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}><CircularProgress sx={{ color: 'primary.main' }} /></Box>
      ) : (
        <>
        <Box sx={{ display: { xs: 'grid', md: 'none' }, gap: 1.5 }}>
          {works.map((work) => <Box key={work.id} sx={{ p: 2, bgcolor: '#111', border: '1px solid #222', borderRadius: 1 }}>
            <Stack direction="row" justifyContent="space-between" alignItems="flex-start" gap={2}><Box sx={{ minWidth: 0 }}><Typography sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{work.title}</Typography><Typography variant="body2" sx={{ color: 'text.secondary' }}>{work.category?.name || '未分类'}</Typography></Box><Chip label={work.isPublished ? '已发布' : '草稿'} size="small" sx={{ color: work.isPublished ? '#4caf50' : '#888', bgcolor: work.isPublished ? 'rgba(76,175,80,0.2)' : 'rgba(255,255,255,0.1)' }} /></Stack>
            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mt: 1.5 }}><Typography variant="caption" sx={{ color: '#666' }}>排序 {work.sortOrder}{work.isFeatured ? ' · 精选' : ''}</Typography><Box><IconButton size="small" onClick={() => handleEdit(work)} aria-label={`编辑 ${work.title}`} sx={{ color: 'text.secondary' }}><Edit /></IconButton><IconButton size="small" onClick={() => setDeleteTarget(work)} aria-label={`删除 ${work.title}`} sx={{ color: '#f44336' }}><Delete /></IconButton></Box></Stack>
          </Box>)}
          {works.length === 0 && <Typography sx={{ py: 5, textAlign: 'center', color: 'text.secondary' }}>{keyword ? '未找到匹配的作品' : '暂无作品'}</Typography>}
        </Box>
        <TableContainer component={Paper} sx={{ display: { xs: 'none', md: 'block' }, bgcolor: '#111', border: '1px solid #222', overflowX: 'auto' }}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell sx={{ color: 'text.secondary' }}>标题</TableCell>
                <TableCell sx={{ color: 'text.secondary' }}>分类</TableCell>
                <TableCell sx={{ color: 'text.secondary' }}>精选</TableCell>
                <TableCell sx={{ color: 'text.secondary' }}>发布</TableCell>
                <TableCell sx={{ color: 'text.secondary' }}>排序</TableCell>
                <TableCell sx={{ color: 'text.secondary' }}>操作</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {works.map((work) => (
                <TableRow key={work.id} sx={{ '&:hover': { bgcolor: 'rgba(255,255,255,0.03)' } }}>
                  <TableCell>{work.title}</TableCell>
                  <TableCell>{work.category?.name || '-'}</TableCell>
                  <TableCell>
                    {work.isFeatured ? <Chip label="精选" size="small" sx={{ bgcolor: 'rgba(224,164,88,0.1)', color: 'primary.main' }} /> : '-'}
                  </TableCell>
                  <TableCell>
                    <Chip label={work.isPublished ? '已发布' : '草稿'} size="small" sx={{
                      bgcolor: work.isPublished ? 'rgba(76,175,80,0.2)' : 'rgba(255,255,255,0.1)',
                      color: work.isPublished ? '#4caf50' : '#888',
                    }} />
                  </TableCell>
                  <TableCell>{work.sortOrder}</TableCell>
                  <TableCell>
                    <IconButton size="small" onClick={() => handleEdit(work)} sx={{ color: 'text.secondary' }}><Edit /></IconButton>
          <IconButton size="small" onClick={() => setDeleteTarget(work)} sx={{ color: '#f44336' }} aria-label={`删除 ${work.title}`}><Delete /></IconButton>
                  </TableCell>
                </TableRow>
              ))}
              {works.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} sx={{ py: 5, textAlign: 'center', color: 'text.secondary' }}>
                    {keyword ? '未找到匹配的作品' : '暂无作品'}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
        </>
      )}

      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="sm" fullWidth >
        <DialogTitle>{editItem ? '编辑作品' : '新增作品'}</DialogTitle>
        <DialogContent data-lenis-prevent sx={{ maxHeight: '80vh', overflowY: 'auto' }}>
          <TextField
            label="标题"
            error={!!formErrors.title}
            helperText={formErrors.title || (!slugTouched && formData.title ? '失焦后将自动生成 URL 标识' : ' ')}
            value={formData.title}
            onChange={(e) => setFormData({ ...formData, title: e.target.value })}
            onBlur={handleTitleBlur}
            fullWidth
            sx={{ mb: 2, mt: 1 }}
          />
          <TextField
            label="URL标识（英文）"
            error={!!formErrors.slug}
            value={formData.slug}
            onChange={(e) => {
              setFormData({ ...formData, slug: e.target.value });
              setSlugTouched(true);
              setSlugHint(null);
            }}
            onBlur={handleSlugBlur}
            fullWidth
            sx={{ mb: 2 }}
            helperText={
              slugChecking ? '校验中…' :
              slugHint?.type === 'available' ? `✓ ${slugHint.text}` :
              slugHint?.type === 'conflict' ? `↻ ${slugHint.text}` :
              slugHint?.type === 'error' ? slugHint.text :
              formErrors.slug || 'URL 标识，英文，如 silent-ridge；留空或失焦自动从标题生成'
            }
            InputProps={{
              endAdornment: slugChecking ? (
                <InputAdornment position="end">
                  <CircularProgress size={16} sx={{ color: 'primary.main' }} />
                </InputAdornment>
              ) : null,
            }}
          />
          <TextField label="摘要" value={formData.summary} onChange={(e) => setFormData({ ...formData, summary: e.target.value })} fullWidth sx={{ mb: 2 }} error={!!formErrors.summary} helperText={formErrors.summary || ' '} />
          <TextField label="描述" value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} fullWidth multiline rows={3} sx={{ mb: 2 }} />
          <Box sx={{ mb: 2 }}>
            <ImageUploader
              value={formData.coverImage}
              onChange={(url) => setFormData({ ...formData, coverImage: url })}
              label="封面图"
              aspectRatio={4 / 3}
            />
            {formErrors.coverImage && <Typography variant="caption" sx={{ color: 'error.main', display: 'block', mt: 0.5 }}>{formErrors.coverImage}</Typography>}
          </Box>
          <FormControl fullWidth sx={{ mb: 2 }}>
            <InputLabel>分类</InputLabel>
            <Select
              value={formData.categoryId}
              label="分类"
              onChange={(e) => setFormData({ ...formData, categoryId: e.target.value })}
            >
              <MenuItem value="">无分类</MenuItem>
              {categories.map((cat) => (
                <MenuItem key={cat.id} value={cat.id} sx={{ fontWeight: 600 }}>
                  {cat.name}
                </MenuItem>
              ))}
              {categories.flatMap((cat) =>
                (cat.children || []).map((child) => (
                  <MenuItem key={child.id} value={child.id} sx={{ pl: 4 }}>
                    {'  '}{child.name}
                  </MenuItem>
                ))
              )}
            </Select>
          </FormControl>
          <TextField label="排序" type="number" value={formData.sortOrder} onChange={(e) => setFormData({ ...formData, sortOrder: parseInt(e.target.value) || 0 })} fullWidth sx={{ mb: 2 }} error={!!formErrors.sortOrder} helperText={formErrors.sortOrder || ' '} />
          <Box sx={{ display: 'flex', gap: 4 }}>
            <FormControlLabel
              control={<Switch checked={formData.isFeatured} onChange={(e) => setFormData({ ...formData, isFeatured: e.target.checked })} sx={{ '& .MuiSwitch-switchBase.Mui-checked': { color: 'primary.main' }, '& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track': { bgcolor: 'primary.main' } }} />}
              label="精选"
            />
            <FormControlLabel
              control={<Switch checked={formData.isPublished} onChange={(e) => setFormData({ ...formData, isPublished: e.target.checked })} sx={{ '& .MuiSwitch-switchBase.Mui-checked': { color: 'primary.main' }, '& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track': { bgcolor: 'primary.main' } }} />}
              label="发布"
            />
          </Box>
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
        title="删除作品"
        description={`确定删除“${deleteTarget?.title || ''}”？此操作不可撤销。`}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </Container>
  );
};

export default WorksManager;
