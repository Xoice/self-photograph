import apiClient from './client';
import type { AxiosProgressEvent } from 'axios';

export interface MediaItem {
  id: string;
  url: string;
  thumbnailUrl: string | null;
  mediumUrl: string | null;
  detailUrl: string | null;
  fileName: string;
  fileType: string;
  mimeType: string;
  width: number | null;
  height: number | null;
  sizeBytes: number | null;
  createdAt: string;
}

export interface UploadResult {
  id: string;
  url: string;
  thumbnailUrl: string | null;
  mediumUrl: string | null;
  detailUrl: string | null;
  fileName: string;
  width: number | null;
  height: number | null;
  sizeBytes: number | null;
}

export async function uploadMedia(
  file: File,
  customName?: string,
  onUploadProgress?: (event: AxiosProgressEvent) => void,
): Promise<UploadResult> {
  const formData = new FormData();
  formData.append('file', file);
  if (customName) {
    formData.append('customName', customName);
  }
  return apiClient.post('/admin/media/upload', formData, { onUploadProgress });
}

export function getMediaList(query?: {
  page?: number;
  pageSize?: number;
  type?: string;
  q?: string;
}, signal?: AbortSignal): Promise<{ items: MediaItem[]; pagination: { page: number; pageSize: number; total: number; totalPages: number } }> {
  return apiClient.get('/admin/media', { params: query, signal });
}

export function renameMedia(id: string, fileName: string): Promise<MediaItem> {
  return apiClient.patch(`/admin/media/${id}/rename`, { fileName });
}

export function deleteMedia(id: string): Promise<void> {
  return apiClient.delete(`/admin/media/${id}`);
}

export interface GenerateVariantsResult {
  generated: number;
  skipped: number;
  failed: number;
  reconciled?: number;
  total: number;
}

export function generateMissingVariants(): Promise<GenerateVariantsResult> {
  return apiClient.post('/admin/media/generate-variants');
}
