import { Button, Dialog, DialogActions, DialogContent, DialogTitle, Typography } from '@mui/material';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  confirmColor?: 'primary' | 'error';
  loading?: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export default function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = '确认删除',
  confirmColor = 'error',
  loading = false,
  onClose,
  onConfirm,
}: ConfirmDialogProps) {
  return (
    <Dialog open={open} onClose={loading ? undefined : onClose} maxWidth="xs" fullWidth>
      <DialogTitle>{title}</DialogTitle>
      <DialogContent>
        <Typography color="text.secondary" sx={{ lineHeight: 1.7 }}>
          {description}
        </Typography>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={loading} variant="text" sx={{ color: 'text.secondary', borderRadius: 0 }}>取消</Button>
        <Button
          onClick={onConfirm}
          variant="contained"
          disabled={loading}
          autoFocus
          sx={confirmColor === 'error'
            ? { bgcolor: '#B85045', color: '#FFFFFF', borderRadius: 0, '&:hover': { bgcolor: '#A3453B' } }
            : { borderRadius: 0 }}
        >
          {loading ? '处理中...' : confirmLabel}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
