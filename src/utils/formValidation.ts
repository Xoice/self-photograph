import type { z } from 'zod';

export type FieldErrors = Record<string, string>;

export function zodFieldErrors(error: z.ZodError): FieldErrors {
  return error.issues.reduce<FieldErrors>((result, issue) => {
    const field = issue.path.length > 0 ? issue.path.join('.') : 'form';
    if (!result[field]) result[field] = issue.message;
    return result;
  }, {});
}

export function summarizeFieldErrors(errors: FieldErrors) {
  return Object.entries(errors)
    .map(([field, message]) => `${field === 'form' ? '表单' : field}：${message}`)
    .join('；');
}
