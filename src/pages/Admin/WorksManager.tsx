import { useCallback, useEffect, useRef, useState } from 'react';
import { Box, Typography, Container, Button, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Paper, IconButton, Chip, Dialog, DialogTitle, DialogContent, DialogActions, TextField, CircularProgress, Alert, Switch, FormControlLabel, MenuItem, Select, InputLabel, FormControl, InputAdornment, Pagination, Stack, Snackbar } from '@mui/material';
import { Add, Edit, Delete, Clear } from '@mui/icons-material';
import apiClient from '@/api/client';
import type { GalleryWorkItem, GalleryCategory, PaginatedData, AdminGalleryWorkDetail, WorkImageInput } from '@/types/api';
import { getErrorMessage, getFriendlyErrorMessage } from '@/utils/error';
import { titleToSlug } from '@/utils/slug';
import { checkSlug } from '@/api/gallery';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import MultiImageUploader, { type WorkImageDraftItem } from '@/components/ui/MultiImageUploader';
import { z } from 'zod';
import { zodFieldErrors, summarizeFieldErrors, type FieldErrors } from '@/utils/formValidation';

const workSchema = z.object({
  title: z.string().trim().min(1, '请输入作品标题'),
  slug: z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, '请输入小写英文 URL 标识'),
  summary: z.string().trim().min(1, '请输入作品摘要'),
  coverImage: z.string().trim().min(1, '请至少上传一张作品图片或封面图'),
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
  workImages: WorkImageDraftItem[];
  categoryId: string;
  isFeatured: boolean;
  isPublished: boolean;
  sortOrder: number;
  shootDate: string;
  location: string;
  cameraInfo: string;
}

const emptyForm: FormData = {
  title: '', slug: '', summary: '', description: '', coverImage: '', workImages: [], categoryId: '',
  isFeatured: false, isPublished: false, sortOrder: 0, shootDate: '', location: '', cameraInfo: '',
};

const resolveEffectiveCover = (workImages: WorkImageDraftItem[], coverImage: string) =>
  (coverImage && workImages.some((item) => item.url === coverImage))
    ? coverImage
    : (workImages[0]?.url || coverImage || '');

