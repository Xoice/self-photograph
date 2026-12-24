import { useCallback, useRef, useState } from 'react';
import {
  Box, Typography, Button, Checkbox, FormControlLabel, IconButton,
  LinearProgress, Stack, Alert, Grid,
} from '@mui/material';
import { UploadFile, PhotoLibrary, Delete, ArrowUpward, ArrowDownward, Refresh, Star } from '@mui/icons-material';
import { uploadMedia } from '@/api/media';
import { compressImage } from '@/utils/imageCompress';
import { getFriendlyErrorMessage } from '@/utils/error';
import MediaBrowser from './MediaBrowser';
import ResponsiveImage from './ResponsiveImage';
import TagChip from './TagChip';

export interface WorkImageDraftItem {
  url: string;
  isFeatured: boolean;
  inGallery: boolean;
}

interface MultiImageUploaderProps {
  items: WorkImageDraftItem[];
  coverImage: string;
  workIsFeatured: boolean;
  onChange: (next: { workImages: WorkImageDraftItem[]; coverImage: string }) => void;
  error?: string;
}

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const ALLOWED_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
const ALLOWED_EXT_RE = /\.(jpe?g|png|webp|gif)$/i;

function validateImageFile(file: File): string | null {
  if (file.type === 'image/svg+xml' || /\.svg$/i.test(file.name)) {
    return '不支持 SVG，请上传 JPG/PNG/WebP/GIF 格式的图片';
  }
  if (!ALLOWED_MIMES.has(file.type.toLowerCase()) && !ALLOWED_EXT_RE.test(file.name)) {
    return '不支持的文件格式，请上传 JPG、PNG、WebP 或 GIF 图片';
  }
  return null;
}

const getThumbUrl = (url: string) =>
  url.startsWith('/uploads/') ? url.replace(/(\.[a-z0-9]+)$/i, '--thumb.webp') : url;

const resolveCoverUrl = (items: WorkImageDraftItem[], coverImage: string) => {
  if (coverImage && items.some((item) => item.url === coverImage)) return coverImage;
  return items[0]?.url || coverImage || '';
};

interface FailedUploadItem {
  file: File;
  reason: string;
}

