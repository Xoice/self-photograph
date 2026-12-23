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
