import { useEffect, useRef, useState, useCallback } from 'react';
import { Box, Typography, Container, TextField, Button, CircularProgress, Alert, Divider } from '@mui/material';
import apiClient from '@/api/client';
import ImageUploader from '@/components/ui/ImageUploader';
import { getFriendlyErrorMessage } from '@/utils/error';
import { useUnsavedChanges } from '@/contexts/UnsavedChangesContext';
import { z } from 'zod';
import { zodFieldErrors, summarizeFieldErrors, type FieldErrors } from '@/utils/formValidation';

const siteConfigSchema = z.object({
  brandName: z.string().trim().min(1, '请输入品牌名称'),
  heroTitle: z.string().trim().min(1, '请输入 Hero 标题'),
  heroSubtitle: z.string().trim().min(1, '请输入 Hero 副标题'),
  bioTitle: z.string().trim().min(1, '请输入关于标题'),
  bioContent: z.string().trim().min(1, '请输入关于内容'),
  footerText: z.string().trim().min(1, '请输入页脚文字'),
  contact: z.object({
    phone: z.string().trim().min(1, '请输入电话'),
    email: z.string().trim().email('请输入有效邮箱'),
    wechat: z.string().trim().min(1, '请输入微信号'),
    location: z.string().trim().min(1, '请输入位置'),
  }),
  socialLinks: z.object({
    bilibili: z.string().trim().url('请输入有效的 B 站链接').refine((v) => /^https?:\/\//i.test(v), 'B 站链接必须以 http(s):// 开头').or(z.literal('')),
  }),
});

const siteConfigFieldLabels: Record<string, string> = {
  brandName: '品牌名',
  heroTitle: 'Hero 标题',
  heroSubtitle: 'Hero 副标题',
  bioTitle: '关于标题',
  bioContent: '简介内容',
  footerText: '页脚文字',
  'contact.phone': '联系电话',
  'contact.email': '联系邮箱',
  'contact.wechat': '微信号',
  'contact.location': '联系位置',
  'socialLinks.bilibili': 'B站链接',
  contactPhone: '联系电话',
  contactEmail: '联系邮箱',
  contactWechat: '微信号',
  locationText: '联系位置',
  bilibiliUrl: 'B站链接',
};

interface SiteConfig {
  brandName: string;
  heroTitle: string;
  heroSubtitle: string;
  bioTitle: string;
  bioContent: string;
  bioImage?: string;
  contact: { phone: string; email: string; wechat: string; location: string };
  socialLinks: { bilibili?: string };
  footerText: string;
}

const SiteConfigPage = () => {
  const [config, setConfig] = useState<SiteConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [saving, setSaving] = useState(false);
  const [formErrors, setFormErrors] = useState<FieldErrors>({});
  const [isDirty, setIsDirty] = useState(false);
  const { setDirty } = useUnsavedChanges();
  const initialConfigRef = useRef<SiteConfig | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout>>(null);

  useEffect(() => {
    return () => { if (timerRef.current) clearTimeout(timerRef.current); };
  }, []);

  useEffect(() => {
    setDirty(isDirty);
    return () => setDirty(false);
  }, [isDirty, setDirty]);

  useEffect(() => {
    if (!config) return;
    const handler = (e: BeforeUnloadEvent) => {
      if (isDirty) {
        e.preventDefault();
      }
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [isDirty, config]);

  useEffect(() => {
    apiClient.get<SiteConfig>('/admin/site/config')
      .then((res) => {
        setConfig(res);
        initialConfigRef.current = res;
      })
      .catch((err) => setError(getFriendlyErrorMessage(err, '加载失败')))
      .finally(() => setLoading(false));
  }, []);

  const updateConfig = useCallback((patch: Partial<SiteConfig>) => {
    setConfig((prev) => {
      if (!prev) return prev;
      const next = { ...prev, ...patch };
      setIsDirty(JSON.stringify(next) !== JSON.stringify(initialConfigRef.current));
      return next;
    });
  }, []);

  const updateContact = useCallback((patch: Partial<SiteConfig['contact']>) => {
    setConfig((prev) => {
      if (!prev) return prev;
      const next = { ...prev, contact: { ...prev.contact, ...patch } };
      setIsDirty(JSON.stringify(next) !== JSON.stringify(initialConfigRef.current));
      return next;
    });
  }, []);

  const updateSocial = useCallback((patch: Partial<SiteConfig['socialLinks']>) => {
    setConfig((prev) => {
      if (!prev) return prev;
      const next = { ...prev, socialLinks: { ...prev.socialLinks, ...patch } };
      setIsDirty(JSON.stringify(next) !== JSON.stringify(initialConfigRef.current));
      return next;
    });
  }, []);

  const focusField = (fieldKey: string) => {
    requestAnimationFrame(() => {
      const el = document.getElementById(fieldKey);
      if (el) {
        el.focus({ preventScroll: true });
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    });
  };

  const handleSave = async () => {
    if (!config) return;
    const result = siteConfigSchema.safeParse(config);
    if (!result.success) {
      const errors = zodFieldErrors(result.error);
      setFormErrors(errors);
      setError(summarizeFieldErrors(errors, siteConfigFieldLabels));
      focusField(Object.keys(errors)[0]);
      return;
    }
    setSaving(true);
    setError('');
    setSuccess('');
    setFormErrors({});
    try {
      await apiClient.put('/admin/site/config', {
        brandName: config.brandName,
        heroTitle: config.heroTitle,
        heroSubtitle: config.heroSubtitle,
        bioTitle: config.bioTitle,
        bioContent: config.bioContent,
        bioImage: config.bioImage || '',
        contactPhone: config.contact.phone,
        contactEmail: config.contact.email,
        contactWechat: config.contact.wechat,
        locationText: config.contact.location,
        bilibiliUrl: config.socialLinks.bilibili,
        footerText: config.footerText,
      });
      initialConfigRef.current = config;
      setIsDirty(false);
      setSuccess('保存成功');
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setSuccess(''), 3000);
    } catch (err: unknown) {
      let message = getFriendlyErrorMessage(err, '保存失败');
      Object.entries({
        contactPhone: '联系电话',
        contactEmail: '联系邮箱',
        contactWechat: '微信号',
        locationText: '联系位置',
        bilibiliUrl: 'B站链接',
      }).forEach(([en, zh]) => {
        if (message.includes(en)) message = message.replaceAll(en, zh);
      });
      setError(message);
      const backendFieldMatch = Object.keys(siteConfigFieldLabels).find((key) => {
        const label = siteConfigFieldLabels[key];
        return message.includes(label) || message.toLowerCase().includes(key.toLowerCase().split('.').pop() || '');
      });
      if (backendFieldMatch) {
        setFormErrors({ [backendFieldMatch]: message });
        focusField(backendFieldMatch);
      }
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <Container maxWidth="lg" sx={{ py: 4, display: 'flex', justifyContent: 'center' }}>
        <CircularProgress sx={{ color: 'primary.main' }} />
      </Container>
    );
  }

  if (!config) {
    return (
      <Container maxWidth="lg" sx={{ py: 4 }}>
        <Alert severity="error">无法加载站点配置</Alert>
      </Container>
    );
  }

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      {error && (
        <Alert severity="error" sx={{ mb: 3, bgcolor: 'rgba(244,67,54,0.1)', color: '#f44336' }} onClose={() => setError('')}>
          {error}
        </Alert>
      )}
      {success && (
        <Alert severity="success" sx={{ mb: 3, bgcolor: 'rgba(76,175,80,0.1)', color: '#4caf50' }}>
          {success}
        </Alert>
      )}

      <Box sx={{ display: 'flex', justifyContent: 'flex-start', alignItems: 'center', gap: 3, mb: 4, flexWrap: 'wrap' }}>
        <Typography variant="h4" sx={{ fontWeight: 700 }}>站点配置</Typography>
        <Button
          variant="contained"
          onClick={handleSave}
          disabled={saving}
          sx={{ minHeight: 44 }}
        >
          {saving ? '保存中...' : isDirty ? '保存 *' : '保存'}
        </Button>
      </Box>

      <Typography variant="h6" sx={{ mb: 2, color: 'primary.main' }}>品牌信息</Typography>
      <Box sx={{ display: 'grid', gap: 2, mb: 4 }}>
        <TextField id="brandName" name="brandName" label="品牌名称" value={config.brandName} onChange={(e) => updateConfig({ brandName: e.target.value })} fullWidth error={!!formErrors.brandName} helperText={formErrors.brandName || ' '} />
        <TextField id="heroTitle" name="heroTitle" label="Hero 标题" value={config.heroTitle} onChange={(e) => updateConfig({ heroTitle: e.target.value })} fullWidth error={!!formErrors.heroTitle} helperText={formErrors.heroTitle || '空格分割为两行，如 XOICE PHOTOGRAPH'} />
        <TextField id="heroSubtitle" name="heroSubtitle" label="Hero 副标题" value={config.heroSubtitle} onChange={(e) => updateConfig({ heroSubtitle: e.target.value })} fullWidth error={!!formErrors.heroSubtitle} helperText={formErrors.heroSubtitle || ' '} />
        <TextField id="footerText" name="footerText" label="页脚文字" value={config.footerText} onChange={(e) => updateConfig({ footerText: e.target.value })} fullWidth error={!!formErrors.footerText} helperText={formErrors.footerText || ' '} />
      </Box>

      <Divider sx={{ borderColor: '#222', my: 4 }} />

      <Typography variant="h6" sx={{ mb: 2, color: 'primary.main' }}>关于信息</Typography>
      <Box sx={{ display: 'grid', gap: 2, mb: 4 }}>
        <TextField id="bioTitle" name="bioTitle" label="关于标题" value={config.bioTitle} onChange={(e) => updateConfig({ bioTitle: e.target.value })} fullWidth error={!!formErrors.bioTitle} helperText={formErrors.bioTitle || ' '} />
        <TextField id="bioContent" name="bioContent" label="关于内容" value={config.bioContent} onChange={(e) => updateConfig({ bioContent: e.target.value })} fullWidth multiline rows={4} error={!!formErrors.bioContent} helperText={formErrors.bioContent || ' '} />
        <Box>
          <Typography variant="body2" sx={{ color: 'text.secondary', mb: 1 }}>关于照片（肖像照）</Typography>
          <ImageUploader
            value={config.bioImage || ''}
            onChange={(url) => updateConfig({ bioImage: url })}
            label="肖像照"
            aspectRatio={4 / 5}
            enableCrop={true}
          />
        </Box>
      </Box>

      <Divider sx={{ borderColor: '#222', my: 4 }} />

      <Typography variant="h6" sx={{ mb: 2, color: 'primary.main' }}>联系方式</Typography>
      <Box sx={{ display: 'grid', gap: 2, mb: 4 }}>
        <TextField id="contact.phone" name="contact.phone" label="电话" value={config.contact.phone} onChange={(e) => updateContact({ phone: e.target.value })} fullWidth error={!!formErrors['contact.phone']} helperText={formErrors['contact.phone'] || ' '} />
        <TextField id="contact.email" name="contact.email" label="邮箱" value={config.contact.email} onChange={(e) => updateContact({ email: e.target.value })} fullWidth error={!!formErrors['contact.email']} helperText={formErrors['contact.email'] || ' '} />
        <TextField id="contact.wechat" name="contact.wechat" label="微信" value={config.contact.wechat} onChange={(e) => updateContact({ wechat: e.target.value })} fullWidth error={!!formErrors['contact.wechat']} helperText={formErrors['contact.wechat'] || ' '} />
        <TextField id="contact.location" name="contact.location" label="位置" value={config.contact.location} onChange={(e) => updateContact({ location: e.target.value })} fullWidth error={!!formErrors['contact.location']} helperText={formErrors['contact.location'] || '具体到省市区，如 广东省深圳市南山区'} />
      </Box>

      <Divider sx={{ borderColor: '#222', my: 4 }} />

      <Typography variant="h6" sx={{ mb: 2, color: 'primary.main' }}>社交媒体</Typography>
      <Box sx={{ display: 'grid', gap: 2, mb: 4 }}>
        <TextField id="socialLinks.bilibili" name="socialLinks.bilibili" label="B站空间链接" value={config.socialLinks.bilibili || ''} onChange={(e) => updateSocial({ bilibili: e.target.value })} fullWidth error={!!formErrors['socialLinks.bilibili']} helperText={formErrors['socialLinks.bilibili'] || '可留空，填写后需为完整 https 链接'} />
      </Box>

      <Box
        sx={{
          position: 'sticky',
          bottom: 0,
          zIndex: 10,
          bgcolor: '#0e0e0e',
          borderTop: '1px solid #222',
          p: 2,
          mb: -2,
          boxShadow: '0 -6px 20px rgba(0,0,0,0.45)',
        }}
      >
        {error && (
          <Alert severity="error" sx={{ mb: 2, bgcolor: 'rgba(244,67,54,0.12)', color: '#f44336' }}>
            {error}
          </Alert>
        )}
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
          {isDirty && <Typography variant="body2" sx={{ color: 'primary.main' }}>有未保存的更改</Typography>}
          <Button variant="contained" onClick={handleSave} disabled={saving} sx={{ minHeight: 44, minWidth: 120 }}>
            {saving ? '保存中...' : isDirty ? '保存 *' : '保存'}
          </Button>
        </Box>
      </Box>
    </Container>
  );
};

export default SiteConfigPage;
