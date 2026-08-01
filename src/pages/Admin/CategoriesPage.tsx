import { useEffect, useState } from 'react';
import { Box, Typography, Container, Button, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Paper, IconButton, Chip, Dialog, DialogTitle, DialogContent, DialogActions, TextField, CircularProgress, Alert, Switch, FormControlLabel, Select, InputLabel, FormControl, MenuItem, Stack } from '@mui/material';
import { Add, Edit, Delete } from '@mui/icons-material';
import apiClient from '@/api/client';
import type { GalleryCategory, FlatGalleryCategory } from '@/types/api';
import { getErrorMessage } from '@/utils/error';
import ConfirmDialog from '@/components/ui/ConfirmDialog';

interface CategoryFormData {
  name: string;
  slug: string;
  parentId: string;
  sortOrder: number;
  isVisible: boolean;
}

const emptyForm: CategoryFormData = { name: '', slug: '', parentId: '', sortOrder: 0, isVisible: true };

const CategoriesPage = () => {
  const [categories, setCategories] = useState<GalleryCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editItem, setEditItem] = useState<GalleryCategory | null>(null);
  const [formData, setFormData] = useState<CategoryFormData>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<GalleryCategory | null>(null);

  const loadCategories = (signal?: AbortSignal) => {
    setLoading(true);
    setError('');
    apiClient.get<GalleryCategory[]>('/admin/gallery/categories', { signal })
      .then((res) => { if (!signal?.aborted) setCategories(res || []); })
      .catch((err) => { if (!signal?.aborted) { setCategories([]); setError(getErrorMessage(err, '加载失败')); } })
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
    setDialogOpen(true);
  };

  const handleNew = () => {
    setEditItem(null);
    setFormData(emptyForm);
    setDialogOpen(true);
  };

  const handleSave = async () => {
    setSaving(true);
    setError('');
    try {
      const payload: Record<string, unknown> = { ...formData };
      if (!payload.parentId) payload.parentId = null;
      if (editItem) {
        await apiClient.patch(`/admin/gallery/categories/${editItem.id}`, payload);
      } else {
        await apiClient.post('/admin/gallery/categories', payload);
      }
      setDialogOpen(false);
      loadCategories();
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
      await apiClient.delete(`/admin/gallery/categories/${deleteTarget.id}`);
      setDeleteTarget(null);
      loadCategories();
    } catch (err: unknown) {
      setError(getErrorMessage(err, '删除失败'));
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
            <Stack direction="row" justifyContent="space-between" alignItems="flex-start" gap={2}><Box sx={{ minWidth: 0 }}>{'_parent' in cat && <Typography variant="caption" sx={{ color: 'text.secondary' }}>{cat._parent}</Typography>}<Typography sx={{ fontWeight: '_parent' in cat ? 400 : 600, overflowWrap: 'anywhere' }}>{cat.name}</Typography><Typography variant="caption" sx={{ color: '#666', fontFamily: 'monospace' }}>{cat.slug}</Typography></Box><Chip label={cat.isVisible !== false ? '可见' : '隐藏'} size="small" sx={{ color: cat.isVisible !== false ? '#4caf50' : '#888', bgcolor: cat.isVisible !== false ? 'rgba(76,175,80,0.2)' : 'rgba(255,255,255,0.1)' }} /></Stack>
            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mt: 1.5 }}><Typography variant="caption" sx={{ color: '#666' }}>排序 {cat.sortOrder || 0}</Typography><Box><IconButton size="small" onClick={() => handleEdit(cat)} aria-label={`编辑 ${cat.name}`} sx={{ color: 'text.secondary' }}><Edit /></IconButton><IconButton size="small" onClick={() => setDeleteTarget(cat)} aria-label={`删除 ${cat.name}`} sx={{ color: '#f44336' }}><Delete /></IconButton></Box></Stack>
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
                        bgcolor: cat.isVisible !== false ? 'rgba(76,175,80,0.2)' : 'rgba(255,255,255,0.1)',
                        color: cat.isVisible !== false ? '#4caf50' : '#888',
                      }}
                    />
                  </TableCell>
                  <TableCell>
                    <IconButton size="small" onClick={() => handleEdit(cat)} sx={{ color: 'text.secondary' }}><Edit /></IconButton>
                    <IconButton size="small" onClick={() => setDeleteTarget(cat)} sx={{ color: '#f44336' }} aria-label={`删除 ${cat.name}`}><Delete /></IconButton>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
        </>
      )}

      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{editItem ? '编辑分类' : '新增分类'}</DialogTitle>
        <DialogContent data-lenis-prevent sx={{ maxHeight: '80vh', overflowY: 'auto' }}>
          <TextField label="名称" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} fullWidth sx={{ mb: 2, mt: 1 }} />
          <TextField label="URL标识（英文）" value={formData.slug} onChange={(e) => setFormData({ ...formData, slug: e.target.value })} fullWidth sx={{ mb: 2 }} helperText="URL标识，英文，如 landscape" />
          <FormControl fullWidth sx={{ mb: 2 }}>
            <InputLabel>父分类（可选）</InputLabel>
            <Select
              value={formData.parentId}
              label="父分类（可选）"
              onChange={(e) => setFormData({ ...formData, parentId: e.target.value })}
            >
              <MenuItem value="">无（顶级分类）</MenuItem>
              {categories
                .filter((cat) => cat.id !== editItem?.id)
                .map((cat) => (
                  <MenuItem key={cat.id} value={cat.id}>{cat.name}</MenuItem>
                ))
              }
            </Select>
          </FormControl>
          <TextField label="排序" type="number" value={formData.sortOrder} onChange={(e) => setFormData({ ...formData, sortOrder: parseInt(e.target.value) || 0 })} fullWidth sx={{ mb: 2 }} />
          <FormControlLabel
            control={<Switch checked={formData.isVisible} onChange={(e) => setFormData({ ...formData, isVisible: e.target.checked })} sx={{ '& .MuiSwitch-switchBase.Mui-checked': { color: 'primary.main' }, '& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track': { bgcolor: 'primary.main' } }} />}
            label="在公开站点显示"
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)}>取消</Button>
          <Button onClick={handleSave} disabled={saving} sx={{ color: 'primary.main' }}>{saving ? '保存中...' : '保存'}</Button>
        </DialogActions>
      </Dialog>
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="删除分类"
        description={`确定删除分类“${deleteTarget?.name || ''}”？如果分类仍有关联作品，删除会被拒绝。`}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </Container>
  );
};

export default CategoriesPage;
