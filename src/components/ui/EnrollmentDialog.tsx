import { useEffect, useRef } from 'react';
import { Dialog, DialogTitle, DialogContent, DialogActions, TextField, Button, Alert, Stack, CircularProgress } from '@mui/material';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useSubmitEnrollment } from '@/hooks/useSubmitEnrollment';
import { getFriendlyErrorMessage } from '@/utils/error';

interface EnrollmentDialogProps {
  open: boolean;
  onClose: () => void;
  workshopSlug: string;
  workshopTitle: string;
}

const enrollmentSchema = z.object({
  name: z.string().trim().min(1, '请输入姓名').max(100, '姓名不能超过 100 个字符'),
  phone: z
    .string()
    .trim()
    .min(1, '请输入电话')
    .max(30, '电话不能超过 30 个字符')
    .refine((val) => /^(?:\+?86)?(?:1[3-9]\d{9}|0\d{2,3}\d{7,8}|\d{7,8})$/.test(val.replace(/[-\s]/g, '')), '请输入有效的手机号或座机号码'),
  wechat: z.string().trim().min(1, '请输入微信号').max(50, '微信号不能超过 50 个字符'),
  email: z.string().trim().min(1, '请输入邮箱').email('请输入有效的邮箱地址'),
  message: z.string().max(2000, '留言不能超过 2000 个字符'),
});

type EnrollmentFormValues = z.infer<typeof enrollmentSchema>;

const defaultValues: EnrollmentFormValues = { name: '', phone: '', wechat: '', email: '', message: '' };

const textFieldSx = {
  '& .MuiOutlinedInput-root': {
    bgcolor: 'rgba(255,255,255,0.04)',
    '& fieldset': { borderColor: 'rgba(255,255,255,0.12)' },
    '&:hover fieldset': { borderColor: 'rgba(255,255,255,0.25)' },
    '&.Mui-focused fieldset': { borderColor: 'primary.main' },
  },
};

export default function EnrollmentDialog({ open, onClose, workshopSlug, workshopTitle }: EnrollmentDialogProps) {
  const { mutate: submitEnrollment, isPending, isSuccess, error, reset: resetMutation } = useSubmitEnrollment();
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<EnrollmentFormValues>({
    resolver: zodResolver(enrollmentSchema),
    mode: 'onTouched',
    reValidateMode: 'onChange',
    defaultValues,
  });
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => clearTimer, []);

  useEffect(() => {
    clearTimer();
    reset(defaultValues);
    resetMutation();
  }, [open, workshopSlug, reset, resetMutation]);

  const onValidSubmit = (data: EnrollmentFormValues) => {
    clearTimer();
    submitEnrollment(
      {
        workshopSlug,
        name: data.name.trim(),
        phone: data.phone.trim(),
        wechat: data.wechat.trim(),
        email: data.email.trim(),
        message: data.message?.trim() || undefined,
      },
      {
        onSuccess: () => {
          timerRef.current = setTimeout(() => {
            reset(defaultValues);
            resetMutation();
            onClose();
          }, 2000);
        },
      },
    );
  };

  const handleClose = () => {
    if (isPending || isSubmitting) return;
    clearTimer();
    reset(defaultValues);
    resetMutation();
    onClose();
  };

  const onFormSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    void handleSubmit(onValidSubmit)(event);
  };

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth disableAutoFocus>
      <DialogTitle sx={{ fontWeight: 700 }}>
        报名 — {workshopTitle}
      </DialogTitle>
      <DialogContent>
        {isSuccess ? (
          <Stack spacing={2} sx={{ mt: 1 }}>
            <Alert severity="success" sx={{ borderRadius: '2px' }}>报名成功！我们会尽快与您联系。</Alert>
            <Button onClick={handleClose} variant="contained" fullWidth sx={{ borderRadius: 0 }}>
              完成
            </Button>
          </Stack>
        ) : (
          <Stack
            component="form"
            id="enrollment-form"
            onSubmit={onFormSubmit}
            spacing={2}
            sx={{ mt: 1 }}
            noValidate
          >
            {error && (
              <Alert severity="error" sx={{ bgcolor: 'rgba(244,67,54,0.12)', borderRadius: '2px' }}>
                {getFriendlyErrorMessage(error, '报名提交失败，请稍后重试')}
              </Alert>
            )}
            <TextField
              {...register('name')}
              label="姓名"
              required
              disabled={isPending}
              error={!!errors.name}
              helperText={errors.name?.message || ' '}
              fullWidth
              sx={textFieldSx}
            />
            <TextField
              {...register('phone')}
              label="电话"
              required
              placeholder="手机号或座机号"
              disabled={isPending}
              error={!!errors.phone}
              helperText={errors.phone?.message || '用于活动确认与行前通知，请保持畅通'}
              fullWidth
              sx={textFieldSx}
            />
            <TextField
              {...register('wechat')}
              label="微信"
              required
              disabled={isPending}
              error={!!errors.wechat}
              helperText={errors.wechat?.message || '用于邀请您进入研学沟通群'}
              fullWidth
              sx={textFieldSx}
            />
            <TextField
              {...register('email')}
              label="邮箱"
              required
              type="email"
              disabled={isPending}
              error={!!errors.email}
              helperText={errors.email?.message || '用于接收活动确认与行程资料'}
              fullWidth
              sx={textFieldSx}
            />
            <TextField
              {...register('message')}
              label="留言"
              multiline
              rows={3}
              disabled={isPending}
              error={!!errors.message}
              helperText={errors.message?.message || '选填：特殊需求、同行人数或想了解的细节'}
              fullWidth
              sx={textFieldSx}
            />
          </Stack>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={handleClose} variant="text" disabled={isPending} sx={{ color: 'text.secondary', borderRadius: 0 }}>取消</Button>
        {!isSuccess && (
          <Button
            type="submit"
            form="enrollment-form"
            variant="contained"
            disabled={isPending || isSubmitting}
            sx={{ borderRadius: 0 }}
          >
            {isPending || isSubmitting ? <CircularProgress size={20} color="inherit" /> : '提交报名'}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
