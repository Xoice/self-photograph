import { pinyin } from 'pinyin-pro';

// 将标题转为 URL slug：中文转拼音，英文小写，非字母数字字符转 -
// 例："星空银河之旅" -> "xing-kong-yin-he-zhi-lv"
// 例："Silent Ridge 2024" -> "silent-ridge-2024"
export function titleToSlug(title: string): string {
  if (!title) return '';

  // 中文转拼音（无声调、v: true 将 ü 映射为 v，避免被非 ASCII 清洗成短横线导致"之旅"变 zhi-l）
  const pinyinStr = pinyin(title, {
    toneType: 'none',
    type: 'array',
    nonZh: 'consecutive',
    v: true,
  }).join('-');

  return pinyinStr
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');
}
