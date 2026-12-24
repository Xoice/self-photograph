import { useEffect, useState } from 'react';
import { Box, Typography, Container, Button, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Paper, IconButton, Chip, Dialog, DialogTitle, DialogContent, DialogActions, TextField, CircularProgress, Alert, Switch, FormControlLabel, Select, InputLabel, FormControl, MenuItem, Stack, Snackbar } from '@mui/material';
import { Add, Edit, Delete } from '@mui/icons-material';
import apiClient from '@/api/client';
import type { GalleryCategory, FlatGalleryCategory } from '@/types/api';
import { getFriendlyErrorMessage } from '@/utils/error';
import { zodFieldErrors, type FieldErrors } from '@/utils/formValidation';
import { z } from 'zod';

interface CategoryFormData {
  name: string;
  slug: string;
  parentId: string;
  sortOrder: number;
  isVisible: boolean;
}

const categorySchema = z.object({
  name: z.string().trim().min(1, '请输入分类名称').max(50, '分类名称不能超过 50 个字符'),
  slug: z.string().trim()
    .min(1, '请输入 URL 标识（小写字母、数字、短横线）')
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'URL 标识只能包含小写字母、数字和短横线，且不能以短横线开头或结尾'),
  parentId: z.string(),
  sortOrder: z.number({ message: '排序必须是数字' }).int('排序必须是整数'),
  isVisible: z.boolean(),
});

const emptyForm: CategoryFormData = { name: '', slug: '', parentId: '', sortOrder: 0, isVisible: true };

