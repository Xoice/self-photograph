import { useState, useEffect, useCallback, useRef } from 'react';
import { Box, Typography, Container, Grid, IconButton, CircularProgress, Pagination, Stack, Alert, Dialog, DialogTitle, DialogContent, DialogActions, Button } from '@mui/material';
import { Delete, ContentCopy, Check, Edit, Search } from '@mui/icons-material';
import { getFriendlyErrorMessage } from '@/utils/error';
import { Close } from '@mui/icons-material';
import { TextField, InputAdornment } from '@mui/material';
import { getMediaList, deleteMedia, renameMedia, generateMissingVariants, type MediaItem } from '@/api/media';
import ImageUploader from '@/components/ui/ImageUploader';
import ResponsiveImage from '@/components/ui/ResponsiveImage';
import { getImageSource, getImageSrcSet } from '@/utils/imageVariants';
import type { ImageVariants } from '@/types/api';

const MediaPage = () => {
  const [items, setItems] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MediaItem | null>(null);
  const [deleteError, setDeleteError] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [previewItem, setPreviewItem] = useState<MediaItem | null>(null);
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [renameTarget, setRenameTarget] = useState<MediaItem | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [renameError, setRenameError] = useState('');
  const [renaming, setRenaming] = useState(false);
  const [generating, setGenerating] = useState(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    return () => { if (copyTimerRef.current) clearTimeout(copyTimerRef.current); };
  }, []);

  const loadMedia = useCallback((signal?: AbortSignal) => {
    setLoading(true);
    setError('');
    getMediaList({ page, pageSize: 20, q: searchQuery || undefined }, signal)
      .then((res) => {
        if (signal?.aborted) return;
        setItems(res.items || []);
        setTotalPages(res.pagination?.totalPages || 1);
      })
      .catch((err) => {
        if (signal?.aborted) return;
        setItems([]);
        setError(getFriendlyErrorMessage(err, '加载失败'));
      })
      .finally(() => { if (!signal?.aborted) setLoading(false); });
  }, [page, searchQuery]);

  useEffect(() => {
    const controller = new AbortController();
    loadMedia(controller.signal);
    return () => controller.abort();
  }, [loadMedia]);

  useEffect(() => {
    const timer = setTimeout(() => { setSearchQuery(searchInput.trim()); setPage(1); }, 400);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const handleCopyUrl = async (url: string, id: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(id);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopiedId(null), 2000);
    } catch { /* 剪贴板不可用时静默 */ }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await deleteMedia(deleteTarget.id);
      setDeleteTarget(null);
      setDeleteError('');
      loadMedia();
    } catch (err: unknown) {
      setDeleteError(getFriendlyErrorMessage(err, '删除失败'));
    } finally {
      setDeleting(false);
    }
  };

  const openRename = (item: MediaItem) => {
    const dot = item.fileName.lastIndexOf('.');
    const base = dot > 0 ? item.fileName.slice(0, dot) : item.fileName;
    setRenameTarget(item);
    setRenameValue(base);
    setRenameError('');
  };

  const getRenameFullName = (item: MediaItem, value: string) => {
    const dot = item.fileName.lastIndexOf('.');
    const ext = dot >= 0 ? item.fileName.slice(dot) : '';
    const trimmed = value.trim();
    return ext && !trimmed.toLowerCase().endsWith(ext.toLowerCase()) ? `${trimmed}${ext}` : trimmed;
  };

  const handleRename = async () => {
    if (!renameTarget) return;
    const fullName = getRenameFullName(renameTarget, renameValue);
    if (!renameValue.trim()) {
      setRenameError('请输入文件名');
      return;
    }
    if (!fullName.trim()) {
      setRenameError('文件名不能为空');
      return;
    }
    setRenaming(true);
    setRenameError('');
    try {
      await renameMedia(renameTarget.id, fullName);
      setRenameTarget(null);
      setRenameError('');
      loadMedia();
    } catch (err: unknown) {
      setRenameError(getFriendlyErrorMessage(err, '重命名失败'));
    } finally {
      setRenaming(false);
    }
  };

  const handleUploadSuccess = () => {
    loadMedia();
  };

  const handleGenerateVariants = async () => {
    setGenerating(true);
    setError('');
    setSuccess('');
    try {
      const result = await generateMissingVariants();
      setSuccess(`变体生成完成：处理 ${result.generated} 张，跳过 ${result.skipped} 张`);
      loadMedia();
    } catch (err: unknown) {
      setError(getFriendlyErrorMessage(err, '生成图片变体失败'));
    } finally {
      setGenerating(false);
    }
  };

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      {error && (
        <Alert severity="error" sx={{ mb: 3, bgcolor: 'rgba(244,67,54,0.1)', color: '#f44336' }} onClose={() => setError('')}>
          {error}
        </Alert>
      )}
      {success && (
        <Alert severity="success" sx={{ mb: 3 }} onClose={() => setSuccess('')}>
          {success}
        </Alert>
      )}

       <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ xs: 'flex-start', sm: 'center' }} spacing={2} sx={{ mb: 4 }}>
         <Typography variant="h4" sx={{ fontWeight: 700 }}>媒体库</Typography>
         <Button variant="outlined" onClick={handleGenerateVariants} disabled={generating}>
           {generating ? '生成中...' : '补生成图片变体'}
         </Button>
       </Stack>

      <Box sx={{ mb: 4 }}>
        <Typography variant="body2" sx={{ color: 'text.secondary', mb: 2 }}>上传新图片</Typography>
        <Box sx={{ maxWidth: 400 }}>
          <ImageUploader
            value=""
            onChange={handleUploadSuccess}
            enableCrop={false}
          />
        </Box>
      </Box>

      <TextField
        size="small"
        placeholder="搜索图片名称..."
        value={searchInput}
        onChange={(e) => setSearchInput(e.target.value)}
        sx={{ mb: 3, maxWidth: 400 }}
        InputProps={{
          startAdornment: (<InputAdornment position="start"><Search sx={{ color: 'text.secondary', fontSize: 20 }} /></InputAdornment>),
        }}
      />

      <Typography variant="h6" sx={{ mb: 3, color: 'text.secondary' }}>
        已上传 ({items.length})
      </Typography>

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
          <CircularProgress sx={{ color: 'primary.main' }} />
        </Box>
      ) : items.length === 0 ? (
        <Box sx={{ textAlign: 'center', py: 6 }}>
          <Typography variant="body1" sx={{ color: 'text.secondary' }}>暂无已上传的图片</Typography>
        </Box>
      ) : (
        <>
          <Grid container spacing={2}>
            {items.map((item) => (
              <Grid key={item.id} size={{ xs: 6, sm: 4, md: 3 }}>
                <Box
                  sx={{
                    position: 'relative',
                    aspectRatio: '1',
                    borderRadius: 1,
                    overflow: 'hidden',
                    border: '1px solid #333',
                    cursor: 'pointer',
                    '&:hover': { borderColor: 'primary.main' },
                  }}
                  onClick={() => setPreviewItem(item)}
                >
                   <ResponsiveImage
                     src={getImageSource(item.url, { original: item.url, thumbnail: item.thumbnailUrl, medium: item.mediumUrl, detail: item.detailUrl } satisfies ImageVariants, 'thumbnail')}
                     fallbackSrc={item.url}
                     srcSet={getImageSrcSet({ original: item.url, thumbnail: item.thumbnailUrl, medium: item.mediumUrl, detail: item.detailUrl }, 'thumbnail')}
                     alt={item.fileName}
                     sizes="(min-width: 900px) 220px, 25vw"
                     sx={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                   />
                  <Stack
                    direction="row"
                    spacing={0.5}
                    sx={{
                      position: 'absolute',
                      top: 4,
                      right: 4,
                    }}
                  >
                    <IconButton
                      size="small"
                      aria-label={`复制 ${item.fileName} 链接`}
                      title="复制链接"
                      onClick={(e) => { e.stopPropagation(); handleCopyUrl(item.url, item.id); }}
                      sx={{ bgcolor: 'rgba(0,0,0,0.7)', color: 'white', '&:hover': { bgcolor: 'rgba(0,0,0,0.9)' } }}
                    >
                      {copiedId === item.id ? <Check fontSize="small" /> : <ContentCopy fontSize="small" />}
                    </IconButton>
                    <IconButton
                      size="small"
                      aria-label={`重命名 ${item.fileName}`}
                      onClick={(e) => { e.stopPropagation(); openRename(item); }}
                      sx={{ bgcolor: 'rgba(0,0,0,0.7)', color: 'white', '&:hover': { bgcolor: 'rgba(0,0,0,0.9)' } }}
                    >
                      <Edit fontSize="small" />
                    </IconButton>
                    <IconButton
                      size="small"
                      aria-label={`删除 ${item.fileName}`}
                      onClick={(e) => { e.stopPropagation(); setDeleteError(''); setDeleteTarget(item); }}
                      sx={{ bgcolor: 'rgba(0,0,0,0.7)', color: '#E08E86', '&:hover': { bgcolor: 'rgba(224,142,134,0.2)' } }}
                    >
                      <Delete fontSize="small" />
                    </IconButton>
                  </Stack>
                  <Box sx={{ position: 'absolute', bottom: 0, left: 0, right: 0, p: 1, bgcolor: 'rgba(0,0,0,0.7)' }}>
                    <Typography variant="caption" sx={{ color: '#aaa', display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {item.fileName}
                    </Typography>
                  </Box>
                </Box>
              </Grid>
            ))}
          </Grid>
          {totalPages > 1 && (
            <Stack alignItems="center" sx={{ mt: 3 }}>
              <Pagination
                count={totalPages}
                page={page}
                onChange={(_, p) => setPage(p)}
                sx={{ '& .MuiPaginationItem-root': { color: 'text.secondary' } }}
              />
            </Stack>
          )}
        </>
      )}

      <Dialog open={!!renameTarget} onClose={() => setRenameTarget(null)} maxWidth="sm" fullWidth>
        <form onSubmit={(e) => { e.preventDefault(); void handleRename(); }} noValidate>
          <DialogTitle data-lenis-prevent>重命名图片</DialogTitle>
          <DialogContent data-lenis-prevent sx={{ mt: 1 }}>
            {renameError && <Alert severity="error" sx={{ mb: 2 }}>{renameError}</Alert>}
            <TextField
              autoFocus
              fullWidth
              label="文件名（不含扩展名）"
              value={renameValue}
              error={Boolean(renameError) && !renameValue.trim()}
              helperText={renameError && !renameValue.trim() ? renameError : renameTarget ? `扩展名 ${renameTarget.fileName.slice(renameTarget.fileName.lastIndexOf('.'))} 将自动保留` : ' '}
              onChange={(e) => { setRenameValue(e.target.value); if (renameError) setRenameError(''); }}
            />
          </DialogContent>
          <DialogActions>
            <Button variant="text" onClick={() => setRenameTarget(null)} disabled={renaming}>取消</Button>
            <Button type="submit" variant="contained" disabled={renaming}>
              {renaming ? '保存中...' : '保存'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      <Dialog open={!!deleteTarget} onClose={() => setDeleteTarget(null)} maxWidth="sm" fullWidth>
        <DialogTitle>确认删除</DialogTitle>
        <DialogContent>
          {deleteError && <Alert severity="error" sx={{ mb: 2 }}>{deleteError}</Alert>}
          <Typography>
            确定要删除“{deleteTarget?.fileName}”吗？将同时删除服务器上的原图和所有缩略图文件，此操作不可撤销。若图片正被作品或研学封面引用，系统将阻止删除。
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button variant="text" onClick={() => setDeleteTarget(null)} disabled={deleting}>取消</Button>
          <Button variant="contained" onClick={handleDelete} disabled={deleting} sx={{ bgcolor: '#B85045', color: '#FFFFFF', '&:hover': { bgcolor: '#A3453B' } }}>
            {deleting ? '删除中...' : '确认删除'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={!!previewItem}
        onClose={() => setPreviewItem(null)}
        fullScreen
        PaperProps={{ sx: { bgcolor: 'rgba(0,0,0,0.95)' } }}
      >
        <IconButton
          aria-label="关闭预览"
          onClick={() => setPreviewItem(null)}
          sx={{ position: 'absolute', top: 16, right: 16, color: 'white', zIndex: 1 }}
        >
          <Close />
        </IconButton>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', height: '100%', p: 4 }}>
          {previewItem && <ResponsiveImage
            src={getImageSource(previewItem.url, { original: previewItem.url, thumbnail: previewItem.thumbnailUrl, medium: previewItem.mediumUrl, detail: previewItem.detailUrl } satisfies ImageVariants, 'detail')}
            fallbackSrc={previewItem.url}
            srcSet={getImageSrcSet({ original: previewItem.url, thumbnail: previewItem.thumbnailUrl, medium: previewItem.mediumUrl, detail: previewItem.detailUrl }, 'detail')}
            alt={previewItem.fileName}
            lazy={false}
            sizes="100vw"
            sx={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}
          />}
        </Box>
        {previewItem && (
          <Box sx={{ position: 'absolute', bottom: 0, left: 0, right: 0, p: 2, bgcolor: 'rgba(0,0,0,0.8)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2 }}>
            <Typography variant="body2" sx={{ color: '#aaa', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {previewItem.fileName}
              {previewItem.width && previewItem.height ? ` (${previewItem.width}x${previewItem.height})` : ''}
            </Typography>
            <IconButton
              size="small"
              aria-label="复制链接"
              onClick={() => handleCopyUrl(previewItem.url, previewItem.id)}
              sx={{ color: copiedId === previewItem.id ? 'primary.main' : 'white', flexShrink: 0 }}
            >
              {copiedId === previewItem.id ? <Check fontSize="small" /> : <ContentCopy fontSize="small" />}
            </IconButton>
          </Box>
        )}
      </Dialog>
    </Container>
  );
};

export default MediaPage;
