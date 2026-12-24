import { useRef, useState, useEffect } from 'react';
import { Box, Typography, Container, Button, Card, CardContent, Grid, Stack, IconButton, Tooltip, Fade, TextField, Alert } from '@mui/material';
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
    { icon: <Phone sx={{ fontSize: 24, color: 'primary.main' }} />, label: '电话', value: contact.phone, copyValue: contact.phone, field: 'phone' },
    { icon: <Email sx={{ fontSize: 24, color: 'primary.main' }} />, label: '邮箱', value: contact.email, copyValue: contact.email, field: 'email' },
    { icon: <Chat sx={{ fontSize: 24, color: 'primary.main' }} />, label: '微信', value: contact.wechat, copyValue: contact.wechat, field: 'wechat' },
    { icon: <LocationOn sx={{ fontSize: 24, color: 'primary.main' }} />, label: '位置', value: contact.location, copyValue: null, field: null },
  ] : [];

  const panelSx = {
    bgcolor: '#111',
    border: '1px solid rgba(255,255,255,0.06)',
    height: '100%',
    transition: 'border-color 0.3s cubic-bezier(0.165, 0.84, 0.44, 1), transform 0.3s cubic-bezier(0.165, 0.84, 0.44, 1), box-shadow 0.3s cubic-bezier(0.165, 0.84, 0.44, 1)',
    '&:hover': {
      borderColor: 'rgba(224, 164, 88, 0.35)',
      transform: 'translateY(-2px)',
      boxShadow: '0 16px 36px rgba(0,0,0,0.35)',
    },
  };

  return (
    <Box component="section" ref={sectionRef} id="connect" sx={{ minHeight: '100vh', '@supports (height: 100dvh)': { minHeight: '100dvh' }, py: { xs: 8, sm: 9, md: 15 }, bgcolor: '#080808', scrollMarginTop: '100px' }}>
      <Container maxWidth="xl">
        <Box className="section-title" sx={{ mb: { xs: 4.5, md: 10 } }}>
          <Box sx={{ width: 36, height: 3, bgcolor: 'primary.main', mb: 2.5 }} />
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
              mb: { xs: 2, md: 3 },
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
          <Typography variant="body1" sx={{ fontSize: { xs: '0.95rem', md: '1.05rem' }, color: 'text.secondary', maxWidth: '600px', lineHeight: 1.7 }}>
            有合作意向或想要了解更多？欢迎随时联系我
          </Typography>
        </Box>

        <Grid container spacing={{ xs: 3, md: 4 }} sx={{ mb: { xs: 6, md: 10 } }}>
          <Grid size={{ xs: 12, md: 6 }}>
            <Card className="contact-item" sx={panelSx}>
              <CardContent sx={{ p: { xs: 2.5, sm: 4, md: 5 } }}>
                <Stack spacing={{ xs: 2.75, sm: 3.5 }}>
                  {contactItems.map((item) => (
                    <Stack key={item.label} direction="row" spacing={{ xs: 1.75, sm: 3 }} alignItems="center">
                      <Box sx={{ p: { xs: 1.25, sm: 1.75 }, bgcolor: 'rgba(224,164,88,0.07)', borderRadius: '50%', flexShrink: 0, display: 'flex' }}>
                        {item.icon}
                      </Box>
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Typography variant="body2" sx={{ color: 'text.secondary', fontWeight: 400, letterSpacing: '0.04em', mb: 0.5, fontSize: '0.8rem' }}>
                          {item.label}
                        </Typography>
                        <Stack direction="row" alignItems="center" spacing={1} sx={{ minWidth: 0 }}>
                          <Typography variant="h6" sx={{ fontSize: { xs: '1rem', md: '1.125rem' }, fontWeight: 500, lineHeight: 1.5, color: '#EAEAEA', overflowWrap: 'anywhere', minWidth: 0 }}>
                            {item.value}
                          </Typography>
                          {item.copyValue && item.field && (
                            <Tooltip
                              title={copiedField === item.field ? "已复制!" : "点击复制"}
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
                                  color: copiedField === item.field ? 'primary.main' : 'rgba(255,255,255,0.7)',
                                  '&:hover': { color: 'primary.main', bgcolor: 'rgba(224, 164, 88, 0.1)' }
                                }}
                              >
                                {copiedField === item.field ? <Check fontSize="small" /> : <ContentCopy fontSize="small" />}
                              </IconButton>
                            </Tooltip>
                          )}
                        </Stack>
                      </Box>
                    </Stack>
                  ))}
                </Stack>
              </CardContent>
            </Card>
          </Grid>

          <Grid size={{ xs: 12, md: 6 }}>
            <Card className="contact-item" sx={panelSx}>
              <CardContent sx={{ p: { xs: 2.5, sm: 4, md: 5 } }}>
                <Typography variant="h5" sx={{ mb: 3, fontWeight: 600, fontSize: { xs: '1.25rem', md: '1.4rem' } }}>
                  发送消息
                </Typography>

                {isSuccess && !error && !isPending && (
                  <Alert
                    severity="success"
                    sx={{ mb: 3, borderRadius: '8px', border: '1px solid rgba(76,175,80,0.24)', bgcolor: 'rgba(76,175,80,0.1)', color: '#81c784', alignItems: 'center', fontSize: '0.875rem', fontWeight: 400 }}
                  >
                    消息已发送成功！我会尽快回复你。
                  </Alert>
                )}
                {error && !isSuccess && (
                  <Alert
                    severity="error"
                    sx={{ mb: 3, borderRadius: '8px', border: '1px solid rgba(244,67,54,0.24)', bgcolor: 'rgba(244,67,54,0.1)', color: '#e57373', alignItems: 'center', fontSize: '0.875rem', fontWeight: 400 }}
                  >
                    {getFriendlyErrorMessage(error, '发送失败，请稍后重试或通过电话联系我们')}
                  </Alert>
                )}

                <Stack component="form" onSubmit={onFormSubmit} spacing={{ xs: 2.25, sm: 2.75 }}>
                  <TextField
                    {...register('name')}
                    label="您的姓名"
                    placeholder="请输入您的姓名"
                    error={!!errors.name}
                    helperText={errors.name?.message}
                    fullWidth
                    sx={{
                      '& .MuiOutlinedInput-root': {
                        bgcolor: 'rgba(255,255,255,0.05)',
                        '& fieldset': { borderColor: 'rgba(255,255,255,0.1)' },
                        '&:hover fieldset': { borderColor: 'rgba(255,255,255,0.2)' },
                        '&.Mui-focused fieldset': { borderColor: 'primary.main' },
                      },
                      '& .MuiInputLabel-root': { color: 'text.secondary' },
                      '& .MuiInputLabel-root.Mui-focused': { color: 'primary.main' },
                    }}
                  />
                  <TextField
                    {...register('email')}
                    label="您的邮箱"
                    type="email"
                    placeholder="请输入您的邮箱"
                    error={!!errors.email}
                    helperText={errors.email?.message}
                    fullWidth
                    sx={{
                      '& .MuiOutlinedInput-root': {
                        bgcolor: 'rgba(255,255,255,0.05)',
                        '& fieldset': { borderColor: 'rgba(255,255,255,0.1)' },
                        '&:hover fieldset': { borderColor: 'rgba(255,255,255,0.2)' },
                        '&.Mui-focused fieldset': { borderColor: 'primary.main' },
                      },
                      '& .MuiInputLabel-root': { color: 'text.secondary' },
                      '& .MuiInputLabel-root.Mui-focused': { color: 'primary.main' },
                    }}
                  />
                  <TextField
                    {...register('message')}
                    label="消息内容"
                    placeholder="请输入您的消息"
                    multiline
                    rows={4}
                    error={!!errors.message}
                    helperText={errors.message?.message}
                    fullWidth
                    sx={{
                      '& .MuiOutlinedInput-root': {
                        bgcolor: 'rgba(255,255,255,0.05)',
                        '& fieldset': { borderColor: 'rgba(255,255,255,0.1)' },
                        '&:hover fieldset': { borderColor: 'rgba(255,255,255,0.2)' },
                        '&.Mui-focused fieldset': { borderColor: 'primary.main' },
                      },
                      '& .MuiInputLabel-root': { color: 'text.secondary' },
                      '& .MuiInputLabel-root.Mui-focused': { color: 'primary.main' },
                    }}
                  />
                  <Button
                    type="submit"
                    variant="contained"
                    disabled={isPending}
                    endIcon={<Send sx={{ color: 'inherit' }} />}
                    fullWidth
                    sx={{
                      py: 1.5,
                      borderRadius: '50px',
                      textTransform: 'none',
                      fontSize: '0.9rem',
                      fontWeight: 600,
                      letterSpacing: '0.04em',
                      bgcolor: 'primary.main',
                      color: '#000000',
                      boxShadow: 'none',
                      '&:hover': {
                        bgcolor: 'primary.main',
                        opacity: 0.9,
                        boxShadow: '0 0 25px rgba(224, 164, 88, 0.6)',
                        transform: 'translateY(-2px)',
                      },
                      transition: 'all 0.3s cubic-bezier(0.165, 0.84, 0.44, 1)',
                      '&.Mui-disabled': { bgcolor: '#333', color: '#666' },
                    }}
                  >
                    {isPending ? '发送中...' : '发送消息'}
                  </Button>
                  <Typography
                    variant="body2"
                    sx={{
                      color: 'text.secondary',
                      fontSize: '0.78rem',
                      fontWeight: 400,
                      lineHeight: 1.75,
                      letterSpacing: '0',
                      textAutospace: 'normal',
                      textAlign: 'center',
                      mt: -0.5,
                    }}
                  >
                    你填写的信息只会用于我就这次咨询与你联系，不会公开展示，也不会用于商业推送。通常会在 24~48 小时内回复你。
                  </Typography>
                </Stack>
              </CardContent>
            </Card>
          </Grid>
        </Grid>

        <Box className="contact-item" sx={{ textAlign: 'center' }}>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            感谢您的关注，期待与您的合作
          </Typography>
        </Box>
      </Container>
    </Box>
  );
};

export default ContactSection;
