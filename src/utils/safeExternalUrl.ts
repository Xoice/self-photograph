const SAFE_PROTOCOL = /^https?:\/\//i;

/**
 * 外链渲染兜底：仅放行 http/https 协议。
 * 后端校验之外的第二道防线——javascript:/data: 等危险协议返回 null，
 * 调用方以 `url &&` 条件渲染，不输出任何 href。
 */
export function safeExternalUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  return SAFE_PROTOCOL.test(trimmed) ? trimmed : null;
}
