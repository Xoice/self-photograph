import { useRef, useState, useEffect } from 'react';
import { Box, Typography, Container, Button, Card, Grid, Stack, IconButton, Tooltip, Fade, TextField, Alert } from '@mui/material';
import { Phone, Email, LocationOn, Send, ContentCopy, Check, Chat } from '@mui/icons-material';
import { useGSAP } from '@gsap/react';
import { gsap, ScrollTrigger } from '@/utils/gsap';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useSiteConfig } from '@/hooks/useSiteConfig';
import { useSubmitContact } from '@/hooks/useSubmitContact';
import { prefersReducedMotion } from '@/utils/motion';
import { getFriendlyErrorMessage } from '@/utils/error';

const contactSchema = z.object({
  name: z.string().min(1, '请输入姓名'),
  email: z.string().email('请输入有效邮箱'),
  message: z.string().min(10, '消息至少10个字符'),
});

type ContactFormData = z.infer<typeof contactSchema>;

const ContactSection = () => {
  const sectionRef = useRef<HTMLDivElement>(null);
  const { data: config } = useSiteConfig();
  const { mutate: submitContact, isPending, isSuccess, error, reset: resetMutation } = useSubmitContact();
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const { register, handleSubmit, reset, formState: { errors } } = useForm<ContactFormData>({
    resolver: zodResolver(contactSchema),
  });

  const onSubmit = (data: ContactFormData) => {
    resetMutation();
    submitContact(
      { ...data, sourcePage: '/' },
      { onSuccess: () => reset() },
    );
  };

  const onFormSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    void handleSubmit(onSubmit)(event);
  };

  const handleCopy = async (text: string, field: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopiedField(null), 2000);
    } catch (err) {
      console.error('复制失败:', err);
    }
  };

  const contact = config?.contact;

  useGSAP(() => {
    if (prefersReducedMotion()) return;
    gsap.fromTo('.contact-item',
      { y: 20, opacity: 0 },
      {
        y: 0, opacity: 1, duration: 0.7, stagger: 0.14, ease: 'power2.out',
        scrollTrigger: { trigger: sectionRef.current, start: 'top 88%' },
        onComplete: () => { gsap.set('.contact-item', { clearProps: 'transform' }); },
      },
    );
    gsap.fromTo('.section-title',
      { opacity: 0 },
      {
        opacity: 1, duration: 0.7, ease: 'power2.out',
        scrollTrigger: { trigger: sectionRef.current, start: 'top 88%' },
      },
    );
  }, { scope: sectionRef, revertOnUpdate: true });

  // 异步数据或上游区块高度变化后刷新 ScrollTrigger 位置
  useEffect(() => {
    const parent = sectionRef.current?.parentElement;
    if (!parent || typeof ResizeObserver === 'undefined') {
      ScrollTrigger.refresh();
      return undefined;
    }
    let frame = 0;
    const observer = new ResizeObserver(() => {
      if (frame) cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => ScrollTrigger.refresh());
    });
    observer.observe(parent);
    return () => {
      observer.disconnect();
      if (frame) cancelAnimationFrame(frame);
    };
  }, [config]);

  const contactItems = contact ? [
    { icon: <Phone sx={{ fontSize: 18, color: 'primary.main' }} />, label: '电话', value: contact.phone, copyValue: contact.phone, field: 'phone' },
    { icon: <Email sx={{ fontSize: 18, color: 'primary.main' }} />, label: '邮箱', value: contact.email, copyValue: contact.email, field: 'email' },
    { icon: <Chat sx={{ fontSize: 18, color: 'primary.main' }} />, label: '微信', value: contact.wechat, copyValue: contact.wechat, field: 'wechat' },
    { icon: <LocationOn sx={{ fontSize: 18, color: 'primary.main' }} />, label: '所在地', value: contact.location, copyValue: null, field: null },
  ] : [];

  const inputSx = {
    '& .MuiOutlinedInput-root': {
      bgcolor: 'rgba(255,255,255,0.04)',
      '& fieldset': { borderColor: 'rgba(255,255,255,0.1)' },
      '&:hover fieldset': { borderColor: 'rgba(255,255,255,0.2)' },
      '&.Mui-focused fieldset': { borderColor: 'primary.main' },
    },
    '& .MuiOutlinedInput-input': { py: '10px' },
    '& .MuiInputLabel-root': { color: 'text.secondary' },
    '& .MuiInputLabel-root.Mui-focused': { color: 'primary.main' },
  };

  return (
    <Box component="section" ref={sectionRef} id="connect" sx={{ py: { xs: 8, md: 12 }, bgcolor: 'background.default', borderTop: '1px solid rgba(255,255,255,0.08)', scrollMarginTop: '100px' }}>
      <Container maxWidth="xl">
        <Box className="section-title">
          <Box sx={{ width: 36, height: 3, bgcolor: 'primary.main', mb: 2 }} />
          <Typography
            variant="h2"
            sx={{
              display: 'flex',
              alignItems: 'baseline',
              flexWrap: 'wrap',
              columnGap: '0.85rem',
              rowGap: 0.5,
              fontSize: { xs: '2rem', md: '3rem' },
              fontWeight: 600,
              lineHeight: 1.2,
              mb: { xs: 1.5, md: 2 },
              textTransform: 'none',
              letterSpacing: '0.02em',
              color: '#EAEAEA',
            }}
          >
            <Box component="span" sx={{ fontSize: { xs: '2rem', md: '3rem' }, fontWeight: 600, lineHeight: 1.2, letterSpacing: '0.02em' }}>
              联系我们
            </Box>
            <Box
              component="span"
              sx={{
                fontFamily: "'Space Grotesk', sans-serif",
                fontSize: { xs: '1.05rem', md: '2rem' },
                fontWeight: 500,
                lineHeight: 1.2,
                letterSpacing: '0.12em',
                color: 'text.secondary',
                textTransform: 'uppercase',
              }}
            >
              CONTACT
            </Box>
          </Typography>
          <Typography variant="body1" sx={{ fontSize: { xs: '0.92rem', md: '1rem' }, color: 'text.secondary', lineHeight: 1.7, mb: { xs: 5, md: 6 } }}>
            无论是拍摄合作还是研学咨询，都欢迎给我留言。
          </Typography>
        </Box>

        <Grid container spacing={{ xs: 4, md: 5 }} sx={{ alignItems: 'flex-start' }}>
          <Grid size={{ xs: 12, md: 6 }}>
            <Box className="contact-item" data-testid="contact-direct-list" sx={{ bgcolor: 'transparent' }}>
              <Typography sx={{ fontSize: '0.8rem', color: 'text.secondary', letterSpacing: '0.06em', mb: 3, lineHeight: 1.5 }}>
                直接联系
              </Typography>
              <Stack spacing={0}>
                {contactItems.map((item) => (
                  <Stack
                    key={item.label}
                    direction="row"
                    alignItems="center"
                    spacing={0}
                    sx={{ py: 2.5, borderBottom: '1px solid rgba(255,255,255,0.08)' }}
                  >
                    <Box sx={{ width: 32, flexShrink: 0, display: 'flex', alignItems: 'center', alignSelf: 'flex-start', mt: '3px' }}>
                      {item.icon}
                    </Box>
                    <Box sx={{ flex: 1, minWidth: 0, pr: 1 }}>
                      <Typography sx={{ fontSize: '0.78rem', color: '#8C8C8C', lineHeight: 1.4, mb: 0.5 }}>
                        {item.label}
                      </Typography>
                      <Typography sx={{ fontSize: { xs: '1.05rem', md: '1.2rem' }, fontWeight: 500, lineHeight: 1.45, color: '#EAEAEA', overflowWrap: 'anywhere' }}>
                        {item.value}
                      </Typography>
                    </Box>
                    {item.copyValue && item.field && (
                      <Tooltip
                        title={copiedField === item.field ? '已复制!' : '点击复制'}
                        placement="top"
                        TransitionComponent={Fade}
                      >
                        <IconButton
                          onClick={() => handleCopy(item.copyValue!, item.field!)}
                          size="small"
                          aria-label={`复制${item.label}`}
                          sx={{
                            width: 44,
                            height: 44,
                            minWidth: 44,
                            minHeight: 44,
                            flexShrink: 0,
                            color: copiedField === item.field ? 'primary.main' : 'rgba(255,255,255,0.6)',
                            '&:hover': { color: 'primary.main', bgcolor: 'rgba(224, 164, 88, 0.08)' },
                          }}
                        >
                          {copiedField === item.field ? <Check fontSize="small" /> : <ContentCopy fontSize="small" />}
                        </IconButton>
                      </Tooltip>
                    )}
                  </Stack>
                ))}
              </Stack>
            </Box>
          </Grid>

          <Grid size={{ xs: 12, md: 6 }}>
            <Card
              className="contact-item"
              sx={{
                bgcolor: '#101010',
                border: '1px solid rgba(255,255,255,0.08)',
                borderRadius: 0,
                p: { xs: 3, sm: 3 },
                transition: 'border-color 0.3s ease',
                '&:hover': { borderColor: 'rgba(255,255,255,0.14)' },
              }}
            >
                <Typography variant="h5" sx={{ mb: 2, fontWeight: 600, fontSize: { xs: '1.25rem', md: '1.4rem' }, lineHeight: 1.3 }}>
                  发送消息
                </Typography>

                {isSuccess && !error && !isPending && (
                  <Alert
                    severity="success"
                    sx={{ mb: 3, borderRadius: 0, border: '1px solid rgba(76,175,80,0.24)', bgcolor: 'rgba(76,175,80,0.1)', color: '#81c784', alignItems: 'center', fontSize: '0.875rem', fontWeight: 400 }}
                  >
                    消息已发送成功！我会尽快回复你。
                  </Alert>
                )}
                {error && !isSuccess && (
                  <Alert
                    severity="error"
                    sx={{ mb: 3, borderRadius: 0, border: '1px solid rgba(244,67,54,0.24)', bgcolor: 'rgba(244,67,54,0.1)', color: '#e57373', alignItems: 'center', fontSize: '0.875rem', fontWeight: 400 }}
                  >
                    {getFriendlyErrorMessage(error, '发送失败，请稍后重试或通过电话联系我们')}
                  </Alert>
                )}

                <Stack component="form" onSubmit={onFormSubmit} spacing={2}>
                  <TextField
                    {...register('name')}
                    label="您的姓名"
                    placeholder="请输入您的姓名"
                    error={!!errors.name}
                    helperText={errors.name?.message}
                    fullWidth
                    sx={inputSx}
                  />
                  <TextField
                    {...register('email')}
                    label="您的邮箱"
                    type="email"
                    placeholder="请输入您的邮箱"
                    error={!!errors.email}
                    helperText={errors.email?.message}
                    fullWidth
                    sx={inputSx}
                  />
                  <TextField
                    {...register('message')}
                    label="消息内容"
                    placeholder="请输入您的消息"
                    multiline
                    rows={3}
                    error={!!errors.message}
                    helperText={errors.message?.message}
                    fullWidth
                    sx={{
                      ...inputSx,
                      '& .MuiOutlinedInput-multiline': { py: '10px' },
                      '& .MuiOutlinedInput-multiline .MuiOutlinedInput-input': { py: 0 },
                    }}
                  />
                  <Button
                    type="submit"
                    variant="contained"
                    disabled={isPending}
                    endIcon={<Send sx={{ color: 'inherit', fontSize: 18 }} />}
                    fullWidth
                    sx={{
                      height: 48,
                      py: 0,
                      borderRadius: 0,
                      textTransform: 'none',
                      fontSize: '0.9rem',
                      fontWeight: 600,
                      letterSpacing: '0.04em',
                      '&.Mui-disabled': { bgcolor: '#242424', color: '#8C8C8C' },
                    }}
                  >
                    {isPending ? '发送中...' : '发送消息'}
                  </Button>
                  <Typography
                    variant="body2"
                    sx={{
                      color: '#8C8C8C',
                      fontSize: '0.75rem',
                      fontWeight: 400,
                      lineHeight: 1.6,
                      letterSpacing: '0',
                      textAutospace: 'normal',
                      mt: -0.25,
                    }}
                  >
                    你填写的信息只会用于我就这次咨询与你联系，不会公开展示，也不会用于商业推送。通常会在 24~48 小时内回复你。
                  </Typography>
                </Stack>
            </Card>
          </Grid>
        </Grid>
      </Container>
    </Box>
  );
};

export default ContactSection;
