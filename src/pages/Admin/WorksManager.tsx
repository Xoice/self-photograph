import { useCallback, useEffect, useRef, useState } from 'react';
import { Box, Typography, Container, Button, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Paper, IconButton, Chip, Dialog, DialogTitle, DialogContent, DialogActions, TextField, CircularProgress, Alert, Switch, FormControlLabel, MenuItem, Select, InputLabel, FormControl, InputAdornment, Pagination, Stack, Snackbar } from '@mui/material';
import { Add, Edit, Delete, Clear } from '@mui/icons-material';
import apiClient from '@/api/client';
import type { GalleryWorkItem, GalleryCategory, PaginatedData } from '@/types/api';
import { getErrorMessage, getFriendlyErrorMessage } from '@/utils/error';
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
  shootDate: z.string().refine((val) => !val.trim() || !Number.isNaN(Date.parse(val)), '请输入有效的拍摄日期'),
  location: z.string().max(200, '拍摄地点不能超过 200 个字符'),
  cameraInfo: z.string().max(200, '相机信息不能超过 200 个字符'),
  description: z.string(),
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
  shootDate: string;
  location: string;
  cameraInfo: string;
}

const emptyForm: FormData = {
  title: '', slug: '', summary: '', description: '', coverImage: '', categoryId: '',
  isFeatured: false, isPublished: true, sortOrder: 0, shootDate: '', location: '', cameraInfo: '',
};

const FIELD_LABELS: Record<string, string> = {
  title: '标题', summary: '摘要', coverImage: '封面图', slug: 'URL 标识',
  shootDate: '拍摄日期', location: '拍摄地点', cameraInfo: '相机信息', description: '描述', sortOrder: '排序',
};

