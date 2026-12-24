import { useNavigate, useLocation } from 'react-router-dom';
import { lenisInstance } from './lenis';

export const getNavOffset = () => (window.innerWidth >= 900 ? 88 : 72);

export const getAnchorElement = (element: HTMLElement): HTMLElement => {
  if (element.getBoundingClientRect().height !== 0) return element;
  let sibling = element.nextElementSibling as HTMLElement | null;
  while (sibling && window.getComputedStyle(sibling).display === 'none') {
    sibling = sibling.nextElementSibling as HTMLElement | null;
  }
  return sibling || element;
};

export const getElementDocumentTop = (element: HTMLElement) => {
  const anchor = getAnchorElement(element);
  return anchor.getBoundingClientRect().top + window.scrollY;
};

export const getElementScrollTop = (element: HTMLElement) =>
  Math.max(0, Math.round(getElementDocumentTop(element) - getNavOffset()));

export const scrollToPositionImmediate = (top: number) => {
  if (lenisInstance) {
    lenisInstance.resize();
    lenisInstance.scrollTo(top, { immediate: true, force: true });
  }
  window.scrollTo({ top, left: 0, behavior: 'instant' });
};

export const scrollToElement = (element: HTMLElement, immediate = false) => {
  const top = getElementScrollTop(element);
  if (immediate || !lenisInstance) {
    scrollToPositionImmediate(top);
  } else {
    lenisInstance.resize();
    lenisInstance.scrollTo(top, { duration: 0.9, force: true });
  }
};

export const handleNavigation = (targetId: string, navigate: ReturnType<typeof useNavigate>, location: ReturnType<typeof useLocation>) => {
  const hash = `#${targetId}`;
  if (location.pathname === '/' && location.hash === hash) {
    handleHashScroll(hash);
    navigate({ pathname: '/', hash }, { replace: true });
  } else {
    navigate({ pathname: '/', hash });
  }
};

export const handleHashScroll = (hash: string) => {
  if (!hash) return;
  const targetId = hash.replace(/^#/, '');
  const element = document.getElementById(targetId);
  if (element) scrollToElement(element);
};

// ---------- 返回来源与原位恢复 ----------

const APP_HISTORY_MARK_PREFIX = 'app-history-idx:';

/** 标记当前浏览器历史栈位置属于本站页面（供判断 navigate(-1) 是否会退回外站） */
export function markAppHistoryEntry() {
  try {
    const idx = (window.history.state as { idx?: unknown } | null)?.idx;
    if (typeof idx === 'number' && idx >= 0) {
      sessionStorage.setItem(`${APP_HISTORY_MARK_PREFIX}${idx}`, '1');
    }
  } catch {
    // sessionStorage 不可用时忽略
  }
}

/**
 * 判断当前历史栈上一条是否为本站内页面（支持从本页进入详情后安全 navigate(-1)）。
 * 直接粘贴链接/新标签打开时 idx 为 0 或上一条无标记，返回 false。
 */
export function canGoBackInApp(): boolean {
  try {
    const idx = (window.history.state as { idx?: unknown } | null)?.idx;
    return typeof idx === 'number' && idx > 0 && sessionStorage.getItem(`${APP_HISTORY_MARK_PREFIX}${idx - 1}`) === '1';
  } catch {
    return false;
  }
}

/**
 * 详情页「返回」统一入口：优先退回站内上一页（触发 POP 恢复原筛选与原滚动位置），
 * 若直接从外部/新标签打开则回退到来源路径或默认列表页。
 */
export function goBackWithFallback(
  navigate: ReturnType<typeof useNavigate>,
  fallbackUrl: string,
) {
  if (canGoBackInApp()) {
    navigate(-1);
  } else {
    navigate(fallbackUrl);
  }
}

/**
 * 给卡片跳转详情组装 state：from 存当前完整路径（含 query 或首页 hash），用于按钮回退兜底与文案判断。
 */
export function getCurrentLocationUrl(location: ReturnType<typeof useLocation>): string {
  return `${location.pathname}${location.search}${location.hash}`;
}
