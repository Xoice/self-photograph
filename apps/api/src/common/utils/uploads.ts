import { resolve, sep } from 'path';

// src/common/utils 与 dist/common/utils 到 apps/api 的层级一致，避免依赖启动 cwd
export const uploadsDir = process.env.UPLOADS_DIR
  ? resolve(process.env.UPLOADS_DIR)
  : resolve(__dirname, '..', '..', '..', 'uploads');

export function uploadPathFromUrl(url: string | null | undefined): string | null {
  if (!url || !url.startsWith('/uploads/')) return null;
  const relative = decodeURIComponent(url.slice('/uploads/'.length)).replace(/^[/\\]+/, '');
  if (!relative) return null;
  const filePath = resolve(uploadsDir, relative);
  return filePath.startsWith(uploadsDir + sep) ? filePath : null;
}
