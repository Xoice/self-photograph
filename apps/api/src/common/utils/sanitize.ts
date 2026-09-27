// 注意：Nest 以 CommonJS 编译且未开 esModuleInterop，
// 必须用命名空间导入（同 sharp），默认导入在运行时是 undefined
import * as _sanitizeHtml from 'sanitize-html';

/**
 * 白名单净化：项目没有富文本编辑器（后台全部为纯文本输入框/文本域），
 * 所有用户可控文本统一剥离全部 HTML 标签，只保留纯文本内容。
 *
 * 不再使用自研正则黑名单——正则无法处理 HTML 实体编码
 * （如 &#106;avascript:、jav&#x09;avascript: 均可绕过字面量匹配），
 * sanitize-html 基于真正的 HTML 解析器，实体/嵌套/残缺标签都能正确处理。
 *
 * 函数名保留 sanitizeHtml 以兼容既有调用点。
 */
export function sanitizeHtml(input: string): string {
  if (typeof input !== 'string') return input;
  return _sanitizeHtml(input, {
    allowedTags: [],
    allowedAttributes: {},
    // 禁止任何标签的文本兜底进入输出
    disallowedTagsMode: 'discard',
  });
}

export function sanitizeObject<T>(obj: T, fields: (keyof T)[]): T {
  if (!obj || typeof obj !== 'object') return obj;
  const result = { ...obj };
  for (const field of fields) {
    if (typeof result[field] === 'string') {
      (result[field] as string) = sanitizeHtml(result[field] as string);
    }
  }
  return result;
}
