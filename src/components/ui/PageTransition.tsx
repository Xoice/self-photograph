import { useLocation } from 'react-router-dom';
import { Box } from '@mui/material';
import { usePrefersReducedMotion } from '../../utils/motion';

export default function PageTransition({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const reducedMotion = usePrefersReducedMotion();

  return (
    <Box
      data-page-transition
      key={`${location.pathname}${reducedMotion ? '-reduced' : ''}`}
      sx={reducedMotion
        ? { opacity: 1, transform: 'none' }
        : {
            animation: 'pageEnter 0.32s cubic-bezier(0.165, 0.84, 0.44, 1)',
            '@keyframes pageEnter': {
              '0%': { opacity: 0.45, transform: 'translateY(6px)' },
              '100%': { opacity: 1, transform: 'translateY(0)' },
            },
          }}
    >
      {children}
    </Box>
  );
}