const MultiImageUploader = ({ items, coverImage, workIsFeatured, onChange, error }: MultiImageUploaderProps) => {
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [failures, setFailures] = useState<FailedUploadItem[]>([]);
  const [browserOpen, setBrowserOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const uploadingRef = useRef(false);

  const commitItems = useCallback((nextItems: WorkImageDraftItem[], preferredCover?: string) => {
    const rawCover = preferredCover !== undefined ? preferredCover : coverImage;
    const cover = nextItems.some((item) => item.url === rawCover) ? rawCover : '';
    onChange({ workImages: nextItems, coverImage: cover });
  }, [coverImage, onChange]);

  const processFiles = useCallback(async (rawFiles: File[]) => {
    if (rawFiles.length === 0 || uploadingRef.current) return;
    uploadingRef.current = true;
    setUploading(true);
    setProgress({ done: 0, total: rawFiles.length });
    setFailures([]);

    const results: Array<{ url: string } | { error: string }> = new Array(rawFiles.length);
    let cursor = 0;
    let done = 0;

    const worker = async () => {
      while (cursor < rawFiles.length) {
        const index = cursor++;
        const file = rawFiles[index];
        try {
          const invalid = validateImageFile(file);
          if (invalid) {
            results[index] = { error: invalid };
            continue;
          }
          let fileToUpload = file;
          if (file.size > MAX_FILE_SIZE) {
            try {
              fileToUpload = await compressImage(file);
            } catch {
              results[index] = { error: '图片超过 10MB，且自动压缩失败，请换一张更小的图片' };
              continue;
            }
            if (fileToUpload.size > MAX_FILE_SIZE) {
              results[index] = { error: '图片超过 10MB，压缩后仍超出限制，请换一张更小的图片' };
              continue;
            }
          }
          const uploaded = await uploadMedia(fileToUpload);
          results[index] = { url: uploaded.url };
        } catch (err: unknown) {
          results[index] = { error: getFriendlyErrorMessage(err, '图片上传失败，请重试') };
        } finally {
          done += 1;
          setProgress({ done, total: rawFiles.length });
        }
      }
    };

    try {
      await Promise.all(Array.from({ length: Math.min(3, rawFiles.length) }, () => worker()));
      const existingUrls = new Set(itemsRef.current.map((item) => item.url));
      const appended: WorkImageDraftItem[] = [];
      const failed: FailedUploadItem[] = [];

      rawFiles.forEach((file, index) => {
        const result = results[index];
        if ('url' in result) {
          if (!existingUrls.has(result.url)) {
            existingUrls.add(result.url);
            appended.push({ url: result.url, isFeatured: false, inGallery: true });
          }
        } else {
          failed.push({ file, reason: result.error });
        }
      });

      if (appended.length > 0) {
        commitItems([...itemsRef.current, ...appended], coverImage);
      }
      setFailures(failed);
    } finally {
      uploadingRef.current = false;
      setUploading(false);
      setProgress(null);
    }
  }, [commitItems, coverImage]);

  const handleInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length > 0) void processFiles(files);
  }, [processFiles]);

  const handleLibrarySelect = useCallback((urls: string[]) => {
    const existing = new Set(itemsRef.current.map((item) => item.url));
    const appended: WorkImageDraftItem[] = [];
    for (const url of urls) {
      if (!existing.has(url)) {
        existing.add(url);
        appended.push({ url, isFeatured: false, inGallery: true });
      }
    }
    if (appended.length > 0) {
      commitItems([...itemsRef.current, ...appended], coverImage);
    }
    setBrowserOpen(false);
  }, [commitItems, coverImage]);

  const handleSetCover = (url: string) => {
    commitItems(items.map((item) => (item.url === url ? { ...item, inGallery: true } : item)), url);
  };

  const handlePatchItem = (index: number, patch: Partial<WorkImageDraftItem>) => {
    commitItems(items.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  };

  const handleMove = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    [next[index], next[target]] = [next[target], next[index]];
    commitItems(next);
  };

  const handleRemove = (index: number) => {
    const removedUrl = items[index]?.url;
    const next = items.filter((_, i) => i !== index);
    const nextCover = coverImage && coverImage !== removedUrl && next.some((item) => item.url === coverImage)
      ? coverImage
      : '';
    onChange({ workImages: next, coverImage: nextCover });
  };

  const effectiveCoverUrl = resolveCoverUrl(items, coverImage);
  const manualCoverIndex = coverImage ? items.findIndex((item) => item.url === coverImage) : -1;
  const effectiveCoverIndex = items.findIndex((item) => item.url === effectiveCoverUrl);
  const coverStatusText = items.length === 0
    ? '暂无图片：添加第 1 张后默认作为封面'
    : manualCoverIndex >= 0
      ? `封面：第 ${manualCoverIndex + 1} 张（手动指定）`
      : `封面：第 ${Math.max(1, effectiveCoverIndex + 1)} 张（默认）`;

  return (
    <Box>
      <Typography variant="body2" sx={{ color: 'text.secondary', fontSize: '0.82rem', lineHeight: 1.7, mb: 1.5 }}>
        上传/选择组图图片后可指定某张为封面（不指定默认第 1 张）；封面会出现在画廊展墙，另可单独勾选每张是否「上首页精选」与是否「上画廊展墙」。单张作品只加 1 张图即可。
      </Typography>
      <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mb: 2, lineHeight: 1.6 }}>
        提示：组内「首页精选」需开启下方发布设置的作品「精选」开关后生效；仅 1 张图保存时自动以作品「精选」开关和展墙展示为准。移动顺序不会改变已指定的封面。
      </Typography>

      <Box
        sx={{
          display: 'flex', alignItems: 'center', gap: 2, p: 1.5, mb: 2,
          bgcolor: '#0d0d0d', border: '1px solid #262626', borderRadius: 1,
        }}
      >
        <Box sx={{ width: 96, height: 64, flexShrink: 0, bgcolor: '#151515', overflow: 'hidden', borderRadius: '2px' }}>
          {effectiveCoverUrl && (
            <ResponsiveImage
              key={effectiveCoverUrl}
              src={getThumbUrl(effectiveCoverUrl)}
              fallbackSrc={effectiveCoverUrl}
              alt="当前封面预览"
              lazy={false}
              sx={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
            />
          )}
        </Box>
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.86rem' }}>
            {coverStatusText}
          </Typography>
          <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', overflowWrap: 'anywhere' }}>
            {effectiveCoverUrl || '未设置封面'}
          </Typography>
        </Box>
      </Box>

      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ mb: 2 }}>
        <Button
          variant="contained"
          startIcon={<UploadFile />}
          disabled={uploading}
          onClick={() => fileInputRef.current?.click()}
          sx={{ flex: { sm: 1 }, minHeight: 40 }}
        >
          批量上传图片
        </Button>
        <Button
          variant="outlined"
          startIcon={<PhotoLibrary />}
          disabled={uploading}
          onClick={() => setBrowserOpen(true)}
          sx={{ flex: { sm: 1 }, minHeight: 40 }}
        >
          从媒体库多选
        </Button>
      </Stack>
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp,image/gif"
        onChange={handleInputChange}
        style={{ display: 'none' }}
      />

      {uploading && progress && (
        <Box sx={{ mb: 2, p: 1.5, bgcolor: '#0d0d0d', border: '1px solid #262626', borderRadius: 1 }}>
          <Typography variant="body2" sx={{ color: 'text.secondary', mb: 1, fontSize: '0.82rem' }}>
            {`正在上传 ${Math.min(progress.done + 1, progress.total)}/${progress.total}...（已完成 ${progress.done}/${progress.total}）`}
          </Typography>
          <LinearProgress
            variant="determinate"
            value={progress.total ? (progress.done / progress.total) * 100 : 0}
            sx={{ '& .MuiLinearProgress-bar': { bgcolor: 'primary.main' } }}
          />
        </Box>
      )}

      {failures.length > 0 && (
        <Alert
          severity="warning"
          sx={{ mb: 2, bgcolor: 'rgba(224,164,88,0.08)', color: 'text.primary' }}
          onClose={() => setFailures([])}
          action={
            <Button
              size="small"
              color="inherit"
              startIcon={<Refresh />}
              disabled={uploading}
              onClick={() => void processFiles(failures.map((f) => f.file))}
              sx={{ whiteSpace: 'nowrap' }}
            >
              重试失败项
            </Button>
          }
        >
          <Typography variant="body2" sx={{ fontWeight: 600, mb: 0.5 }}>
            {`${failures.length} 张图片未能加入组图`}
          </Typography>
          {failures.map(({ file, reason }) => (
            <Typography key={`${file.name}-${file.size}`} variant="caption" sx={{ display: 'block', color: 'text.secondary' }}>
              {`${file.name}：${reason}`}
            </Typography>
          ))}
        </Alert>
      )}

      {error && (
        <Typography variant="caption" sx={{ color: 'error.main', display: 'block', mb: 1.5 }}>
          {error}
        </Typography>
      )}

      {items.length === 0 ? (
        <Box sx={{ border: '1px dashed #333', borderRadius: 1, py: 4, px: 2, textAlign: 'center', mb: 1 }}>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>暂未添加组图图片</Typography>
        </Box>
      ) : (
        <Grid container spacing={1.5}>
          {items.map((item, index) => {
            const isCover = item.url === effectiveCoverUrl;
            return (
              <Grid key={item.url} size={{ xs: 12, sm: 6, md: 4 }}>
                <Box
                  data-testid={`work-image-card-${index}`}
                  data-url={item.url}
                  sx={{
                    border: isCover ? '1px solid rgba(224,164,88,0.55)' : '1px solid #2a2a2a',
                    bgcolor: '#0d0d0d',
                    borderRadius: 1,
                    overflow: 'hidden',
                  }}
                >
                  <Box sx={{ position: 'relative', height: 120, bgcolor: '#141414' }}>
                    <ResponsiveImage
                      key={item.url}
                      src={getThumbUrl(item.url)}
                      fallbackSrc={item.url}
                      alt={`组图第 ${index + 1} 张`}
                      lazy={false}
                      sx={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                    />
                    <Box sx={{ position: 'absolute', top: 6, left: 6 }}>
                      <TagChip label={`${index + 1}`} variant="media" sx={{ height: 22, px: '8px' }} />
                    </Box>
                    {isCover && (
                      <Box
                        sx={{
                          position: 'absolute', top: 6, right: 6, height: 22, px: 1,
                          display: 'inline-flex', alignItems: 'center', gap: 0.4,
                          bgcolor: '#E0A458', color: '#101010', borderRadius: '2px',
                          fontSize: '0.72rem', fontWeight: 700,
                        }}
                      >
                        <Star sx={{ fontSize: 13 }} />
                        封面
                      </Box>
                    )}
                  </Box>

                  <Box sx={{ p: 1.25 }}>
                    <Button
                      fullWidth
                      size="small"
                      variant={isCover ? 'contained' : 'outlined'}
                      disabled={isCover || uploading}
                      onClick={() => handleSetCover(item.url)}
                      aria-label={`设为封面 第 ${index + 1} 张`}
                      sx={{ minHeight: 32, mb: 1, fontSize: '0.78rem' }}
                    >
                      {isCover ? '当前封面' : '设为封面'}
                    </Button>

                    <Stack direction="row" flexWrap="wrap" useFlexGap spacing={0} sx={{ mb: 0.5 }}>
                      <FormControlLabel
                        sx={{ mr: 1.5, opacity: !workIsFeatured && item.isFeatured ? 0.7 : 1 }}
                        title={workIsFeatured ? '上首页精选' : '已勾选，需开启作品「精选」总开关后生效'}
                        control={
                          <Checkbox
                            size="small"
                            checked={item.isFeatured}
                            onChange={(e) => handlePatchItem(index, { isFeatured: e.target.checked })}
                            sx={{ p: 0.5, color: 'text.secondary', '&.Mui-checked': { color: 'primary.main' } }}
                          />
                        }
                        label={<Typography sx={{ fontSize: '0.8rem' }}>首页精选</Typography>}
                      />
                      <FormControlLabel
                        title={isCover ? '封面默认在展墙展示' : '上画廊展墙'}
                        control={
                          <Checkbox
                            size="small"
                            checked={isCover || item.inGallery}
                            disabled={isCover}
                            onChange={(e) => handlePatchItem(index, { inGallery: e.target.checked })}
                            sx={{ p: 0.5, color: 'text.secondary', '&.Mui-checked': { color: 'primary.main' } }}
                          />
                        }
                        label={<Typography sx={{ fontSize: '0.8rem' }}>画廊展墙</Typography>}
                      />
                    </Stack>
                    {isCover && (
                      <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', fontSize: '0.7rem', mb: 0.5 }}>
                        封面默认在展墙展示
                      </Typography>
                    )}
                    {!workIsFeatured && item.isFeatured && (
                      <Typography variant="caption" sx={{ color: 'primary.main', display: 'block', fontSize: '0.7rem', mb: 0.5 }}>
                        需开启作品「精选」开关后生效
                      </Typography>
                    )}

                    <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ borderTop: '1px solid #1e1e1e', pt: 0.5, mt: 0.5 }}>
                      <Stack direction="row" spacing={0.25}>
                        <IconButton
                          size="small"
                          title="上移"
                          aria-label={`上移第 ${index + 1} 张`}
                          disabled={index === 0}
                          onClick={() => handleMove(index, -1)}
                          sx={{ minWidth: 36, minHeight: 36, color: 'text.secondary' }}
                        >
                          <ArrowUpward fontSize="small" />
                        </IconButton>
                        <IconButton
                          size="small"
                          title="下移"
                          aria-label={`下移第 ${index + 1} 张`}
                          disabled={index === items.length - 1}
                          onClick={() => handleMove(index, 1)}
                          sx={{ minWidth: 36, minHeight: 36, color: 'text.secondary' }}
                        >
                          <ArrowDownward fontSize="small" />
                        </IconButton>
                      </Stack>
                      <IconButton
                        size="small"
                        title="移出组图（不删除媒体库文件）"
                        aria-label="移出该图"
                        onClick={() => handleRemove(index)}
                        sx={{ minWidth: 36, minHeight: 36, color: '#E08E86', '&:hover': { bgcolor: 'rgba(224,142,134,0.1)' } }}
                      >
                        <Delete fontSize="small" />
                      </IconButton>
                    </Stack>
                  </Box>
                </Box>
              </Grid>
            );
          })}
        </Grid>
      )}

      <MediaBrowser
        open={browserOpen}
        onClose={() => setBrowserOpen(false)}
        onSelect={() => {}}
        multiple
        excludeUrls={items.map((item) => item.url)}
        onSelectMultiple={handleLibrarySelect}
      />
    </Box>
  );
};

export default MultiImageUploader;
