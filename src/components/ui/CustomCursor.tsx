import { useEffect, useRef } from 'react';
import { Box } from '@mui/material';
import gsap from 'gsap';

const CustomCursor = () => {
  const cursorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const cursor = cursorRef.current;
    if (!cursor) return;

    gsap.set(cursor, { xPercent: -50, yPercent: -50 });
    const moveToX = gsap.quickTo(cursor, 'x', { duration: 0.16, ease: 'power2.out' });
    const moveToY = gsap.quickTo(cursor, 'y', { duration: 0.16, ease: 'power2.out' });

    const moveCursor = (e: MouseEvent) => {
      moveToX(e.clientX);
      moveToY(e.clientY);
      cursor.style.opacity = '1';
    };

    const syncState = (target: EventTarget | null) => {
      if (!(target instanceof Element)) return;
      if (target.closest('input, textarea, select, [contenteditable="true"]')) {
        cursor.classList.remove('hovered');
        cursor.classList.add('text-input');
        return;
      }
      cursor.classList.remove('text-input');
      if (target.closest('a, button, [role="button"], .MuiButtonBase-root, .MuiChip-root, .interactable')) {
        cursor.classList.add('hovered');
      } else {
        cursor.classList.remove('hovered');
      }
    };

    const onOver = (e: MouseEvent) => syncState(e.target);
    const onOut = (e: MouseEvent) => syncState(e.relatedTarget);

    const onDown = () => cursor.classList.add('pressed');
    const onUp = () => cursor.classList.remove('pressed');
    const onLeave = () => { cursor.style.opacity = '0'; };

    document.addEventListener('mousemove', moveCursor, { passive: true });
    document.addEventListener('mouseover', onOver, { passive: true });
    document.addEventListener('mouseout', onOut, { passive: true });
    document.addEventListener('mousedown', onDown);
    document.addEventListener('mouseup', onUp);
    document.addEventListener('mouseleave', onLeave);

    return () => {
      document.removeEventListener('mousemove', moveCursor);
      document.removeEventListener('mouseover', onOver);
      document.removeEventListener('mouseout', onOut);
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('mouseup', onUp);
      document.removeEventListener('mouseleave', onLeave);
    };
  }, []);

  return (
    <Box
      ref={cursorRef}
      aria-hidden="true"
      sx={{
        display: 'none',
        '@media (hover: hover) and (pointer: fine)': {
          display: 'block',
        },
        position: 'fixed',
        top: 0,
        left: 0,
        width: '20px',
        height: '20px',
        border: '1px solid #EAEAEA',
        borderRadius: '50%',
        pointerEvents: 'none',
        zIndex: 9999,
        opacity: 0,
        mixBlendMode: 'difference',
        transition: 'width 0.25s, height 0.25s, background-color 0.25s, border-color 0.25s, opacity 0.2s',
        '&.hovered': {
          width: '36px',
          height: '36px',
          backgroundColor: 'rgba(224, 164, 88, 0.06)',
          borderColor: 'primary.main',
        },
        '&.pressed': {
          width: '14px',
          height: '14px',
          backgroundColor: 'primary.main',
          borderColor: 'transparent',
        },
        '&.text-input': {
          opacity: '0 !important',
        },
      }}
    />
  );
};

export default CustomCursor;
