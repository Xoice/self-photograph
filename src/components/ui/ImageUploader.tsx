import { useState, useRef, useCallback, useEffect } from 'react';
import { Box, Typography, IconButton, LinearProgress, Stack, Button, Dialog, DialogTitle, DialogContent, DialogActions, TextField, Alert } from '@mui/material';
import { Delete, AddPhotoAlternate, PhotoLibrary, Refresh } from '@mui/icons-material';
import { uploadMedia, type UploadResult } from '@/api/media';
import { compressImage } from '@/utils/imageCompress';
import { getFriendlyErrorMessage } from '@/utils/error';
import ImageCropper from './ImageCropper';
import MediaBrowser from './MediaBrowser';
import ResponsiveImage from './ResponsiveImage';

interface ImageUploaderProps {
  value: string;
  onChange: (url: string) => void;
  label?: string;
  aspectRatio?: number;
  enableCrop?: boolean;
}

const ALLOWED_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
const ALLOWED_EXT_RE = /\.(jpe?g|png|webp|gif)$/i;

function validateImageFile(file: File): string | null {
  const isSvg = file.type === 'image/svg+xml' || /\.svg$/i.test(file.name);
  if (isSvg) return '不支持 SVG，请上传 JPG/PNG/WebP/GIF 格式的图片';
  if (!ALLOWED_MIMES.has(file.type.toLowerCase()) && !ALLOWED_EXT_RE.test(file.name)) {
    return '不支持的文件格式，请上传 JPG、PNG、WebP 或 GIF 图片';
  }
  return null;
}