const toDateInputValue = (iso?: string | null) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
};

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
  const [formSubmitError, setFormSubmitError] = useState('');
  const [snackbar, setSnackbar] = useState<{ open: boolean; message: string; severity: 'success' | 'error' }>({ open: false, message: '', severity: 'success' });
  const [deleting, setDeleting] = useState(false);
  const fieldRefs = useRef<Record<string, HTMLDivElement | null>>({});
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

  const updateFormField = <K extends keyof FormData>(field: K, value: FormData[K]) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    setFormErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
    if (formSubmitError) setFormSubmitError('');
  };

  const focusFirstError = (errors: FieldErrors) => {
    const firstKey = Object.keys(errors)[0];
    if (!firstKey) return;
    setTimeout(() => {
      const el = fieldRefs.current[firstKey];
      if (!el) return;
      el.scrollIntoView({ block: 'center', behavior: 'smooth' });
      const input = el.querySelector<HTMLElement>('input:not([type="hidden"]), textarea, button');
      input?.focus();
    }, 50);
  };

  const handleEdit = (item: GalleryWorkItem) => {
    setEditItem(item);
    setFormData({
      title: item.title, slug: item.slug, summary: item.summary, description: item.description || '',
      coverImage: item.coverImage, categoryId: item.categoryId || '',
      isFeatured: item.isFeatured, isPublished: item.isPublished, sortOrder: item.sortOrder,
      shootDate: toDateInputValue(item.shootDate), location: item.location || '', cameraInfo: item.cameraInfo || '',
    });
    // 编辑模式：已有 slug 视为手动设置，不被标题自动覆盖
    setSlugTouched(true);
    setSlugHint(null);
    setFormErrors({});
    setFormSubmitError('');
    setDialogOpen(true);
  };

  const handleNew = () => {
    setEditItem(null);
    setFormData(emptyForm);
    // 新建模式：slug 空白，允许标题失焦时自动填充
    setSlugTouched(false);
    setSlugHint(null);
    setFormErrors({});
    setFormSubmitError('');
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
      setFormSubmitError(summarizeFieldErrors(errors, FIELD_LABELS));
      focusFirstError(errors);
      return;
    }
    setSaving(true);
    setFormSubmitError('');
    setFormErrors({});
    try {
      const payload: Record<string, unknown> = {
        ...formData,
        title: formData.title.trim(),
        slug: formData.slug.trim(),
        summary: formData.summary.trim(),
        location: formData.location.trim(),
        cameraInfo: formData.cameraInfo.trim(),
        shootDate: formData.shootDate.trim() ? new Date(formData.shootDate).toISOString() : (editItem ? null : undefined),
      };
      if (!payload.categoryId) payload.categoryId = null;
      if (editItem) {
        await apiClient.patch(`/admin/gallery/works/${editItem.id}`, payload);
      } else {
        await apiClient.post('/admin/gallery/works', payload);
      }
      setDialogOpen(false);
      loadWorks(page);
      setSnackbar({ open: true, message: editItem ? '作品已更新' : '作品已创建', severity: 'success' });
    } catch (err: unknown) {
      const friendly = getFriendlyErrorMessage(err, '保存失败，请稍后重试');
      setFormSubmitError(friendly);
      const raw = err instanceof Error ? err.message : '';
      const haystack = `${raw} ${friendly}`;
      const nextErrors: FieldErrors = {};
      const rules: Array<[string, RegExp]> = [
        ['slug', /slug|URL\s*标识/i],
        ['title', /\btitle\b|标题/],
        ['summary', /summary|摘要/],
        ['coverImage', /coverImage|封面/],
        ['shootDate', /shootDate|拍摄日期|ISO8601/i],
        ['location', /location|拍摄地点/],
        ['cameraInfo', /cameraInfo|相机信息/],
        ['sortOrder', /sortOrder|排序/],
      ];
      for (const [field, pattern] of rules) {
        if (pattern.test(haystack)) nextErrors[field] = friendly;
      }
      if (Object.keys(nextErrors).length > 0) {
        setFormErrors(nextErrors);
        focusFirstError(nextErrors);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiClient.delete(`/admin/gallery/works/${deleteTarget.id}`);
      setDeleteTarget(null);
      loadWorks(page);
      setSnackbar({ open: true, message: '作品已删除', severity: 'success' });
    } catch (err: unknown) {
      setDeleteTarget(null);
      setSnackbar({ open: true, message: getFriendlyErrorMessage(err, '删除失败，请稍后重试'), severity: 'error' });
    } finally {
      setDeleting(false);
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
          {works.length === 0 && (
            <Stack spacing={2} alignItems="center" sx={{ py: 5 }}>
              <Typography sx={{ color: 'text.secondary' }}>{keyword ? '未找到匹配的作品' : '暂无作品'}</Typography>
              {keyword && <Button size="small" variant="outlined" onClick={() => { setKeywordInput(''); setKeyword(''); setPage(1); }}>清空搜索</Button>}
            </Stack>
          )}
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
                    <Stack spacing={2} alignItems="center">
                      <Typography color="text.secondary">{keyword ? '未找到匹配的作品' : '暂无作品'}</Typography>
                      {keyword && <Button size="small" variant="outlined" onClick={() => { setKeywordInput(''); setKeyword(''); setPage(1); }}>清空搜索</Button>}
                    </Stack>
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
          {formSubmitError && (
            <Alert severity="error" sx={{ mb: 2, mt: 1, bgcolor: 'rgba(244,67,54,0.12)' }} onClose={() => setFormSubmitError('')}>
              {formSubmitError}
            </Alert>
          )}
          <Box ref={(el: HTMLDivElement | null) => { fieldRefs.current.title = el; }}>
            <TextField
              label="标题"
              error={!!formErrors.title}
              helperText={formErrors.title || (!slugTouched && formData.title ? '失焦后将自动生成 URL 标识' : ' ')}
              value={formData.title}
              onChange={(e) => updateFormField('title', e.target.value)}
              onBlur={handleTitleBlur}
              fullWidth
              sx={{ mb: 2, mt: 1 }}
            />
          </Box>
          <Box ref={(el: HTMLDivElement | null) => { fieldRefs.current.slug = el; }}>
            <TextField
              label="URL标识（英文）"
              error={!!formErrors.slug}
              value={formData.slug}
              onChange={(e) => {
                updateFormField('slug', e.target.value);
                setSlugTouched(true);
                setSlugHint(null);
              }}
              onBlur={handleSlugBlur}
              fullWidth
              sx={{ mb: 2 }}
              helperText={
                formErrors.slug ||
                (slugChecking ? '校验中…' :
                slugHint?.type === 'available' ? `✓ ${slugHint.text}` :
                slugHint?.type === 'conflict' ? `↻ ${slugHint.text}` :
                slugHint?.type === 'error' ? slugHint.text :
                'URL 标识，英文，如 silent-ridge；留空或失焦自动从标题生成')
              }
              InputProps={{
                endAdornment: slugChecking ? (
                  <InputAdornment position="end">
                    <CircularProgress size={16} sx={{ color: 'primary.main' }} />
                  </InputAdornment>
                ) : null,
              }}
            />
          </Box>
          <Box ref={(el: HTMLDivElement | null) => { fieldRefs.current.summary = el; }}>
            <TextField label="摘要" value={formData.summary} onChange={(e) => updateFormField('summary', e.target.value)} fullWidth sx={{ mb: 2 }} error={!!formErrors.summary} helperText={formErrors.summary || ' '} />
          </Box>
          <Box ref={(el: HTMLDivElement | null) => { fieldRefs.current.description = el; }}>
            <TextField label="描述" value={formData.description} onChange={(e) => updateFormField('description', e.target.value)} fullWidth multiline rows={3} sx={{ mb: 2 }} error={!!formErrors.description} helperText={formErrors.description || ' '} />
          </Box>
          <Box sx={{ mb: 2 }} ref={(el: HTMLDivElement | null) => { fieldRefs.current.coverImage = el; }}>
            <ImageUploader
              value={formData.coverImage}
              onChange={(url) => updateFormField('coverImage', url)}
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
              onChange={(e) => updateFormField('categoryId', e.target.value)}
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
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <Box sx={{ flex: 1 }} ref={(el: HTMLDivElement | null) => { fieldRefs.current.shootDate = el; }}>
              <TextField
                label="拍摄日期"
                type="date"
                value={formData.shootDate}
                onChange={(e) => updateFormField('shootDate', e.target.value)}
                InputLabelProps={{ shrink: true }}
                fullWidth
                sx={{ mb: 2 }}
                error={!!formErrors.shootDate}
                helperText={formErrors.shootDate || ' '}
              />
            </Box>
            <Box sx={{ flex: 1 }} ref={(el: HTMLDivElement | null) => { fieldRefs.current.location = el; }}>
              <TextField
                label="拍摄地点"
                placeholder="如：肯尼亚 · 马赛马拉"
                value={formData.location}
                onChange={(e) => updateFormField('location', e.target.value)}
                fullWidth
                sx={{ mb: 2 }}
                error={!!formErrors.location}
                helperText={formErrors.location || ' '}
              />
            </Box>
          </Stack>
          <Box ref={(el: HTMLDivElement | null) => { fieldRefs.current.cameraInfo = el; }}>
            <TextField
              label="相机信息"
              placeholder="如：Sony A7M4 + 70-200mm f/2.8"
              value={formData.cameraInfo}
              onChange={(e) => updateFormField('cameraInfo', e.target.value)}
              fullWidth
              sx={{ mb: 2 }}
              error={!!formErrors.cameraInfo}
              helperText={formErrors.cameraInfo || ' '}
            />
          </Box>
          <Box ref={(el: HTMLDivElement | null) => { fieldRefs.current.sortOrder = el; }}>
            <TextField label="排序" type="number" value={formData.sortOrder} onChange={(e) => updateFormField('sortOrder', parseInt(e.target.value) || 0)} fullWidth sx={{ mb: 2 }} error={!!formErrors.sortOrder} helperText={formErrors.sortOrder || ' '} />
          </Box>
          <Box sx={{ display: 'flex', gap: 4, alignItems: 'flex-start' }}>
            <FormControlLabel
              control={<Switch checked={formData.isFeatured} onChange={(e) => updateFormField('isFeatured', e.target.checked)} sx={{ '& .MuiSwitch-switchBase.Mui-checked': { color: 'primary.main' }, '& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track': { bgcolor: 'primary.main' } }} />}
              label="精选"
            />
            <Box>
              <FormControlLabel
                control={<Switch checked={formData.isPublished} onChange={(e) => updateFormField('isPublished', e.target.checked)} sx={{ '& .MuiSwitch-switchBase.Mui-checked': { color: 'primary.main' }, '& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track': { bgcolor: 'primary.main' } }} />}
                label="发布"
              />
              <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block' }}>
                关闭发布则前台不可见
              </Typography>
            </Box>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)} disabled={saving}>取消</Button>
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
        loading={deleting}
        onClose={() => { if (!deleting) setDeleteTarget(null); }}
        onConfirm={handleDelete}
      />
      <Snackbar
        open={snackbar.open}
        autoHideDuration={snackbar.severity === 'error' ? 6000 : 3000}
        onClose={() => setSnackbar((prev) => ({ ...prev, open: false }))}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert severity={snackbar.severity} onClose={() => setSnackbar((prev) => ({ ...prev, open: false }))} sx={{ width: '100%' }}>
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Container>
  );
};

export default WorksManager;
