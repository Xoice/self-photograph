/**
 * 从未知错误中安全提取 message，并转换为终端用户可读的中文文案。
 * 用于替代直接渲染 AxiosError.message（如 timeout of 15000ms exceeded）。
 */
export function getErrorMessage(err: unknown, fallback = '操作失败，请稍后重试'): string {
  return getFriendlyErrorMessage(err, fallback);
}

const FIELD_NAME_MAP: Record<string, string> = {
  title: '标题',
  slug: 'URL 标识',
  summary: '摘要',
  description: '描述',
  coverImage: '封面图',
  coverImageUrl: '封面图',
  category: '分类',
  categoryId: '分类',
  categoryName: '分类名称',
  name: '姓名',
  email: '邮箱',
  phone: '电话',
  wechat: '微信号',
  message: '留言内容',
  password: '密码',
  currentPassword: '当前密码',
  newPassword: '新密码',
  newEmail: '新邮箱',
  videoUrl: '视频链接',
  platform: '平台',
  status: '状态',
  capacity: '名额',
  sortOrder: '排序',
  brandName: '品牌名',
  bilibiliUrl: 'B站链接',
  fileName: '文件名',
  customName: '文件名',
};

function isAsciiTechnicalMessage(msg: string): boolean {
  // 包含常见 axios / 网络 / class-validator 英文特征，且不含中文时视为技术报错
  if (/[\u4e00-\u9fa5]/.test(msg)) return false;
  return /(timeout of \d+ms exceeded|Request failed with status code|Network Error|ECONNABORTED|ERR_[A-Z_]+|must be |must not be|should not be|ThrottlerException|Too Many Requests|Internal server error|Not Found|Bad Request|Validation failed|Forbidden resource|Unauthorized)/i.test(msg)
    || msg.trim().length === 0;
}

function translateValidationMessage(raw: string): string {
  const s = raw.replace(/\s*,\s*(?=[a-zA-Z_]+ (?:must|should))/, '；');
  const parts = raw.split(/\s*,\s*(?=[a-zA-Z_]+\s+(?:must|should))/).map(p => p.trim()).filter(Boolean);
  if (parts.length > 1) {
    return parts.map(translateValidationMessage).join('；');
  }
  const match = s.match(/^([a-zA-Z0-9_.]+)\s+(.+)$/);
  if (match) {
    const field = FIELD_NAME_MAP[match[1].split('.').pop() || ''] || match[1];
    const rest = match[2];
    if (/^must be shorter than or equal to (\d+) characters$/.test(rest)) {
      return `${field}不能超过 ${rest.match(/\d+/)?.[0]} 个字符`;
    }
    if (/^must be longer than or equal to (\d+) characters$/.test(rest)) {
      return `${field}长度不能少于 ${rest.match(/\d+/)?.[0]} 个字符`;
    }
    if (rest.includes('should not be empty') || rest.includes('must not be empty')) return `请输入${field}`;
    if (rest.includes('email')) return `请输入有效的${field}`;
    if (rest.includes('must be a string')) return `${field}格式不正确`;
    if (rest.includes('must be a number') || rest.includes('number')) return `${field}必须是数字`;
    if (rest.includes('boolean')) return `${field}取值不正确`;
    if (rest.includes('property ') && rest.includes('should not exist')) return '请求包含不支持的参数，请刷新页面后重试';
    return `${field}填写不正确`;
  }
  if (restIncludesTooMany(s)) return '操作太频繁，请 1 分钟后再试';
  return s;
}

function restIncludesTooMany(s: string): boolean {
  return /Too Many Requests|ThrottlerException/i.test(s);
}

function extractStatus(err: unknown): number {
  if (!err || typeof err !== 'object') return 0;
  const e = err as { status?: unknown; response?: { status?: unknown }; code?: unknown };
  if (typeof e.status === 'number' && e.status > 0) return e.status;
  if (e.response && typeof e.response.status === 'number') return e.response.status;
  // ApiError 有时用 code 存 http status
  if (typeof e.code === 'number' && e.code >= 400 && e.code <= 599) return e.code;
  if (typeof e.code === 'string' && /^\d{3}$/.test(e.code)) return Number(e.code);
  return 0;
}

export function getFriendlyErrorMessage(err: unknown, fallback = '操作失败，请稍后重试'): string {
  const status = extractStatus(err);
  const rawMsg = err instanceof Error
    ? err.message
    : typeof err === 'string'
      ? err
      : (err && typeof err === 'object' && 'message' in err && typeof (err as { message?: unknown }).message === 'string'
          ? (err as { message: string }).message
          : '');

  const rawLower = rawMsg.toLowerCase();
  if (rawLower.includes('timeout') || (err && typeof err === 'object' && (err as { code?: unknown }).code === 'ECONNABORTED')) {
    return '请求超时，请检查网络连接后重试';
  }
  if (status === 429 || rawLower.includes('too many requests') || rawLower.includes('throttlerexception')) {
    return '操作太频繁，请 1 分钟后再试';
  }
  if (status === 401) {
    return rawMsg && !isAsciiTechnicalMessage(rawMsg) ? rawMsg : '登录状态已失效，请重新登录';
  }
  if (status === 403) {
    return rawMsg && !isAsciiTechnicalMessage(rawMsg) ? rawMsg : '没有权限执行此操作';
  }
  if (status === 404) {
    return rawMsg && !isAsciiTechnicalMessage(rawMsg) ? rawMsg : '请求的内容不存在或已下架';
  }
  if (status >= 500 || (status === 0 && (rawLower.includes('network error') || !rawMsg))) {
    if (status >= 500) {
      return rawMsg && !isAsciiTechnicalMessage(rawMsg) ? rawMsg : '服务器开小差了，请稍后重试';
    }
    return '网络连接异常，请检查网络后重试';
  }

  if (rawMsg) {
    // 翻译后端拼接的 class-validator 英文报错
    if (isAsciiTechnicalMessage(rawMsg)) {
      const translated = translateValidationMessage(rawMsg);
      if (!isAsciiTechnicalMessage(translated)) return translated;
      if (/^[一-龥]/.test(translated)) return translated;
      return fallback;
    }
    // 多条中文 class-validator 消息用分号分隔更易读
    return rawMsg.replace(/,\s*(?=[^,]*?(请输入|必须|格式|不能|无效|长度))/g, '；');
  }

  return fallback;
}
