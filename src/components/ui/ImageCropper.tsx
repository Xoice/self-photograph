import { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { Box, Button, Stack, Dialog, DialogTitle, DialogContent, DialogActions, Slider, Typography, TextField } from '@mui/material';

interface ImageCropperProps {
  file: File | null;
  onCrop: (file: File) => void;
  onCancel: () => void;
  aspectRatio?: number;
  /** 跳过裁剪，直接上传原图（或由调用方压缩后的图） */
  onSkip?: () => void;
  /** 自定义文件名（显示在裁剪弹窗内，避免再弹一次重命名框） */
  customName?: string;
  onCustomNameChange?: (name: string) => void;
  /** 上传/导出进行中时禁用按钮 */
  submitting?: boolean;
}

const ORIGINAL_RATIO = -1;

const presetRatios = [
  { label: '自由', value: 0 },
  { label: '原比例', value: ORIGINAL_RATIO },
  { label: '1:1', value: 1 },
  { label: '4:3', value: 4 / 3 },
  { label: '16:9', value: 16 / 9 },
];

interface ImageBounds {
  x: number;
  y: number;
  offsetX: number;
  offsetY: number;
  width: number;
  height: number;
}

interface CropArea {
  x: number;
  y: number;
  width: number;
  height: number;
}

type HandleId = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

interface DragState {
  mode: 'move' | 'resize';
  handle?: HandleId;
  startClientX: number;
  startClientY: number;
  origin: CropArea;
}

const MIN_CROP_SIZE = 40;

function getImageBounds(img: HTMLImageElement, containerWidth: number, containerHeight: number): ImageBounds {
  const imgRatio = (img.naturalWidth || img.width) / (img.naturalHeight || img.height);
  const containerRatio = containerWidth / containerHeight;

  let displayWidth: number;
  let displayHeight: number;

  if (imgRatio > containerRatio) {
    displayWidth = containerWidth;
    displayHeight = containerWidth / imgRatio;
  } else {
    displayHeight = containerHeight;
    displayWidth = containerHeight * imgRatio;
  }

  const offsetX = (containerWidth - displayWidth) / 2;
  const offsetY = (containerHeight - displayHeight) / 2;
  return { x: offsetX, y: offsetY, offsetX, offsetY, width: displayWidth, height: displayHeight };
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function buildInitialCrop(bounds: ImageBounds, ratio: number): CropArea {
  const effectiveRatio = ratio === ORIGINAL_RATIO
    ? bounds.width / bounds.height
    : ratio > 0 ? ratio : bounds.width / bounds.height;

  let cropW = ratio === 0 ? bounds.width * 0.8 : bounds.width * 0.8;
  let cropH = cropW / effectiveRatio;
  if (cropH > bounds.height * 0.9) {
    cropH = bounds.height * 0.9;
    cropW = cropH * effectiveRatio;
  }

  const scale = Math.min(1, bounds.width / cropW, bounds.height / cropH);
  cropW *= scale;
  cropH *= scale;

  return {
    x: bounds.x + (bounds.width - cropW) / 2,
    y: bounds.y + (bounds.height - cropH) / 2,
    width: cropW,
    height: cropH,
  };
}

function computeResizedCrop(origin: CropArea, handle: HandleId, dx: number, dy: number, ratio: number, bounds: ImageBounds): CropArea {
  const lockRatio = ratio !== 0;
  const effectiveRatio = ratio === ORIGINAL_RATIO
    ? origin.width / origin.height
    : ratio;

  const east = handle.includes('e');
  const west = handle.includes('w');
  const south = handle.includes('s');
  const north = handle.includes('n');

  const maxLeft = origin.x + origin.width - MIN_CROP_SIZE;
  const minLeft = bounds.x;
  const maxTop = origin.y + origin.height - MIN_CROP_SIZE;
  const minTop = bounds.y;
  const maxRight = bounds.x + bounds.width;
  const minRight = origin.x + MIN_CROP_SIZE;
  const maxBottom = bounds.y + bounds.height;
  const minBottom = origin.y + MIN_CROP_SIZE;

  let left = east ? origin.x : west ? clamp(origin.x + dx, minLeft, maxLeft) : origin.x;
  let right = east ? clamp(origin.x + origin.width + dx, minRight, maxRight) : origin.x + origin.width;
  let top = south ? origin.y : north ? clamp(origin.y + dy, minTop, maxTop) : origin.y;
  let bottom = south ? clamp(origin.y + origin.height + dy, minBottom, maxBottom) : origin.y + origin.height;

  if (lockRatio && effectiveRatio > 0) {
    if (east || west) {
      const anchorTop = north ? bottom : top;
      let h = (right - left) / effectiveRatio;
      if (h > bounds.height) {
        h = bounds.height;
      }
      let nextTop = north ? anchorTop - h : anchorTop;
      let nextBottom = north ? anchorTop : anchorTop + h;
      if (nextTop < bounds.y) {
        nextBottom += bounds.y - nextTop;
        nextTop = bounds.y;
      }
      if (nextBottom > bounds.y + bounds.height) {
        const overflow = nextBottom - (bounds.y + bounds.height);
        nextBottom -= overflow;
        nextTop -= overflow;
        if (nextTop < bounds.y) {
          const w = (nextBottom - Math.max(nextTop, bounds.y)) * effectiveRatio;
          if (east) right = left + w; else left = right - w;
        }
      }
      if (nextTop >= bounds.y && nextBottom <= bounds.y + bounds.height && nextBottom - nextTop >= MIN_CROP_SIZE) {
        top = nextTop;
        bottom = nextBottom;
      } else {
        left = origin.x;
        right = origin.x + origin.width;
        top = origin.y;
        bottom = origin.y + origin.height;
      }
    } else if (north || south) {
      const anchorLeft = west ? right : left;
      let w = (bottom - top) * effectiveRatio;
      if (w > bounds.width) w = bounds.width;
      let nextLeft = west ? anchorLeft - w : anchorLeft;
      let nextRight = west ? anchorLeft : anchorLeft + w;
      if (nextLeft < bounds.x) {
        nextRight += bounds.x - nextLeft;
        nextLeft = bounds.x;
      }
      if (nextRight > bounds.x + bounds.width) {
        const overflow = nextRight - (bounds.x + bounds.width);
        nextRight -= overflow;
        nextLeft -= overflow;
      }
      if (nextLeft >= bounds.x && nextRight <= bounds.x + bounds.width && nextRight - nextLeft >= MIN_CROP_SIZE) {
        left = nextLeft;
        right = nextRight;
      }
    }
  }

  const width = Math.max(MIN_CROP_SIZE, right - left);
  const height = Math.max(MIN_CROP_SIZE, bottom - top);
  return {
    x: clamp(left, bounds.x, bounds.x + bounds.width - width),
    y: clamp(top, bounds.y, bounds.y + bounds.height - height),
    width: Math.min(width, bounds.width),
    height: Math.min(height, bounds.height),
  };
}

function applyZoom(crop: CropArea, prevScale: number, nextScale: number, ratio: number, bounds: ImageBounds): CropArea {
  const ratioFactor = nextScale / prevScale;
  const effectiveRatio = ratio === ORIGINAL_RATIO ? crop.width / crop.height : ratio;
  let width = crop.width / ratioFactor;
  let height = ratio > 0 || effectiveRatio > 0 ? width / effectiveRatio : crop.height / ratioFactor;
  const scale = Math.min(1, bounds.width / width, bounds.height / height);
  width = Math.max(MIN_CROP_SIZE, width * scale);
  height = Math.max(MIN_CROP_SIZE, height * scale);

  const cx = crop.x + crop.width / 2;
  const cy = crop.y + crop.height / 2;
  const x = clamp(cx - width / 2, bounds.x, bounds.x + bounds.width - width);
  const y = clamp(cy - height / 2, bounds.y, bounds.y + bounds.height - height);
  return { x, y, width, height };
}

const ImageCropper = ({
  file,
  onCrop,
  onCancel,
  aspectRatio = 0,
  onSkip,
  customName,
  onCustomNameChange,
  submitting = false,
}: ImageCropperProps) => {
  const imageSrc = useMemo(() => (file ? URL.createObjectURL(file) : ''), [file]);
  const [ratio, setRatio] = useState(aspectRatio);
  const [prevAspectRatio, setPrevAspectRatio] = useState(aspectRatio);
  const [prevFile, setPrevFile] = useState(file);
  const [cropArea, setCropArea] = useState<CropArea>({ x: 0, y: 0, width: 0, height: 0 });
  const [bounds, setBounds] = useState<ImageBounds>({ x: 0, y: 0, offsetX: 0, offsetY: 0, width: 0, height: 0 });
  const [zoom, setZoom] = useState(1);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const boundsRef = useRef<ImageBounds>(bounds);
  const dragRef = useRef<DragState | null>(null);

  if (prevFile !== file) {
    setPrevFile(file);
    setRatio(aspectRatio);
    setPrevAspectRatio(aspectRatio);
    setZoom(1);
  } else if (prevAspectRatio !== aspectRatio) {
    setPrevAspectRatio(aspectRatio);
    setRatio(aspectRatio);
    setZoom(1);
  }

  useEffect(() => {
    return () => { if (imageSrc) URL.revokeObjectURL(imageSrc); };
  }, [imageSrc]);

  const ratioRef = useRef(ratio);
  useEffect(() => { ratioRef.current = ratio; }, [ratio]);

  const handleImageLoad = useCallback(() => {
    const img = imgRef.current;
    const container = containerRef.current;
    if (!img || !container || !img.naturalWidth) return;
    const b = getImageBounds(img, container.clientWidth, container.clientHeight);
    boundsRef.current = b;
    setBounds(b);
    setCropArea(buildInitialCrop(b, ratioRef.current));
  }, []);

  useEffect(() => {
    const onMove = (clientX: number, clientY: number) => {
      const drag = dragRef.current;
      if (!drag) return;
      const dx = clientX - drag.startClientX;
      const dy = clientY - drag.startClientY;
      const b = boundsRef.current;
      if (drag.mode === 'move') {
        const newX = clamp(drag.origin.x + dx, b.x, b.x + b.width - drag.origin.width);
        const newY = clamp(drag.origin.y + dy, b.y, b.y + b.height - drag.origin.height);
        setCropArea({ ...drag.origin, x: newX, y: newY });
      } else if (drag.handle) {
        setCropArea(computeResizedCrop(drag.origin, drag.handle, dx, dy, ratio, b));
      }
    };
    const onEnd = () => { dragRef.current = null; };
    const onMouseMove = (e: MouseEvent) => onMove(e.clientX, e.clientY);
    const onTouchMove = (e: TouchEvent) => {
      if (!dragRef.current) return;
      e.preventDefault();
      const t = e.touches[0];
      if (t) onMove(t.clientX, t.clientY);
    };
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onEnd);
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('touchend', onEnd);
    window.addEventListener('touchcancel', onEnd);
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onEnd);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onEnd);
      window.removeEventListener('touchcancel', onEnd);
    };
  }, [ratio]);

  const startMove = useCallback((clientX: number, clientY: number) => {
    if (submitting || cropArea.width <= 0) return;
    dragRef.current = {
      mode: 'move',
      startClientX: clientX,
      startClientY: clientY,
      origin: { ...cropArea },
    };
  }, [cropArea, submitting]);

  const startResize = useCallback((handle: HandleId, clientX: number, clientY: number) => {
    if (submitting || cropArea.width <= 0) return;
    dragRef.current = {
      mode: 'resize',
      handle,
      startClientX: clientX,
      startClientY: clientY,
      origin: { ...cropArea },
    };
  }, [cropArea, submitting]);

  const handleZoomChange = (_: Event, value: number | number[]) => {
    const nextZoom = Array.isArray(value) ? value[0] : value;
    if (!nextZoom) return;
    const prev = zoom;
    
    setZoom(nextZoom);
    setCropArea((prevCrop) => applyZoom(prevCrop, prev, nextZoom, ratio, boundsRef.current));
  };

  const handleCrop = useCallback(() => {
    const img = imgRef.current;
    const container = containerRef.current;
    if (!img || !container || cropArea.width <= 0 || cropArea.height <= 0) return;

    const canvas = canvasRef.current || document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const b = getImageBounds(img, container.clientWidth, container.clientHeight);
    const naturalW = img.naturalWidth || img.width;
    const naturalH = img.naturalHeight || img.height;
    const scaleX = naturalW / b.width;
    const scaleY = naturalH / b.height;

    let sx = clamp((cropArea.x - b.x) * scaleX, 0, naturalW);
    let sy = clamp((cropArea.y - b.y) * scaleY, 0, naturalH);
    let sw = clamp(cropArea.width * scaleX, 1, naturalW - sx);
    let sh = clamp(cropArea.height * scaleY, 1, naturalH - sy);

    if (ratio !== 0) {
      const effectiveRatio = ratio === ORIGINAL_RATIO ? naturalW / naturalH : ratio;
      if (sw / sh > effectiveRatio) {
        sw = sh * effectiveRatio;
      } else {
        sh = sw / effectiveRatio;
      }
      sx = clamp(sx + (cropArea.width * scaleX - sw) / 2, 0, naturalW - sw);
      sy = clamp(sy + (cropArea.height * scaleY - sh) / 2, 0, naturalH - sh);
    }

    canvas.width = Math.max(1, Math.round(sw));
    canvas.height = Math.max(1, Math.round(sh));
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);

    const isPng = file?.type === 'image/png';
    canvas.toBlob((blob) => {
      if (blob) {
        const outType = isPng ? 'image/png' : 'image/jpeg';
        const baseName = customName?.trim() || file?.name || (isPng ? 'cropped.png' : 'cropped.jpg');
        const ext = isPng ? '.png' : '.jpg';
        const outName = baseName.replace(/\.[^.]+$/, '') + ext;
        const croppedFile = new File([blob], outName, { type: outType });
        onCrop(croppedFile);
      }
    }, isPng ? 'image/png' : 'image/jpeg', isPng ? undefined : 0.92);
  }, [cropArea, customName, file, onCrop, ratio]);

  if (!file) return null;

  const handles: { id: HandleId; style: React.CSSProperties; cursor: string }[] = [
    { id: 'nw', style: { left: -6, top: -6 }, cursor: 'nwse-resize' },
    { id: 'n', style: { left: '50%', marginLeft: -6, top: -6 }, cursor: 'ns-resize' },
    { id: 'ne', style: { right: -6, top: -6 }, cursor: 'nesw-resize' },
    { id: 'e', style: { right: -6, top: '50%', marginTop: -6 }, cursor: 'ew-resize' },
    { id: 'se', style: { right: -6, bottom: -6 }, cursor: 'nwse-resize' },
    { id: 's', style: { left: '50%', marginLeft: -6, bottom: -6 }, cursor: 'ns-resize' },
    { id: 'sw', style: { left: -6, bottom: -6 }, cursor: 'nesw-resize' },
    { id: 'w', style: { left: -6, top: '50%', marginTop: -6 }, cursor: 'ew-resize' },
  ];

  return (
    <Dialog open={!!file} onClose={submitting ? undefined : onCancel} maxWidth="md" fullWidth>
      <DialogTitle>裁剪图片</DialogTitle>
      <DialogContent sx={{ pt: 3 }}>
        <Stack spacing={2}>
          {onCustomNameChange && (
            <TextField
              size="small"
              label="文件名"
              value={customName ?? ''}
              onChange={(e) => onCustomNameChange(e.target.value)}
              fullWidth
              disabled={submitting}
              helperText="保存到媒体库时显示的文件名"
            />
          )}

          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
            {presetRatios.map((preset) => (
              <Button
                key={preset.label}
                size="small"
                variant={ratio === preset.value ? 'contained' : 'outlined'}
                onClick={() => {
                  setZoom(1);
                  setRatio(preset.value);
                  const container = containerRef.current;
                  const img = imgRef.current;
                  if (container && img) {
                    const b = getImageBounds(img, container.clientWidth, container.clientHeight);
                    boundsRef.current = b;
                    setCropArea(buildInitialCrop(b, preset.value));
                  }
                }}
                disabled={submitting}
                sx={{
                  textTransform: 'none',
                  bgcolor: ratio === preset.value ? 'primary.main' : undefined,
                  color: ratio === preset.value ? '#000' : undefined,
                }}
              >
                {preset.label}
              </Button>
            ))}
          </Stack>

          <Box
            ref={containerRef}
            onTouchMove={(e) => { e.preventDefault(); }}
            sx={{
              position: 'relative',
              width: '100%',
              height: 400,
              bgcolor: '#0a0a0a',
              borderRadius: 1,
              overflow: 'hidden',
              touchAction: 'none',
              userSelect: 'none',
            }}
          >
            {imageSrc && (
              <Box
                component="img"
                ref={imgRef}
                src={imageSrc}
                onLoad={handleImageLoad}
                sx={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block', userSelect: 'none', pointerEvents: 'none' }}
                draggable={false}
                alt="待裁剪图片"
              />
            )}
            {cropArea.width > 0 && (
              <Box
                onMouseDown={(e) => {
                  if ((e.target as HTMLElement).dataset.handle) return;
                  e.preventDefault();
                  e.stopPropagation();
                  startMove(e.clientX, e.clientY);
                }}
                onTouchStart={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  const t = e.touches[0];
                  if (t) startMove(t.clientX, t.clientY);
                }}
                sx={{
                  position: 'absolute',
                  left: cropArea.x,
                  top: cropArea.y,
                  width: cropArea.width,
                  height: cropArea.height,
                  border: '2px solid #E0A458',
                  boxShadow: '0 0 0 9999px rgba(0,0,0,0.6)',
                  cursor: submitting ? 'default' : 'move',
                  boxSizing: 'border-box',
                }}
              >
                {handles.map((h) => (
                  <Box
                    key={h.id}
                    data-handle={h.id}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      startResize(h.id, e.clientX, e.clientY);
                    }}
                    onTouchStart={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      const t = e.touches[0];
                      if (t) startResize(h.id, t.clientX, t.clientY);
                    }}
                    sx={{
                      position: 'absolute',
                      width: 12,
                      height: 12,
                      bgcolor: '#E0A458',
                      border: '2px solid #111',
                      borderRadius: '50%',
                      cursor: h.cursor,
                      touchAction: 'none',
                      ...h.style,
                    }}
                  />
                ))}
              </Box>
            )}
          </Box>

          <Box sx={{ px: 1 }}>
            <Stack direction="row" justifyContent="space-between" alignItems="center">
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>缩放倍率</Typography>
              <Typography variant="caption" sx={{ color: 'text.secondary' }}>{Math.round(zoom * 100)}%</Typography>
            </Stack>
            <Slider
              value={zoom}
              min={0.5}
              max={2}
              step={0.05}
              onChange={handleZoomChange}
              disabled={submitting || bounds.width === 0}
              aria-label="缩放裁剪框"
              sx={{ color: 'primary.main' }}
            />
          </Box>
          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
            拖动取景框调整位置，拖动四角或四边手柄调整大小；或点击“跳过裁剪”直接上传原图。
          </Typography>
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2, flexWrap: 'wrap' }}>
        <Button onClick={onCancel} disabled={submitting}>取消</Button>
        <Box sx={{ flex: 1 }} />
        {onSkip && (
          <Button onClick={onSkip} disabled={submitting} variant="outlined" sx={{ color: 'text.primary', borderColor: '#444' }}>
            跳过裁剪
          </Button>
        )}
        <Button onClick={handleCrop} variant="contained" disabled={submitting || cropArea.width <= 0} sx={{ bgcolor: 'primary.main', color: '#000', '&:hover': { bgcolor: 'primary.dark' } }}>
          {submitting ? '上传中...' : '确认裁剪并上传'}
        </Button>
      </DialogActions>
      <canvas ref={canvasRef} style={{ display: 'none' }} />
    </Dialog>
  );
};

export default ImageCropper;
