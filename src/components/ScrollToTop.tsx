import { useEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { lenisInstance } from '../utils/lenis';
import {
  getElementDocumentTop,
  getElementScrollTop,
  scrollToPositionImmediate,
  scrollToElement,
  markAppHistoryEntry,
} from '../utils/navigation';

const storageKeyFor = (key: string) => `scroll-pos:${key}`;

const saveScrollPosition = (key: string) => {
  try {
    sessionStorage.setItem(storageKeyFor(key), String(Math.round(window.scrollY)));
  } catch {
    // sessionStorage 不可用或已满时忽略
  }
};

const ScrollToTop = () => {
  const location = useLocation();
  const navigationType = useNavigationType();
  const { pathname, hash, key } = location;
  const currentKeyRef = useRef(key);
  const prevPathnameRef = useRef(pathname);

  useEffect(() => {
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }

    const handleScroll = () => {
      saveScrollPosition(currentKeyRef.current);
    };
    const handlePageHide = () => saveScrollPosition(currentKeyRef.current);

    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('pagehide', handlePageHide);

    return () => {
      saveScrollPosition(currentKeyRef.current);
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('pagehide', handlePageHide);
      if ('scrollRestoration' in window.history) {
        window.history.scrollRestoration = 'auto';
      }
    };
  }, []);

  useEffect(() => {
    currentKeyRef.current = key;
    markAppHistoryEntry();
    const prevPathname = prevPathnameRef.current;
    prevPathnameRef.current = pathname;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let cancelled = false;
    let rafId = 0;
    const timers: number[] = [];

    // 历史回退（POP，含浏览器后退与详情页「返回」按钮触发的 navigate(-1)）：
    // 优先按原 history key 精确恢复离开前的滚动位置——即便 URL 带 #hash（例如首页横滚中段 /#gallery），
    // 也应回到点进去时的位置而非锚点起点。
    let storedPosRaw: string | null = null;
    try {
      storedPosRaw = navigationType === 'POP' ? sessionStorage.getItem(storageKeyFor(key)) : null;
    } catch {
      storedPosRaw = null;
    }
    const hasStoredPos = storedPosRaw !== null && Number.isFinite(Number(storedPosRaw));

    if (navigationType === 'POP' && hasStoredPos) {
      const targetY = Math.max(0, Number(storedPosRaw));
      let userInterrupted = false;
      const markUserInterrupt = () => { userInterrupted = true; };
      window.addEventListener('wheel', markUserInterrupt, { passive: true });
      window.addEventListener('touchstart', markUserInterrupt, { passive: true });

      // 在持续校准窗口内，只要位置偏离目标超过容差就拉回（防止异步数据/DOM 撑开或路由过渡挤偏），
      // 一旦用户主动滚轮/触摸滑动立即停止干预，把控制权还给用户。
      const attemptRestore = () => {
        if (cancelled || userInterrupted) return;
        if (Math.abs(window.scrollY - targetY) <= 5) return;
        scrollToPositionImmediate(targetY);
      };

      attemptRestore();
      rafId = requestAnimationFrame(() => {
        attemptRestore();
        rafId = requestAnimationFrame(attemptRestore);
      });
      [40, 100, 180, 300, 450, 650, 900].forEach((delay) => {
        timers.push(window.setTimeout(attemptRestore, delay));
      });
      let resizeObserver: ResizeObserver | undefined;
      if (typeof ResizeObserver !== 'undefined' && targetY > 0) {
        resizeObserver = new ResizeObserver(attemptRestore);
        resizeObserver.observe(document.documentElement);
      }
      timers.push(window.setTimeout(() => {
        resizeObserver?.disconnect();
        window.removeEventListener('wheel', markUserInterrupt);
        window.removeEventListener('touchstart', markUserInterrupt);
      }, 2000));
    } else if (hash) {
      const id = decodeURIComponent(hash.replace(/^#/, ''));
      const startTime = performance.now();
      const isCrossPage = prevPathname !== pathname;

      const tryHash = () => {
        if (cancelled) return;
        const element = document.getElementById(id);
        if (!element) {
          if (performance.now() - startTime < 1500) {
            rafId = requestAnimationFrame(tryHash);
          }
          return;
        }

        ScrollTrigger.refresh();
        if (!isCrossPage && !reducedMotion && lenisInstance) {
          scrollToElement(element, false);
          return;
        }

        let lastDocTop = getElementDocumentTop(element);
        let targetY = getElementScrollTop(element);
        scrollToPositionImmediate(targetY);

        const checkDrift = () => {
          if (cancelled) return;
          const liveElement = document.getElementById(id);
          if (!liveElement || !liveElement.isConnected) return;
          const currentDocTop = getElementDocumentTop(liveElement);
          const desiredY = getElementScrollTop(liveElement);
          const drifted = Math.abs(currentDocTop - lastDocTop) > 50;
          const clampedShort = Math.abs(window.scrollY - targetY) > 30
            && desiredY - window.scrollY > 30
            && document.documentElement.scrollHeight - window.innerHeight >= desiredY - 10;

          if (drifted || clampedShort) {
            lastDocTop = currentDocTop;
            targetY = desiredY;
            scrollToPositionImmediate(targetY);
          }
          if (performance.now() - startTime < 1500) {
            timers.push(window.setTimeout(checkDrift, 150));
          }
        };
        timers.push(window.setTimeout(checkDrift, 150));
      };

      tryHash();
    } else if (navigationType === 'POP') {
      let targetY = 0;
      try {
        const stored = sessionStorage.getItem(storageKeyFor(key));
        if (stored !== null) targetY = Math.max(0, Number(stored) || 0);
      } catch {
        targetY = 0;
      }

      const attemptRestore = () => {
        if (cancelled) return;
        if (targetY === 0) {
          scrollToPositionImmediate(0);
          return;
        }
        const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
        if (maxScroll >= targetY - 10) {
          scrollToPositionImmediate(targetY);
          return;
        }
        window.scrollTo({ top: targetY, left: 0, behavior: 'instant' });
      };

      attemptRestore();
      [100, 200, 300, 450, 600].forEach((delay) => {
        timers.push(window.setTimeout(attemptRestore, delay));
      });
    } else {
      scrollToPositionImmediate(0);
    }

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      timers.forEach((timerId) => clearTimeout(timerId));
    };
  }, [pathname, hash, key, navigationType]);

  return null;
};

export default ScrollToTop;