const getGroupLabel = (work: GalleryWorkItem) =>
  work.imageCount && work.imageCount > 1 ? `组图 · ${work.imageCount} 张` : '单图';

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
  const [sortBounds, setSortBounds] = useState<{ nextSortOrder: number; total: number } | null>(null);
  const [editItem, setEditItem] = useState<GalleryWorkItem | null>(null);
  const [loadingDetailId, setLoadingDetailId] = useState<string | null>(null);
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
  const [discardConfirmOpen, setDiscardConfirmOpen] = useState(false);
  const initialFormSnapshot = useRef<string>(JSON.stringify(emptyForm));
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

  const handleEdit = async (item: GalleryWorkItem) => {
    if (loadingDetailId) return;
    setLoadingDetailId(item.id);
    try {
      const detail = await apiClient.get<AdminGalleryWorkDetail>(`/admin/gallery/works/${item.id}`);
      const detailImages: WorkImageDraftItem[] = (detail.images || []).map((im) => ({
        url: im.url,
        isFeatured: Boolean(im.isFeatured),
        inGallery: Boolean(im.inGallery),
      }));
      const workImages = detailImages.length > 0
        ? detailImages
        : detail.coverImage
          ? [{ url: detail.coverImage, isFeatured: detail.isFeatured, inGallery: true }]
          : [];
      const initialCover = detail.coverImage && workImages.some((w) => w.url === detail.coverImage)
        ? detail.coverImage
        : '';
      const nextForm: FormData = {
        title: detail.title, slug: detail.slug, summary: detail.summary, description: detail.description || '',
        coverImage: initialCover, workImages, categoryId: detail.categoryId || '',
        isFeatured: detail.isFeatured, isPublished: detail.isPublished, sortOrder: detail.sortOrder,
        shootDate: toDateInputValue(detail.shootDate), location: detail.location || '', cameraInfo: detail.cameraInfo || '',
      };
      const editMeta: GalleryWorkItem = { ...item, ...detail };
      setEditItem(editMeta);
      setFormData(nextForm);
      initialFormSnapshot.current = JSON.stringify(nextForm);
      setSlugTouched(true);
      setSlugHint(null);
      setFormErrors({});
      setFormSubmitError('');
      setDiscardConfirmOpen(false);
      setDialogOpen(true);
    } catch (err: unknown) {
      setSnackbar({ open: true, message: getFriendlyErrorMessage(err, '加载作品详情失败，请重试'), severity: 'error' });
    } finally {
      setLoadingDetailId(null);
    }
  };

  const handleNew = () => {
    setEditItem(null);
    setFormData(emptyForm);
    initialFormSnapshot.current = JSON.stringify(emptyForm);
    setSlugTouched(false);
    setSlugHint(null);
    setFormErrors({});
    setFormSubmitError('');
    setDiscardConfirmOpen(false);
    setSortBounds(null);
    setDialogOpen(true);
    apiClient.get<{ nextSortOrder: number; total: number }>('/admin/gallery/works/next-sort-order')
      .then((res) => {
        setSortBounds(res);
        setFormData((prev) => {
          if (prev.sortOrder !== 0) return prev;
          const next = { ...prev, sortOrder: res.nextSortOrder };
          initialFormSnapshot.current = JSON.stringify(next);
          return next;
        });
      })
      .catch(() => {
        // 获取默认排序失败时沿用 0，由后端兜底排到末尾
      });
  };

  const isFormDirty = JSON.stringify(formData) !== initialFormSnapshot.current;

  const handleCloseDialog = () => {
    setDiscardConfirmOpen(false);
    setDialogOpen(false);
  };

  const requestCloseDialog = () => {
    if (saving) return;
    if (isFormDirty) {
      setDiscardConfirmOpen(true);
    } else {
      handleCloseDialog();
    }
  };

  // 标题失焦：slug 未生成且未被手动编辑过时自动填充；生成一次后不再静默覆盖
  const handleTitleBlur = async () => {
    if (slugTouched || formData.slug.trim()) return;
    const title = formData.title.trim();
    if (!title) return;
    const autoSlug = titleToSlug(title);
    if (!autoSlug) return;
    setFormData((prev) => ({ ...prev, slug: autoSlug }));
    setSlugTouched(true);
    await verifySlug(autoSlug);
  };

  const handleRegenerateSlug = async () => {
    const title = formData.title.trim();
    if (!title) return;
    const nextSlug = titleToSlug(title);
    if (!nextSlug) return;
    setFormData((prev) => ({ ...prev, slug: nextSlug }));
    setSlugTouched(true);
    setFormErrors((prev) => {
      if (!prev.slug) return prev;
      const next = { ...prev };
      delete next.slug;
      return next;
    });
    await verifySlug(nextSlug);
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
        setSlugTouched(true);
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
    const effectiveCover = resolveEffectiveCover(formData.workImages, formData.coverImage);
    const result = workSchema.safeParse({ ...formData, coverImage: effectiveCover });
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
      const imagesPayload: WorkImageInput[] = formData.workImages.map((im) => ({
        url: im.url,
        // 单图作品与旧逻辑保持一致：首页精选跟随作品总开关、固定上展墙
        isFeatured: formData.workImages.length === 1 ? formData.isFeatured : im.isFeatured,
        inGallery: formData.workImages.length === 1 ? true : (im.url === effectiveCover ? true : im.inGallery),
      }));
      const payload: Record<string, unknown> = {
        title: formData.title.trim(),
        slug: formData.slug.trim(),
        summary: formData.summary.trim(),
        description: formData.description,
        coverImage: effectiveCover,
        categoryId: formData.categoryId || null,
        isFeatured: formData.isFeatured,
        isPublished: formData.isPublished,
        location: formData.location.trim(),
        cameraInfo: formData.cameraInfo.trim(),
        shootDate: formData.shootDate.trim() ? new Date(formData.shootDate).toISOString() : (editItem ? null : undefined),
        images: imagesPayload,
      };
      // 后端仅在收到 sortOrder 时执行移动顺延，未改排序的编辑不携带该字段
      if (!editItem || formData.sortOrder !== editItem.sortOrder) {
        payload.sortOrder = formData.sortOrder;
      }
      if (editItem) {
        await apiClient.patch(`/admin/gallery/works/${editItem.id}`, payload);
      } else {
        await apiClient.post('/admin/gallery/works', payload);
      }
      initialFormSnapshot.current = JSON.stringify(formData);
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
          <Button variant="outlined" onClick={handleSearch} sx={{ whiteSpace: 'nowrap', minHeight: 40 }}>搜索</Button>
        </Stack>
      </Box>

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}><CircularProgress sx={{ color: 'primary.main' }} /></Box>
      ) : (
        <>
        <Box sx={{ display: { xs: 'grid', md: 'none' }, gap: 1.5 }}>
          {works.map((work) => <Box key={work.id} sx={{ p: 2, bgcolor: '#111', border: '1px solid #222', borderRadius: 1 }}>
            <Stack direction="row" justifyContent="space-between" alignItems="flex-start" gap={2}><Box sx={{ minWidth: 0 }}><Typography sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{work.title}</Typography><Typography variant="body2" sx={{ color: 'text.secondary' }}>{work.category?.name || '未分类'}</Typography><Typography variant="caption" sx={{ color: 'text.secondary' }}>{getGroupLabel(work)}</Typography></Box><Chip label={work.isPublished ? '已发布' : '草稿'} size="small" sx={{ borderRadius: '2px', color: work.isPublished ? '#4caf50' : '#888', bgcolor: work.isPublished ? 'rgba(76,175,80,0.2)' : 'rgba(255,255,255,0.1)' }} /></Stack>
            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mt: 1.5 }}><Typography variant="caption" sx={{ color: 'text.secondary' }}>排序 {work.sortOrder}{work.isFeatured ? ' · 精选' : ''}</Typography><Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}><IconButton size="small" onClick={() => handleEdit(work)} disabled={Boolean(loadingDetailId)} aria-label={`编辑 ${work.title}`} sx={{ minWidth: { xs: 44, md: 40 }, minHeight: { xs: 44, md: 40 }, color: 'text.secondary' }}>{loadingDetailId === work.id ? <CircularProgress size={18} /> : <Edit />}</IconButton><IconButton size="small" onClick={() => setDeleteTarget(work)} aria-label={`删除 ${work.title}`} sx={{ minWidth: { xs: 44, md: 40 }, minHeight: { xs: 44, md: 40 }, color: '#E08E86', '&:hover': { color: '#D97C74', bgcolor: 'rgba(224,142,134,0.08)' } }}><Delete /></IconButton></Box></Stack>
          </Box>)}
          {works.length === 0 && (
            <Stack spacing={2} alignItems="center" sx={{ py: 5 }}>
              <Typography sx={{ color: 'text.secondary' }}>{keyword || keywordInput.trim() ? '未找到匹配的作品' : '暂无作品'}</Typography>
              {keyword || keywordInput.trim() ? (
                <Button size="small" variant="outlined" onClick={() => { setKeywordInput(''); setKeyword(''); setPage(1); }}>清空搜索</Button>
              ) : (
                <>
                  <Typography variant="body2" sx={{ color: 'text.secondary', textAlign: 'center' }}>从第一幅作品开始，记录你的光影故事</Typography>
                  <Button variant="contained" startIcon={<Add />} onClick={handleNew}>新建第一篇作品</Button>
                </>
              )}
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
                  <TableCell>
                    <Typography variant="body2">{work.title}</Typography>
                    <Typography variant="caption" sx={{ color: 'text.secondary' }}>{getGroupLabel(work)}</Typography>
                  </TableCell>
                  <TableCell>{work.category?.name || '-'}</TableCell>
                  <TableCell>
                    {work.isFeatured ? <Chip label="精选" size="small" sx={{ borderRadius: '2px', bgcolor: 'rgba(224,164,88,0.1)', color: 'primary.main' }} /> : '-'}
                  </TableCell>
                  <TableCell>
                    <Chip label={work.isPublished ? '已发布' : '草稿'} size="small" sx={{
                      borderRadius: '2px',
                      bgcolor: work.isPublished ? 'rgba(76,175,80,0.2)' : 'rgba(255,255,255,0.1)',
                      color: work.isPublished ? '#4caf50' : '#888',
                    }} />
                  </TableCell>
                  <TableCell>{work.sortOrder}</TableCell>
                  <TableCell>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <IconButton size="small" onClick={() => handleEdit(work)} disabled={Boolean(loadingDetailId)} aria-label={`编辑 ${work.title}`} sx={{ minWidth: { xs: 44, md: 40 }, minHeight: { xs: 44, md: 40 }, color: 'text.secondary' }}>{loadingDetailId === work.id ? <CircularProgress size={18} /> : <Edit />}</IconButton>
                      <IconButton size="small" onClick={() => setDeleteTarget(work)} aria-label={`删除 ${work.title}`} sx={{ minWidth: { xs: 44, md: 40 }, minHeight: { xs: 44, md: 40 }, color: '#E08E86', '&:hover': { color: '#D97C74', bgcolor: 'rgba(224,142,134,0.08)' } }}><Delete /></IconButton>
                    </Box>
                  </TableCell>
                </TableRow>
              ))}
              {works.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} sx={{ py: 5, textAlign: 'center', color: 'text.secondary' }}>
                    <Stack spacing={2} alignItems="center">
                      <Typography color="text.secondary">{keyword || keywordInput.trim() ? '未找到匹配的作品' : '暂无作品'}</Typography>
                      {keyword || keywordInput.trim() ? (
                        <Button size="small" variant="outlined" onClick={() => { setKeywordInput(''); setKeyword(''); setPage(1); }}>清空搜索</Button>
                      ) : (
                        <>
                          <Typography variant="body2" color="text.secondary">从第一幅作品开始，记录你的光影故事</Typography>
                          <Button variant="contained" startIcon={<Add />} onClick={handleNew}>新建第一篇作品</Button>
                        </>
                      )}
                    </Stack>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
        </>
      )}

      <Dialog open={dialogOpen} onClose={requestCloseDialog} maxWidth="md" fullWidth >
        <DialogTitle>{editItem ? '编辑作品' : '新增作品'}</DialogTitle>
        <DialogContent data-lenis-prevent sx={{ maxHeight: '80vh', overflowY: 'auto' }}>
          {formSubmitError && (
            <Alert severity="error" sx={{ mb: 2, mt: 1, bgcolor: 'rgba(244,67,54,0.12)' }} onClose={() => setFormSubmitError('')}>
              {formSubmitError}
            </Alert>
          )}
          <Typography variant="subtitle2" sx={{ color: 'primary.main', fontWeight: 600, mt: 1, mb: 1.5 }}>基础信息</Typography>
          <Box ref={(el: HTMLDivElement | null) => { fieldRefs.current.title = el; }}>
            <TextField
              label="标题"
              error={!!formErrors.title}
              helperText={formErrors.title || (!slugTouched && formData.slug === '' && formData.title ? '首次失焦将自动生成 URL 标识，之后可手动调整' : ' ')}
              value={formData.title}
              onChange={(e) => updateFormField('title', e.target.value)}
              onBlur={handleTitleBlur}
              fullWidth
              sx={{ mb: 2 }}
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
              sx={{ mb: 0.5 }}
              helperText={
                formErrors.slug ||
                (slugChecking ? '校验中…' :
                slugHint?.type === 'available' ? `✓ ${slugHint.text}` :
                slugHint?.type === 'conflict' ? `↻ ${slugHint.text}` :
                slugHint?.type === 'error' ? slugHint.text :
                'URL 标识，英文，如 silent-ridge；首次根据标题生成后不再自动覆盖')
              }
              InputProps={{
                endAdornment: slugChecking ? (
                  <InputAdornment position="end">
                    <CircularProgress size={16} sx={{ color: 'primary.main' }} />
                  </InputAdornment>
                ) : null,
              }}
            />
            <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 1.5, mt: -0.5 }}>
              <Button
                size="small"
                variant="text"
                disabled={!formData.title.trim() || slugChecking}
                onClick={handleRegenerateSlug}
                sx={{ minHeight: 32, px: 1, fontSize: '0.75rem', color: 'primary.main' }}
              >
                按标题重新生成
              </Button>
            </Box>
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
          <Box ref={(el: HTMLDivElement | null) => { fieldRefs.current.summary = el; }}>
            <TextField label="摘要（必填）" value={formData.summary} onChange={(e) => updateFormField('summary', e.target.value)} fullWidth sx={{ mb: 2 }} error={!!formErrors.summary} helperText={formErrors.summary || '用于列表与搜索展示的简短介绍'} />
          </Box>
          <Box ref={(el: HTMLDivElement | null) => { fieldRefs.current.description = el; }}>
            <TextField label="描述" value={formData.description} onChange={(e) => updateFormField('description', e.target.value)} fullWidth multiline rows={3} sx={{ mb: 3 }} error={!!formErrors.description} helperText={formErrors.description || ' '} />
          </Box>

          <Typography variant="subtitle2" sx={{ color: 'primary.main', fontWeight: 600, mb: 1.5, pt: 1, borderTop: '1px solid rgba(255,255,255,0.08)' }}>拍摄信息</Typography>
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
              sx={{ mb: 3 }}
              error={!!formErrors.cameraInfo}
              helperText={formErrors.cameraInfo || ' '}
            />
          </Box>

          <Typography variant="subtitle2" sx={{ color: 'primary.main', fontWeight: 600, mb: 1.5, pt: 1, borderTop: '1px solid rgba(255,255,255,0.08)' }}>封面与组图</Typography>
          <Box sx={{ mb: 3 }} ref={(el: HTMLDivElement | null) => { fieldRefs.current.coverImage = el; }}>
            <MultiImageUploader
              items={formData.workImages}
              coverImage={formData.coverImage}
              workIsFeatured={formData.isFeatured}
              onChange={({ workImages, coverImage }) => {
                setFormData((prev) => ({ ...prev, workImages, coverImage }));
                setFormErrors((prev) => {
                  if (!prev.coverImage) return prev;
                  const next = { ...prev };
                  delete next.coverImage;
                  return next;
                });
                if (formSubmitError) setFormSubmitError('');
              }}
              error={formErrors.coverImage}
            />
          </Box>

          <Typography variant="subtitle2" sx={{ color: 'primary.main', fontWeight: 600, mb: 1.5, pt: 1, borderTop: '1px solid rgba(255,255,255,0.08)' }}>发布设置</Typography>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={3} sx={{ mb: 1 }} alignItems="flex-start">
            <Box sx={{ flex: 1 }}>
              <FormControlLabel
                control={<Switch checked={formData.isFeatured} onChange={(e) => updateFormField('isFeatured', e.target.checked)} sx={{ '& .MuiSwitch-switchBase.Mui-checked': { color: 'primary.main' }, '& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track': { bgcolor: 'primary.main' } }} />}
                label="精选"
              />
              <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', ml: 2 }}>
                开启后，下方勾选「首页精选」的图片才会出现在首页精选画廊；未单独建组图时此作品封面作为精选展示
              </Typography>
            </Box>
            <Box sx={{ flex: 1 }}>
              <FormControlLabel
                control={<Switch checked={formData.isPublished} onChange={(e) => updateFormField('isPublished', e.target.checked)} sx={{ '& .MuiSwitch-switchBase.Mui-checked': { color: 'primary.main' }, '& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track': { bgcolor: 'primary.main' } }} />}
                label="发布"
              />
              <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', ml: 2 }}>
                开启后作品立即在公开画廊展示；关闭则为草稿，仅后台可见
              </Typography>
            </Box>
          </Stack>
          <Box ref={(el: HTMLDivElement | null) => { fieldRefs.current.sortOrder = el; }} sx={{ mt: 1 }}>
            <TextField
              label="排序（越小越靠前）"
              type="number"
              value={formData.sortOrder}
              onChange={(e) => updateFormField('sortOrder', Math.max(0, parseInt(e.target.value, 10) || 0))}
              fullWidth
              sx={{ mb: 1 }}
              error={!!formErrors.sortOrder}
              inputProps={{ min: 0 }}
              helperText={
                formErrors.sortOrder
                || (editItem
                  ? `当前排序 ${editItem.sortOrder}；填新位置序号即可插入到对应位置，其他作品自动顺延让位或前移补位`
                  : sortBounds
                    ? `当前共 ${sortBounds.total} 件作品，默认排在最后（序号 ${sortBounds.nextSortOrder}）；也可填中间序号插队，后面的作品自动往后顺延`
                    : '数值越小越靠前，插队或移动后其他作品自动顺延')
              }
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button variant="text" onClick={requestCloseDialog} disabled={saving}>取消</Button>
          <Button variant="contained" onClick={handleSave} disabled={saving}>{saving ? '保存中...' : '保存'}</Button>
        </DialogActions>
      </Dialog>
      <Stack alignItems="center" sx={{ mt: 3 }}>
        <Pagination count={totalPages} page={page} onChange={(_, value) => setPage(value)} />
      </Stack>
      <ConfirmDialog
        open={discardConfirmOpen}
        title="放弃未保存的修改？"
        description="当前作品表单还有未保存的内容，确定要关闭吗？"
        confirmLabel="放弃修改"
        onClose={() => setDiscardConfirmOpen(false)}
        onConfirm={handleCloseDialog}
      />
      <Dialog open={Boolean(deleteTarget)} onClose={() => { if (!deleting) setDeleteTarget(null); }} maxWidth="xs" fullWidth>
        <DialogTitle>删除作品</DialogTitle>
        <DialogContent>
          <Typography color="text.secondary" sx={{ lineHeight: 1.7 }}>
            {`确定删除“${deleteTarget?.title || ''}”？此操作不可撤销。`}
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button variant="text" onClick={() => setDeleteTarget(null)} disabled={deleting}>取消</Button>
          <Button variant="contained" onClick={handleDelete} disabled={deleting} autoFocus sx={{ bgcolor: '#B85045', color: '#FFFFFF', '&:hover': { bgcolor: '#A3453B' } }}>
            {deleting ? '处理中...' : '确认删除'}
          </Button>
        </DialogActions>
      </Dialog>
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
