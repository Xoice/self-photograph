import { Box, Skeleton, Grid } from '@mui/material';
import type { SxProps, Theme } from '@mui/material/styles';

type GridColumns = {
  xs?: number;
  sm?: number;
  md?: number;
  lg?: number;
};

interface SectionSkeletonProps {
  count?: number;
  variant?: 'card' | 'rectangular';
  height?: number | string;
  layout?: 'grid' | 'horizontal';
  columns?: GridColumns;
  spacing?: number;
  containerSx?: SxProps<Theme>;
  itemSx?: SxProps<Theme>;
}

export default function SectionSkeleton({
  count = 4,
  variant = 'card',
  height = 400,
  layout = 'grid',
  columns = { xs: 12, sm: 6, md: 4, lg: 3 },
  spacing = 3,
  containerSx,
  itemSx,
}: SectionSkeletonProps) {
  const skeletonSx = {
    width: '100%',
    height,
    bgcolor: '#1a1a1a',
    borderRadius: 1,
    animation: 'pulse 1.5s ease-in-out infinite',
    '@keyframes pulse': {
      '0%, 100%': { opacity: 0.4 },
      '50%': { opacity: 0.7 },
    },
  };
  const items = Array.from({ length: count }).map((_, i) => (
    <Skeleton
      key={i}
      variant="rectangular"
      sx={itemSx ? [skeletonSx, itemSx] as SxProps<Theme> : skeletonSx}
    />
  ));

  if (layout === 'horizontal') {
    return <Box sx={containerSx ? [{ display: 'flex', flexShrink: 0 }, containerSx] as SxProps<Theme> : { display: 'flex', flexShrink: 0 }}>{items}</Box>;
  }

  return (
    <Grid container spacing={spacing} sx={containerSx}>
      {Array.from({ length: count }).map((_, i) => (
        <Grid key={i} size={columns}>
          {items[i]}
          {variant === 'card' && (
            <Box sx={{ mt: 1 }}>
              <Skeleton variant="text" width="60%" sx={{ bgcolor: '#1a1a1a' }} />
              <Skeleton variant="text" width="40%" sx={{ bgcolor: '#1a1a1a' }} />
            </Box>
          )}
        </Grid>
      ))}
    </Grid>
  );
}