const ImageUploader = ({ value, onChange, label = '上传图片', aspectRatio = 16 / 9, enableCrop = true }: ImageUploaderProps) => {
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [errorKind, setErrorKind] = useState<'upload' | 'validation'>('upload');
  const [dragOver, setDragOver] = useState(false);
  const [cropFile, setCropFile] = useState<File | null>(null);
  const [cropCustomName, setCropCustomName] = useState('');
  const [browserOpen, setBrowserOpen] = useState(false);
  const [compressing, setCompressing] = useState(false);
  const [renameDialog, setRenameDialog] = useState<{ file: File; name: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const progressTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const lastUploadRef = useRef<{ file: File; customName?: string } | null>(null);

  useEffect(() => {
    return () => { if (progressTimerRef.current) clearTimeout(progressTimerRef.current); };
  }, []);

  const doUpload = useCallback(async (file: File, customName?: string) => {
    if (progressTimerRef.current) clearTimeout(progressTimerRef.current);
    lastUploadRef.current = { file, customName };
    setUploading(true);
    setError('');
    setProgress(0);
    try {
      const result: UploadResult = await uploadMedia(file, customName, (event) => {
        if (event.total) {
          setProgress(Math.min(100, Math.round((event.loaded / event.total) * 100)));
        }
      });
      setProgress(100);
      lastUploadRef.current = null;
      onChange(result.url);
    } catch (err: unknown) {
      setErrorKind('upload');
      setError(getFriendlyErrorMessage(err, '图片上传失败，请重试'));
      setProgress(0);
    } finally {
      setUploading(false);
      progressTimerRef.current = setTimeout(() => setProgress(0), 800);
    }
  }, [onChange]);

  const handleRetry = useCallback(() => {
    const last = lastUploadRef.current;
    if (!last || uploading) return;
    doUpload(last.file, last.customName);
  }, [doUpload, uploading]);

  const handleFile = useCallback(async (rawFile: File) => {
    const invalidMsg = validateImageFile(rawFile);
    if (invalidMsg) {
      setErrorKind('validation');
      setError(invalidMsg);
      lastUploadRef.current = null;
      return;
    }

    setError('');
    let file = rawFile;
    if (file.size > 10 * 1024 * 1024) {
      setCompressing(true);
      try {
        file = await compressImage(file);
      } catch {
        setErrorKind('validation');
        setError('图片超过 10MB，且自动压缩失败，请换一张更小的图片');
        setCompressing(false);
        return;
      }
      setCompressing(false);
      if (file.size > 10 * 1024 * 1024) {
        setErrorKind('validation');
        setError('图片超过 10MB，压缩后仍超出限制，请换一张更小的图片');
        return;
      }
    }

    // GIF 动图走 Canvas 裁剪/压缩会丢帧，自动跳过裁剪直接走上传（重命名确认）
    if (enableCrop && file.type !== 'image/gif' && !/\.gif$/i.test(file.name)) {
      setCropCustomName(file.name);
      setCropFile(file);
    } else {
      setRenameDialog({ file, name: file.name });
    }
  }, [enableCrop]);

  const handleCropDone = useCallback((croppedFile: File) => {
    const name = cropCustomName.trim() || undefined;
    setCropFile(null);
    doUpload(croppedFile, name);
  }, [cropCustomName, doUpload]);

  const handleSkipCrop = useCallback(() => {
    if (!cropFile) return;
    const name = cropCustomName.trim() || undefined;
    const targetFile = cropFile;
    setCropFile(null);
    doUpload(targetFile, name);
  }, [cropCustomName, cropFile, doUpload]);

  const handleRenameConfirm = useCallback(() => {
    if (!renameDialog) return;
    const name = renameDialog.name.trim();
    const finalFile = name && name !== renameDialog.file.name
      ? new File([renameDialog.file], name, { type: renameDialog.file.type })
      : renameDialog.file;
    setRenameDialog(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    doUpload(finalFile, name || undefined);
  }, [doUpload, renameDialog]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  }, [handleFile]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(true);
  }, []);

  const handleDragLeave = useCallback(() => {
    setDragOver(false);
  }, []);

  const handleInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) handleFile(file);
  }, [handleFile]);

  const handleRemove = useCallback(() => {
    onChange('');
    setError('');
  }, [onChange]);

  const handleBrowserSelect = useCallback((url: string) => {
    onChange(url);
    setBrowserOpen(false);
  }, [onChange]);

  const errorAlert = error ? (
    <Alert
      severity="error"
      sx={{ mt: 1.5, alignItems: 'center', bgcolor: 'rgba(244,67,54,0.1)' }}
      action={errorKind === 'upload' && lastUploadRef.current ? (
        <Button
          color="inherit"
          size="small"
          startIcon={<Refresh />}
          onClick={handleRetry}
          disabled={uploading}
          sx={{ textTransform: 'none', whiteSpace: 'nowrap', fontWeight: 600 }}
        >
          重试上传
        </Button>
      ) : undefined}
    >
      {error}
    </Alert>
  ) : null;

  return (
    <>
      {value ? (
        <Box>
          {label && (
            <Typography variant="body2" sx={{ color: 'text.secondary', mb: 1 }}>{label}</Typography>
          )}
          <Box sx={{ position: 'relative', borderRadius: 1, overflow: 'hidden', border: '1px solid #333' }}>
            <ResponsiveImage
              src={value}
              alt="预览"
              fallbackSrc={value}
              lazy={false}
              sx={{ width: '100%', height: 'auto', maxHeight: 300, objectFit: 'contain', display: 'block', bgcolor: '#0a0a0a' }}
            />
            <IconButton
              onClick={handleRemove}
              aria-label="移除图片"
              sx={{
                position: 'absolute',
                top: 8,
                right: 8,
                bgcolor: 'rgba(0,0,0,0.7)',
                color: '#f44336',
                '&:hover': { bgcolor: 'rgba(244,67,54,0.2)' },
              }}
              size="small"
            >
              <Delete fontSize="small" />
            </IconButton>
          </Box>
          {uploading && (
            <Box sx={{ mt: 1 }}>
              <LinearProgress
                variant={progress > 0 ? 'determinate' : 'indeterminate'}
                value={progress}
                sx={{ '& .MuiLinearProgress-bar': { bgcolor: 'primary.main' } }}
              />
            </Box>
          )}
          <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
            <Typography
              variant="body2"
              onClick={() => !uploading && fileInputRef.current?.click()}
              sx={{ color: 'text.secondary', cursor: 'pointer', '&:hover': { color: 'primary.main' } }}
            >
              重新上传
            </Typography>
            <Typography variant="body2" sx={{ color: '#555' }}>|</Typography>
            <Typography
              variant="body2"
              onClick={() => setBrowserOpen(true)}
              sx={{ color: 'text.secondary', cursor: 'pointer', '&:hover': { color: 'primary.main' } }}
            >
              从媒体库选择
            </Typography>
          </Stack>
        </Box>
      ) : (
        <Box>
          {label && (
            <Typography variant="body2" sx={{ color: 'text.secondary', mb: 1 }}>{label}</Typography>
          )}
          <Box
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            sx={{
              border: '2px dashed',
              borderColor: dragOver ? 'primary.main' : '#333',
              borderRadius: 1,
              p: 3,
              textAlign: 'center',
              transition: 'all 0.3s',
              bgcolor: dragOver ? 'rgba(224,164,88,0.05)' : 'transparent',
              '&:hover': { borderColor: 'primary.main', bgcolor: 'rgba(224,164,88,0.05)' },
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              minHeight: 100,
            }}
          >
            {uploading || compressing ? (
              <Box sx={{ width: '100%' }}>
                <Typography variant="body2" sx={{ color: 'text.secondary', mb: 2 }}>
                  {compressing ? '正在压缩图片...' : `上传中... ${progress}%`}
                </Typography>
                <LinearProgress
                  variant={progress > 0 ? 'determinate' : 'indeterminate'}
                  value={progress}
                  sx={{ '& .MuiLinearProgress-bar': { bgcolor: 'primary.main' } }}
                />
              </Box>
            ) : (
              <Stack spacing={1.5} alignItems="center">
                <AddPhotoAlternate sx={{ fontSize: 40, color: 'text.secondary' }} />
                <Stack direction="row" spacing={1}>
                  <Button
                    size="small"
                    startIcon={<AddPhotoAlternate />}
                    onClick={() => fileInputRef.current?.click()}
                    sx={{ textTransform: 'none', color: 'text.secondary' }}
                  >
                    上传新图
                  </Button>
                  <Button
                    size="small"
                    startIcon={<PhotoLibrary />}
                    onClick={() => setBrowserOpen(true)}
                    sx={{ textTransform: 'none', color: 'text.secondary' }}
                  >
                    从媒体库选择
                  </Button>
                </Stack>
                <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                  支持拖拽上传；支持 JPG、PNG、WebP、GIF，最大 10MB（超大图自动压缩）
                </Typography>
              </Stack>
            )}
          </Box>
        </Box>
      )}

      {errorAlert}

      <input
        ref={fileInputRef}
        type="file"
        accept=".jpg,.jpeg,.png,.webp,.gif,image/jpeg,image/png,image/webp,image/gif"
        onChange={handleInputChange}
        style={{ display: 'none' }}
      />

      <ImageCropper
        file={cropFile}
        onCrop={handleCropDone}
        onCancel={() => {
          setCropFile(null);
          if (fileInputRef.current) fileInputRef.current.value = '';
        }}
        aspectRatio={aspectRatio}
        onSkip={handleSkipCrop}
        customName={cropCustomName}
        onCustomNameChange={setCropCustomName}
      />

      <MediaBrowser
        open={browserOpen}
        onClose={() => setBrowserOpen(false)}
        onSelect={handleBrowserSelect}
      />

      <Dialog
        open={!!renameDialog}
        onClose={() => {
          setRenameDialog(null);
          if (fileInputRef.current) fileInputRef.current.value = '';
        }}
        maxWidth="xs"
        fullWidth
      >
        <Box component="form" onSubmit={(e) => { e.preventDefault(); handleRenameConfirm(); }}>
          <DialogTitle>确认上传图片</DialogTitle>
          <DialogContent>
            <TextField
              autoFocus
              fullWidth
              label="文件名"
              value={renameDialog?.name || ''}
              onChange={(e) => setRenameDialog((prev) => prev ? { ...prev, name: e.target.value } : prev)}
              inputRef={(el: HTMLInputElement | null) => { if (el) el.select(); }}
              sx={{ mt: 1 }}
              helperText="可修改文件名，按 Enter 直接上传"
            />
          </DialogContent>
          <DialogActions>
            <Button type="button" onClick={() => {
              setRenameDialog(null);
              if (fileInputRef.current) fileInputRef.current.value = '';
            }}>
              取消
            </Button>
            <Button type="submit" variant="contained" sx={{ bgcolor: 'primary.main', color: '#000' }}>
              确认上传
            </Button>
          </DialogActions>
        </Box>
      </Dialog>
    </>
  );
};

export default ImageUploader;
