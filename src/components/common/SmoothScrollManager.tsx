import React, { useEffect } from 'react';

/**
 * Memberikan efek slow & smooth scroll (damped inertia) saat pengguna menggulir halaman
 * maupun panel scrollable ke bawah/atas menggunakan mouse wheel atau trackpad.
 */
export const SmoothScrollManager: React.FC = () => {
  useEffect(() => {
    let targetY = window.scrollY;
    let currentY = window.scrollY;
    let rafId: number | null = null;
    let isAnimating = false;

    const findScrollableParent = (el: HTMLElement | null): HTMLElement | null => {
      let node: HTMLElement | null = el;
      while (node && node !== document.body && node !== document.documentElement) {
        const style = window.getComputedStyle(node);
        const overflowY = style.overflowY;
        if (
          (overflowY === 'auto' || overflowY === 'scroll') &&
          node.scrollHeight > node.clientHeight + 2
        ) {
          return node;
        }
        node = node.parentElement;
      }
      return null;
    };

    const step = () => {
      const diff = targetY - currentY;
      if (Math.abs(diff) < 0.4) {
        currentY = targetY;
        window.scrollTo(0, currentY);
        isAnimating = false;
        rafId = null;
        return;
      }
      // Faktor redaman 0.085 menghasilkan gerakan gulir yang halus & pelan (slow scroll)
      currentY += diff * 0.085;
      window.scrollTo(0, currentY);
      rafId = requestAnimationFrame(step);
    };

    const handleWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) return;

      const targetEl = e.target as HTMLElement | null;
      const scrollableChild = findScrollableParent(targetEl);
      if (scrollableChild) {
        // Perlambat guliran pada panel internal (mis. daftar Frame/Sticker/Filter)
        e.preventDefault();
        scrollableChild.scrollBy({
          top: e.deltaY * 0.55,
          behavior: 'smooth',
        });
        return;
      }

      const maxScroll = Math.max(
        0,
        document.documentElement.scrollHeight - window.innerHeight
      );
      if (maxScroll <= 0) return;

      e.preventDefault();
      if (!isAnimating) {
        currentY = window.scrollY;
        targetY = currentY;
      }

      targetY = Math.max(0, Math.min(maxScroll, targetY + e.deltaY * 0.65));

      if (!isAnimating) {
        isAnimating = true;
        rafId = requestAnimationFrame(step);
      }
    };

    const handleNativeScroll = () => {
      if (!isAnimating) {
        currentY = window.scrollY;
        targetY = window.scrollY;
      }
    };

    window.addEventListener('wheel', handleWheel, { passive: false });
    window.addEventListener('scroll', handleNativeScroll, { passive: true });

    return () => {
      window.removeEventListener('wheel', handleWheel);
      window.removeEventListener('scroll', handleNativeScroll);
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, []);

  return null;
};
