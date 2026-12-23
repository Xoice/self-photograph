import { useEffect } from 'react';
import { lenisInstance } from '../utils/lenis';

const isModalVisible = (element: HTMLElement) =>
  window.getComputedStyle(element).visibility !== 'hidden';

const ModalScrollLockBridge = () => {
  useEffect(() => {
    let lockedByBridge = false;
    let rafId = 0;

    const sync = () => {
      rafId = 0;
      const hasVisibleModal = Array.from(
        document.querySelectorAll<HTMLElement>('.MuiModal-root'),
      ).some(isModalVisible);
      const lenis = lenisInstance;
      if (!lenis) return;

      if (hasVisibleModal) {
        if (!lenis.isStopped) {
          lenis.scrollTo(window.scrollY, { immediate: true, force: true });
          lenis.stop();
          lockedByBridge = true;
        }
      } else if (lockedByBridge) {
        lockedByBridge = false;
        if (lenis.isStopped) {
          lenis.start();
        }
      }
    };

    const scheduleSync = () => {
      if (!rafId) rafId = requestAnimationFrame(sync);
    };

    sync();

    const observer = new MutationObserver(scheduleSync);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['class', 'style'],
    });

    return () => {
      observer.disconnect();
      if (rafId) cancelAnimationFrame(rafId);
      const lenis = lenisInstance;
      if (lockedByBridge && lenis?.isStopped) {
        lenis.start();
      }
      lockedByBridge = false;
    };
  }, []);

  return null;
};

export default ModalScrollLockBridge;
