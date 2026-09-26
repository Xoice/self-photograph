/**
 * 钳制分页参数：page 至少为 1，pageSize 限制在 [1, maxPageSize]。
 * 查询串可被匿名访问（qs 还会把 ?page[a]=1 解析成对象），不钳制会导致
 * skip 为负触发 Prisma 500，或 pageSize 超大全表拉取。
 */
export function clampPagination(
  query: { page?: unknown; pageSize?: unknown },
  defaultPageSize = 12,
  maxPageSize = 100,
): { page: number; pageSize: number } {
  const pageRaw = Number(query.page);
  const pageSizeRaw = Number(query.pageSize);
  const page = Number.isFinite(pageRaw) && pageRaw >= 1 ? Math.floor(pageRaw) : 1;
  const pageSize =
    Number.isFinite(pageSizeRaw) && pageSizeRaw >= 1
      ? Math.min(Math.floor(pageSizeRaw), maxPageSize)
      : defaultPageSize;
  return { page, pageSize };
}

/** 过滤非字符串的查询参数（qs 可把 ?keyword[a]=x 解析成对象注入 where） */
export function asString(value: unknown): string | undefined {
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}