const CategoriesPage = () => {
  const [categories, setCategories] = useState<GalleryCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogError, setDialogError] = useState('');
  const [formErrors, setFormErrors] = useState<FieldErrors>({});
  const [editItem, setEditItem] = useState<GalleryCategory | null>(null);
  const [formData, setFormData] = useState<CategoryFormData>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<GalleryCategory | null>(null);
  const [deleteError, setDeleteError] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [snackbar, setSnackbar] = useState<{ severity: 'success' | 'error'; message: string } | null>(null);

  const loadCategories = (signal?: AbortSignal) => {
    setLoading(true);
    setError('');
    apiClient.get<GalleryCategory[]>('/admin/gallery/categories', { signal })
      .then((res) => { if (!signal?.aborted) setCategories(res || []); })
      .catch((err) => { if (!signal?.aborted) { setCategories([]); setError(getFriendlyErrorMessage(err, '加载失败')); } })
      .finally(() => { if (!signal?.aborted) setLoading(false); });
  };

  useEffect(() => {
    const controller = new AbortController();
    loadCategories(controller.signal);
    return () => controller.abort();
  }, []);

  const handleEdit = (item: GalleryCategory) => {
    setEditItem(item);
    setFormData({
      name: item.name,
      slug: item.slug,
      parentId: item.parentId || '',
      sortOrder: item.sortOrder || 0,
      isVisible: item.isVisible !== false,
    });
    setDialogError('');
    setFormErrors({});
    setDialogOpen(true);
  };

  const handleNew = () => {
    setEditItem(null);
    setFormData(emptyForm);
    setDialogError('');
    setFormErrors({});
    setDialogOpen(true);
  };

  const updateForm = (patch: Partial<CategoryFormData>) => {
    setFormData((prev) => ({ ...prev, ...patch }));
    if (dialogError) setDialogError('');
    const keys = Object.keys(patch);
    setFormErrors((prev) => {
      const next = { ...prev };
      keys.forEach((k) => delete next[k]);
      return next;
    });
  };

  const handleSave = async () => {
    const result = categorySchema.safeParse(formData);
    if (!result.success) {
      setFormErrors(zodFieldErrors(result.error));
      setDialogError('请检查表单中标红的字段后再保存');
      return;
    }
    setSaving(true);
    setDialogError('');
    setFormErrors({});
    try {
      const payload: Record<string, unknown> = {
        name: formData.name.trim(),
        slug: formData.slug.trim(),
        parentId: formData.parentId || null,
        sortOrder: formData.sortOrder,
        isVisible: formData.isVisible,
      };
      if (editItem) {
        await apiClient.patch(`/admin/gallery/categories/${editItem.id}`, payload);
      } else {
        await apiClient.post('/admin/gallery/categories', payload);
      }
      setDialogOpen(false);
      setDialogError('');
      setSnackbar({ severity: 'success', message: editItem ? '分类已更新' : '分类已创建' });
      loadCategories();
    } catch (err: unknown) {
      const message = getFriendlyErrorMessage(err, '保存失败');
      setDialogError(message);
      if (/slug/i.test(message) || (err && typeof err === 'object' && 'status' in err && (err as { status?: number }).status === 409)) {
        setFormErrors((prev) => ({ ...prev, slug: message }));
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await apiClient.delete(`/admin/gallery/categories/${deleteTarget.id}`);
      setDeleteTarget(null);
      setDeleteError('');
      setSnackbar({ severity: 'success', message: '分类已删除' });
      loadCategories();
    } catch (err: unknown) {
      const message = getFriendlyErrorMessage(err, '删除失败');
      setDeleteError(message);
      setSnackbar({ severity: 'error', message });
    } finally {
      setDeleting(false);
    }
  };

  const flatCategories: FlatGalleryCategory[] = categories.flatMap((cat) => [
    cat,
    ...(cat.children || []).map((child) => ({ ...child, _parent: cat.name })),
  ]);

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      {error && (
        <Alert severity="error" sx={{ mb: 3, bgcolor: 'rgba(244,67,54,0.1)', color: '#f44336' }} onClose={() => setError('')}>
          {error}
        </Alert>
      )}

      <Box sx={{ display: 'flex', justifyContent: 'flex-start', alignItems: 'center', gap: 3, mb: 4, flexWrap: 'wrap' }}>
        <Typography variant="h4" sx={{ fontWeight: 700 }}>分类管理</Typography>
        <Button
          variant="contained"
          startIcon={<Add />}
          onClick={handleNew}
        >
          新增分类
        </Button>
      </Box>

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}><CircularProgress sx={{ color: 'primary.main' }} /></Box>
      ) : (
        <>
        <Box sx={{ display: { xs: 'grid', md: 'none' }, gap: 1.5 }}>
          {flatCategories.map((cat) => <Box key={cat.id} sx={{ p: 2, bgcolor: '#111', border: '1px solid #222', borderRadius: 1 }}>
            <Stack direction="row" justifyContent="space-between" alignItems="flex-start" gap={2}><Box sx={{ minWidth: 0 }}>{'_parent' in cat && <Typography variant="caption" sx={{ color: 'text.secondary' }}>{cat._parent}</Typography>}<Typography sx={{ fontWeight: '_parent' in cat ? 400 : 600, overflowWrap: 'anywhere' }}>{cat.name}</Typography><Typography variant="caption" sx={{ color: '#666', fontFamily: 'monospace' }}>{cat.slug}</Typography></Box><Chip label={cat.isVisible !== false ? '可见' : '隐藏'} size="small" sx={{ borderRadius: '2px', color: cat.isVisible !== false ? '#4caf50' : '#888', bgcolor: cat.isVisible !== false ? 'rgba(76,175,80,0.2)' : 'rgba(255,255,255,0.1)' }} /></Stack>
            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mt: 1.5 }}><Typography variant="caption" sx={{ color: '#666' }}>排序 {cat.sortOrder || 0}</Typography><Box><IconButton size="small" onClick={() => handleEdit(cat)} aria-label={`编辑 ${cat.name}`} sx={{ color: 'text.secondary' }}><Edit /></IconButton><IconButton size="small" onClick={() => { setDeleteError(''); setDeleteTarget(cat); }} aria-label={`删除 ${cat.name}`} sx={{ color: '#E08E86', '&:hover': { color: '#D97C74', bgcolor: 'rgba(224,142,134,0.08)' } }}><Delete /></IconButton></Box></Stack>
          </Box>)}
          {flatCategories.length === 0 && <Typography sx={{ py: 5, textAlign: 'center', color: 'text.secondary' }}>暂无分类</Typography>}
        </Box>
        <TableContainer component={Paper} sx={{ display: { xs: 'none', md: 'block' }, bgcolor: '#111', border: '1px solid #222', overflowX: 'auto' }}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell sx={{ color: 'text.secondary' }}>名称</TableCell>
                <TableCell sx={{ color: 'text.secondary' }}>Slug</TableCell>
                <TableCell sx={{ color: 'text.secondary' }}>父分类</TableCell>
                <TableCell sx={{ color: 'text.secondary' }}>排序</TableCell>
                <TableCell sx={{ color: 'text.secondary' }}>可见</TableCell>
                <TableCell sx={{ color: 'text.secondary' }}>操作</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {flatCategories.map((cat) => (
                <TableRow key={cat.id}>
                  <TableCell>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      {'_parent' in cat && <Box sx={{ width: 16 }} />}
                      <Typography sx={{ fontWeight: '_parent' in cat ? 400 : 600 }}>
                        {cat.name}
                      </Typography>
                    </Box>
                  </TableCell>
                  <TableCell sx={{ fontFamily: 'monospace', color: 'text.secondary' }}>{cat.slug}</TableCell>
                  <TableCell>{('_parent' in cat) ? cat._parent : '-'}</TableCell>
                  <TableCell>{cat.sortOrder || 0}</TableCell>
                  <TableCell>
                    <Chip
                      label={cat.isVisible !== false ? '可见' : '隐藏'}
                      size="small"
                      sx={{
                        borderRadius: '2px',
                        bgcolor: cat.isVisible !== false ? 'rgba(76,175,80,0.2)' : 'rgba(255,255,255,0.1)',
                        color: cat.isVisible !== false ? '#4caf50' : '#888',
                      }}
                    />
                  </TableCell>
                  <TableCell>
                    <IconButton size="small" onClick={() => handleEdit(cat)} aria-label={`编辑 ${cat.name}`} sx={{ color: 'text.secondary' }}><Edit /></IconButton>
                    <IconButton size="small" onClick={() => { setDeleteError(''); setDeleteTarget(cat); }} sx={{ color: '#E08E86', '&:hover': { color: '#D97C74', bgcolor: 'rgba(224,142,134,0.08)' } }} aria-label={`删除 ${cat.name}`}><Delete /></IconButton>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
        </>
      )}

      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="sm" fullWidth>
        <form onSubmit={(e) => { e.preventDefault(); void handleSave(); }} noValidate>
          <DialogTitle>{editItem ? '编辑分类' : '新增分类'}</DialogTitle>
          <DialogContent data-lenis-prevent sx={{ maxHeight: '80vh', overflowY: 'auto' }}>
            {dialogError && <Alert severity="error" sx={{ mt: 1, mb: 2 }}>{dialogError}</Alert>}
            <TextField
              label="名称"
              value={formData.name}
              onChange={(e) => updateForm({ name: e.target.value })}
              fullWidth
              sx={{ mb: 2, mt: dialogError ? 0 : 1 }}
              error={Boolean(formErrors.name)}
              helperText={formErrors.name || ' '}
            />
            <TextField
              label="URL标识（英文）"
              value={formData.slug}
              onChange={(e) => updateForm({ slug: e.target.value })}
              fullWidth
              sx={{ mb: 2 }}
              error={Boolean(formErrors.slug)}
              helperText={formErrors.slug || 'URL标识，英文，如 landscape'}
            />
            <FormControl fullWidth sx={{ mb: 2 }}>
              <InputLabel>父分类（可选）</InputLabel>
              <Select
                value={formData.parentId}
                label="父分类（可选）"
                onChange={(e) => updateForm({ parentId: e.target.value })}
              >
                <MenuItem value="">无（顶级分类）</MenuItem>
                {categories
                  .filter((cat) => cat.id !== editItem?.id)
                  .map((cat) => (
                    <MenuItem key={cat.id} value={cat.id}>{cat.name}</MenuItem>
                  ))}
              </Select>
              <Typography variant="caption" sx={{ color: 'text.secondary', mt: 0.75, display: 'block' }}>
                分类最多支持两级，已有子分类的顶级分类不能再归入其他分类
              </Typography>
            </FormControl>
            <TextField
              label="排序"
              type="number"
              value={Number.isNaN(formData.sortOrder) ? '' : formData.sortOrder}
              onChange={(e) => updateForm({ sortOrder: e.target.value === '' ? NaN : Number(e.target.value) })}
              fullWidth
              sx={{ mb: 2 }}
              error={Boolean(formErrors.sortOrder)}
              helperText={formErrors.sortOrder || ' '}
            />
            <FormControlLabel
              control={<Switch checked={formData.isVisible} onChange={(e) => updateForm({ isVisible: e.target.checked })} sx={{ '& .MuiSwitch-switchBase.Mui-checked': { color: 'primary.main' }, '& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track': { bgcolor: 'primary.main' } }} />}
              label="在公开站点显示"
            />
          </DialogContent>
          <DialogActions>
            <Button variant="text" onClick={() => setDialogOpen(false)} disabled={saving}>取消</Button>
            <Button type="submit" variant="contained" disabled={saving}>{saving ? '保存中...' : '保存'}</Button>
          </DialogActions>
        </form>
      </Dialog>

      <Dialog open={Boolean(deleteTarget)} onClose={() => setDeleteTarget(null)} maxWidth="xs" fullWidth>
        <DialogTitle>删除分类</DialogTitle>
        <DialogContent>
          {deleteError && <Alert severity="error" sx={{ mb: 2, mt: 1 }}>{deleteError}</Alert>}
          <Typography color="text.secondary" sx={{ lineHeight: 1.7 }}>
            确定删除分类“{deleteTarget?.name || ''}”？删除后不可恢复。仅当分类下没有子分类和关联作品时可删除；若有关联作品或子分类，请先移动或清理后再删除。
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
        open={Boolean(snackbar)}
        autoHideDuration={5000}
        onClose={() => setSnackbar(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert severity={snackbar?.severity || 'info'} onClose={() => setSnackbar(null)} sx={{ width: '100%' }}>
          {snackbar?.message}
        </Alert>
      </Snackbar>
    </Container>
  );
};

export default CategoriesPage;
