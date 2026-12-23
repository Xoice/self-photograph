import type { z } from 'zod';

export type FieldErrors = Record<string, string>;

export function zodFieldErrors(error: z.ZodError): FieldErrors {
  return error.issues.reduce<FieldErrors>((result, issue) => {
    const field = issue.path.length > 0 ? issue.path.join('.') : 'form';
    if (!result[field]) result[field] = issue.message;
    return result;
  }, {});
}

export const DEFAULT_FIELD_LABELS: Record<string, string> = {
  form: '表单',
  title: '标题',
  slug: 'URL 标识',
  summary: '摘要',
  description: '描述',
  coverImage: '封面图',
  categoryId: '分类',
  category: '分类',
  location: '拍摄地点',
  shootDate: '拍摄日期',
  cameraInfo: '相机信息',
  priceText: '价格说明',
  content: '活动介绍',
  videoUrl: '视频链接',
  platform: '平台',
  durationSeconds: '视频时长',
  capacity: '名额',
  contactPhone: '联系电话',
  contactEmail: '联系邮箱',
  contactWechat: '微信号',
  'contact.email': '联系邮箱',
  'contact.phone': '联系电话',
};

export function summarizeFieldErrors(errors: FieldErrors, labels?: Record<string, string>) {
  const map = { ...DEFAULT_FIELD_LABELS, ...labels };
  return Object.entries(errors)
    .map(([field, message]) => `${map[field] || '表单'}：${message}`)
    .join('；');
}
