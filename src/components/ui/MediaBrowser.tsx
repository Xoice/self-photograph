import { useState, useEffect, useCallback, useRef } from 'react';
import { Box, Typography, Dialog, DialogTitle, DialogContent, DialogActions, Grid, IconButton, CircularProgress, Pagination, Stack, TextField, InputAdornment, Button, Alert, Paper } from '@mui/material';
import { Search, Close, ContentCopy, CheckCircle, Check, PhotoLibrary, Clear } from '@mui/icons-material';
import { getMediaList, type MediaItem } from '@/api/media';
import ResponsiveImage from './ResponsiveImage';
import { getImageSource, getImageSrcSet } from '@/utils/imageVariants';
import { getFriendlyErrorMessage } from '@/utils/error';
import type { ImageVariants } from '@/types/api';

interface MediaBrowserProps {
  open: boolean;
  onClose: () => void;
  onSelect: (url: string) => void;
  multiple?: boolean;
  excludeUrls?: string[];
  onSelectMultiple?: (urls: string[]) => void;
}

const MediaBrowser = ({ open, onClose, onSelect, multiple = false, excludeUrls, onSelectMultiple }: MediaBrowserProps) => {
  const [items, setItems] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedUrls, setSelectedUrls] = useState<string[]>([]);
  const [prevOpen, setPrevOpen] = useState(open);
  const [reloadKey, setReloadKey] = useState(0);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) {
      setSelectedId(null);
      setSelectedUrls([]);
    }
  }

  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => {
      setSearchQuery(searchInput.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput, open]);

  useEffect(() => {
    return () => { if (copyTimerRef.current) clearTimeout(copyTimerRef.current); };
  }, []);

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 请求函数同步设置加载态并订阅外部请求
    setLoading(true);
    setLoadError('');
    getMediaList({ page, pageSize: 20, q: searchQuery || undefined }, controller.signal)
      .then((res) => {
        if (controller.signal.aborted) return;
        setItems(res.items || []);
        setTotalPages(res.pagination?.totalPages || 1);
        setSelectedId((prev) => (prev && (res.items || []).some((it) => it.id === prev) ? prev : null));
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setItems([]);
        setLoadError(getFriendlyErrorMessage(err, '媒体库加载失败，请重试'));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [open, page, searchQuery, reloadKey]);

  const clearSearch = useCallback(() => {
    setSearchInput('');
    setSearchQuery('');
    setPage(1);
    setReloadKey((k) => k + 1);
  }, []);

  const confirmSelect = useCallback((item: MediaItem | undefined) => {
    if (!item) return;
    onSelect(item.url);
    onClose();
  }, [onClose, onSelect]);

  const handleCopyUrl = async (url: string, id: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(id);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopiedId(null), 2000);
    } catch { /* 剪贴板不可用时静默 */ }
  };

  const toggleMultipleUrl = useCallback((url: string) => {
    setSelectedUrls((prev) => (prev.includes(url) ? prev.filter((u) => u !== url) : [...prev, url]));
  }, []);

  const confirmMultipleSelect = useCallback(() => {
    if (selectedUrls.length === 0) return;
    onSelectMultiple?.(selectedUrls);
    onClose();
  }, [onClose, onSelectMultiple, selectedUrls]);

  const selectedItem = items.find((it) => it.id === selectedId) || null;
  const excludedSet = new Set(excludeUrls || []);
  const isSearchActive = Boolean(searchQuery || searchInput.trim());

  return (
    <Dialog open={open} onClose={onClose} maxWidth="lg" fullWidth>
      <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        媒体库
        <IconButton onClick={onClose} aria-label="关闭媒体库" sx={{ color: 'text.secondary' }}>
          <Close />
        </IconButton>
      </DialogTitle>
      <DialogContent sx={{ pt: 4 }}>
        <Box component="form" onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
          setSearchQuery(searchInput.trim());
        }}>
          <TextField
            size="small"
            label="搜索文件名"
            placeholder="输入文件名搜索..."
            value={searchInput}
            onChange={(e) => { setSearchInput(e.target.value); setPage(1); }}
            fullWidth
            sx={{ mb: 2 }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <Search sx={{ color: 'text.secondary' }} />
                </InputAdornment>
              ),
              endAdornment: searchInput ? (
                <InputAdornment position="end">
                  <IconButton size="small" aria-label="清空搜索词" onClick={clearSearch}>
                    <Clear fontSize="small" />
                  </IconButton>
                </InputAdornment>
              ) : null,
            }}
          />
        </Box>

        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
            <CircularProgress sx={{ color: 'primary.main' }} />
          </Box>
        ) : loadError ? (
          <Alert
            severity="error"
            sx={{ my: 3, bgcolor: 'rgba(244,67,54,0.1)' }}
            action={<Button color="inherit" size="small" onClick={() => setReloadKey((k) => k + 1)}>重试</Button>}
          >
            {loadError}
          </Alert>
        ) : items.length === 0 ? (
          isSearchActive ? (
            <Paper variant="outlined" sx={{ textAlign: 'center', py: 6, px: 2, bgcolor: 'transparent', borderColor: '#2a2a2a' }}>
              <Search sx={{ fontSize: 44, color: 'text.secondary', mb: 1 }} />
              <Typography variant="body1" sx={{ color: 'text.primary', mb: 2 }}>
                未找到匹配“{searchQuery || searchInput.trim()}”的图片
              </Typography>
              <Button variant="outlined" onClick={clearSearch} sx={{ textTransform: 'none', color: 'primary.main', borderColor: 'primary.main' }}>
                清空搜索
              </Button>
            </Paper>
          ) : (
            <Paper variant="outlined" sx={{ textAlign: 'center', py: 6, px: 2, bgcolor: 'transparent', borderColor: '#2a2a2a' }}>
              <PhotoLibrary sx={{ fontSize: 44, color: 'text.secondary', mb: 1 }} />
              <Typography variant="body1" sx={{ color: 'text.primary', mb: 0.5 }}>
                媒体库还是空的
              </Typography>
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                可使用上方上传按钮添加图片
              </Typography>
            </Paper>
          )
        ) : (
          <>
            <Grid container spacing={2}>
              {items.map((item) => {
                const isExcluded = multiple && excludedSet.has(item.url);
                const multipleIndex = multiple ? selectedUrls.indexOf(item.url) : -1;
                const isSelected = multiple ? multipleIndex >= 0 : item.id === selectedId;
                const handleCardSelect = () => {
                  if (isExcluded) return;
                  if (multiple) toggleMultipleUrl(item.url);
                  else setSelectedId(item.id);
                };
                return (
                  <Grid key={item.id} size={{ xs: 6, sm: 4, md: 3 }}>
                    <Box
                      role="button"
                      tabIndex={isExcluded ? -1 : 0}
                      aria-label={isExcluded ? `${item.fileName} 已在组内` : `选择图片 ${item.fileName}`}
                      aria-disabled={isExcluded || undefined}
                      aria-pressed={isSelected}
                      data-selected={isSelected ? 'true' : 'false'}
                      onClick={handleCardSelect}
                      onDoubleClick={() => { if (!multiple) confirmSelect(item); }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleCardSelect();
                        }
                      }}
                      sx={{
                        position: 'relative',
                        aspectRatio: '1',
                        borderRadius: 1,
                        overflow: 'hidden',
                        cursor: isExcluded ? 'not-allowed' : 'pointer',
                        border: isSelected ? '2px solid #E0A458' : '2px solid transparent',
                        boxSizing: 'border-box',
                        transition: 'all 0.2s',
                        '&:hover': {
                          borderColor: isExcluded ? 'transparent' : '#E0A458',
                        },
                      }}
                    >
                      <ResponsiveImage
                        src={getImageSource(item.url, {
                          original: item.url,
                          thumbnail: item.thumbnailUrl,
                          medium: item.mediumUrl,
                          detail: item.detailUrl,
                        } satisfies ImageVariants, 'thumbnail')}
                        fallbackSrc={item.url}
                        srcSet={getImageSrcSet({ original: item.url, thumbnail: item.thumbnailUrl, medium: item.mediumUrl, detail: item.detailUrl }, 'thumbnail')}
                        alt={item.fileName}
                        sizes="(min-width: 900px) 220px, 45vw"
                        sx={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', opacity: isExcluded ? 0.45 : 1 }}
                      />
                      <Box
                        sx={{
                          position: 'absolute',
                          left: 0,
                          right: 0,
                          bottom: 0,
                          py: 0.5,
                          px: 1,
                          bgcolor: 'rgba(0,0,0,0.65)',
                          pointerEvents: 'none',
                        }}
                      >
                        <Typography variant="caption" noWrap sx={{ color: 'white', display: 'block' }}>{item.fileName}</Typography>
                      </Box>
                      {isSelected && (
                        <Box
                          sx={{
                            position: 'absolute',
                            inset: 0,
                            bgcolor: 'rgba(224,164,88,0.14)',
                            display: 'flex',
                            alignItems: 'flex-start',
                            justifyContent: 'flex-start',
                            p: 0.5,
                            pointerEvents: 'none',
                          }}
                        >
                          {multiple ? (
                            <Box
                              sx={{
                                minWidth: 26,
                                height: 26,
                                px: 0.5,
                                borderRadius: '50%',
                                bgcolor: '#E0A458',
                                color: '#000',
                                fontSize: '0.8rem',
                                fontWeight: 700,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                              }}
                            >
                              {multipleIndex + 1}
                            </Box>
                          ) : (
                            <CheckCircle sx={{ color: '#E0A458', bgcolor: 'rgba(0,0,0,0.6)', borderRadius: '50%' }} />
                          )}
                        </Box>
                      )}
                      {isExcluded && (
                        <Box
                          sx={{
                            position: 'absolute',
                            inset: 0,
                            bgcolor: 'rgba(0,0,0,0.4)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            pointerEvents: 'none',
                          }}
                        >
                          <Typography variant="caption" sx={{ bgcolor: 'rgba(0,0,0,0.75)', color: 'text.secondary', px: 1, py: 0.25, borderRadius: '2px' }}>
                            已在组内
                          </Typography>
                        </Box>
                      )}
                      <IconButton
                        size="small"
                        aria-label={`复制 ${item.fileName} 链接`}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleCopyUrl(item.url, item.id);
                        }}
                        sx={{
                          position: 'absolute',
                          top: 4,
                          right: multiple && isSelected ? 32 : 4,
                          bgcolor: 'rgba(0,0,0,0.7)',
                          color: 'white',
                          '&:hover': { bgcolor: 'rgba(0,0,0,0.9)' },
                        }}
                      >
                        {copiedId === item.id ? <Check fontSize="small" /> : <ContentCopy fontSize="small" />}
                      </IconButton>
                    </Box>
                  </Grid>
                );
              })}
            </Grid>
            {totalPages > 1 && (
              <Stack alignItems="center" sx={{ mt: 3 }}>
                <Pagination
                  count={totalPages}
                  page={page}
                  onChange={(_, p) => { setPage(p); if (!multiple) setSelectedId(null); }}
                  sx={{ '& .MuiPaginationItem-root': { color: 'text.secondary' } }}
                />
              </Stack>
            )}
          </>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        {multiple ? (
          <Typography variant="caption" sx={{ color: 'text.secondary', mr: 'auto' }}>
            {selectedUrls.length > 0 ? `已勾选 ${selectedUrls.length} 张（跨页保留）` : '点击卡片勾选图片，可跨页多选'}
          </Typography>
        ) : selectedItem ? (
          <Typography variant="caption" sx={{ color: 'text.secondary', mr: 'auto', maxWidth: '55%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            已选：{selectedItem.fileName}
          </Typography>
        ) : null}
        <Button onClick={onClose} sx={{ textTransform: 'none' }}>取消</Button>
        {multiple ? (
          <Button
            variant="contained"
            disabled={selectedUrls.length === 0}
            onClick={confirmMultipleSelect}
            sx={{ textTransform: 'none', bgcolor: 'primary.main', color: '#000', '&:hover': { bgcolor: 'primary.dark' } }}
          >
            {`添加所选 (${selectedUrls.length})`}
          </Button>
        ) : (
          <Button
            variant="contained"
            disabled={!selectedItem}
            onClick={() => confirmSelect(selectedItem || undefined)}
            sx={{ textTransform: 'none', bgcolor: 'primary.main', color: '#000', '&:hover': { bgcolor: 'primary.dark' } }}
          >
            选择此图片
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
};

export default MediaBrowser;
