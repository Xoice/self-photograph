import { Box, type BoxProps } from '@mui/material';
import type { ReactNode } from 'react';

export type TagChipVariant = 'media' | 'neutral' | 'accent' | 'muted';

interface TagChipProps {
  label: ReactNode;
  variant?: TagChipVariant;
  onClick?: () => void;
  sx?: BoxProps['sx'];
}

const VARIANT_SX: Record<TagChipVariant, Record<string, string>> = {
  // 压在照片上的角标：深黑半透明，不抢画面
  media: {
    bgcolor: 'rgba(10,10,10,0.75)',
    color: '#EAEAEA',
    border: '1px solid rgba(255,255,255,0.14)',
  },
  // 普通标签 / 等级 / 天数：细线中性展签
  neutral: {
    bgcolor: 'transparent',
    color: '#B8B8B8',
    border: '1px solid rgba(234,234,234,0.16)',
  },
  // 精选 / 报名中 / 当前强调：克制琥珀细线
  accent: {
    bgcolor: 'rgba(10,10,10,0.75)',
    color: '#E0A458',
    border: '1px solid rgba(224,164,88,0.38)',
  },
  // 已满员 / 已截止 / 次要信息：低存在灰展签
  muted: {
    bgcolor: 'rgba(10,10,10,0.72)',
    color: '#B0B0B0',
    border: '1px solid rgba(255,255,255,0.12)',
  },
};

/**
 * 摄影站统一展签组件：2px 微方角、细线边框，替代高饱和橙红/翠绿胶囊。
 */
export default function TagChip({ label, variant = 'neutral', onClick, sx }: TagChipProps) {
  return (
    <Box
      component={onClick ? 'button' : 'span'}
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      sx={[
        {
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          height: 24,
          px: '10px',
          borderRadius: '2px',
          fontSize: '0.72rem',
          fontWeight: 500,
          letterSpacing: '0.03em',
          lineHeight: 1,
          whiteSpace: 'nowrap',
          textTransform: 'none',
          fontFamily: "'Space Grotesk', 'Noto Sans SC', sans-serif",
          cursor: onClick ? 'pointer' : 'default',
          transition: 'border-color 0.2s ease, color 0.2s ease',
          ...(onClick
            ? {
                '&:hover': { borderColor: '#E0A458', color: '#E0A458' },
                '&:focus-visible': { outline: '1px solid #E0A458', outlineOffset: '2px' },
              }
            : {}),
        },
        VARIANT_SX[variant],
        ...(Array.isArray(sx) ? sx : sx ? [sx] : []),
      ]}
    >
      {label}
    </Box>
  );
}
