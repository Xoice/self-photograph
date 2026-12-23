import { useState, useRef, useEffect } from 'react';
import { Typography, IconButton, Popover, Stack, Button, Box } from '@mui/material';
import { Share, ContentCopy, Check, Chat, Public, Tag, ArrowBack, IosShare } from '@mui/icons-material';

interface ShareButtonProps {
  title: string;
  url?: string;
}

export default function ShareButton({ title, url }: ShareButtonProps) {
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const [view, setView] = useState<'menu' | 'wechat'>('menu');
  const [qrFailed, setQrFailed] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout>>(null);
  const shareButtonRef = useRef<HTMLButtonElement>(null);
  const firstActionRef = useRef<HTMLButtonElement>(null);

  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  useEffect(() => {
    return () => { if (timerRef.current) clearTimeout(timerRef.current); };
  }, []);

  useEffect(() => {
    if (!anchorEl) return;
    const frame = requestAnimationFrame(() => firstActionRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [anchorEl, view]);

  const handleClose = () => {
    setAnchorEl(null);
    setView('menu');
    setCopyFailed(false);
    shareButtonRef.current?.focus();
  };

  const SITE_URL = (import.meta.env.VITE_SITE_URL || 'https://xoice.com').replace(/\/+$/, '');
  const BRAND_NAME = import.meta.env.VITE_BRAND_NAME || 'XOICE Photography';
  const shareUrl = url
    ? (/^https?:\/\//i.test(url) ? url : `${SITE_URL}${url.startsWith('/') ? url : `/${url}`}`)
    : window.location.href;
  const shareText = `${title} - ${BRAND_NAME}`;

  const markCopied = () => {
    setCopied(true);
    setCopyFailed(false);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setCopied(false), 2000);
  };

  const legacyCopy = () => {
    const input = document.createElement('input');
    input.value = shareUrl;
    input.setAttribute('readonly', '');
    input.style.position = 'fixed';
    input.style.opacity = '0';
    document.body.appendChild(input);
    input.select();
    let succeeded = false;
    try {
      succeeded = document.execCommand('copy');
    } catch {
      succeeded = false;
    }
    document.body.removeChild(input);
    if (succeeded) {
      markCopied();
    } else {
      setCopyFailed(true);
    }
  };

  const handleCopy = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        markCopied();
        return;
      }
      legacyCopy();
    } catch {
      legacyCopy();
    }
  };

  const handleNativeShare = async () => {
    try {
      await navigator.share({ title, text: shareText, url: shareUrl });
      handleClose();
    } catch {
      // 用户取消系统分享时保持当前弹层
    }
  };

  const handleWeibo = () => {
    const text = encodeURIComponent(shareText);
    const urlEncoded = encodeURIComponent(shareUrl);
    window.open(`https://service.weibo.com/share/share.php?title=${text}&url=${urlEncoded}`, '_blank', 'noopener,noreferrer');
  };

  const handleTwitter = () => {
    const text = encodeURIComponent(shareText);
    const urlEncoded = encodeURIComponent(shareUrl);
    window.open(`https://twitter.com/intent/tweet?text=${text}&url=${urlEncoded}`, '_blank', 'noopener,noreferrer');
  };

  const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(shareUrl)}`;

  const actionButtonSx = {
    justifyContent: 'flex-start',
    textTransform: 'none',
    color: '#EAEAEA',
    bgcolor: 'rgba(255,255,255,0.05)',
    '&:hover': { bgcolor: 'rgba(224,164,88,0.1)' },
  };

  return (
    <>
      <IconButton
        ref={shareButtonRef}
        onClick={(e) => setAnchorEl(e.currentTarget)}
        aria-label={`分享 ${title}`}
        aria-controls={anchorEl ? 'share-menu' : undefined}
        aria-haspopup="dialog"
        sx={{
          color: 'primary.main',
          '&:hover': { bgcolor: 'rgba(224,164,88,0.1)' },
        }}
      >
        <Share />
      </IconButton>

      <Popover
        open={Boolean(anchorEl)}
        anchorEl={anchorEl}
        onClose={handleClose}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        transformOrigin={{ vertical: 'top', horizontal: 'left' }}
        slotProps={{ paper: { id: 'share-menu', role: 'dialog', 'aria-label': `分享 ${title}`, sx: { bgcolor: '#111', border: '1px solid rgba(224,164,88,0.2)', p: 2, minWidth: 240 } } }}
      >
        {view === 'wechat' ? (
          <Stack spacing={1.5} alignItems="center">
            <Box sx={{ width: '100%', display: 'flex', alignItems: 'center', gap: 1 }}>
              <Button size="small" startIcon={<ArrowBack />} onClick={() => setView('menu')} sx={{ color: 'text.secondary', textTransform: 'none', minWidth: 0, px: 0.5 }}>
                返回
              </Button>
              <Typography variant="body2" sx={{ fontWeight: 600, color: 'primary.main' }}>
                微信扫码分享
              </Typography>
            </Box>
            {qrFailed ? (
              <Box sx={{ width: 200, height: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: '#1a1a1a', color: 'text.secondary', textAlign: 'center', p: 2, fontSize: '0.85rem' }}>
                二维码生成失败，请复制链接发送
              </Box>
            ) : (
              <Box
                component="img"
                src={qrImageUrl}
                alt="微信分享二维码"
                onError={() => setQrFailed(true)}
                sx={{ width: 200, height: 200, bgcolor: '#fff', display: 'block' }}
              />
            )}
            <Typography variant="caption" sx={{ color: 'text.secondary', textAlign: 'center' }}>
              使用微信「扫一扫」打开链接
            </Typography>
            <Button fullWidth size="small" startIcon={<ContentCopy />} onClick={handleCopy} sx={actionButtonSx}>
              {copied ? '已复制链接' : '复制链接发微信好友'}
            </Button>
          </Stack>
        ) : (
          <>
            <Typography variant="body2" sx={{ fontWeight: 600, mb: 1.5, color: 'primary.main' }}>
              分享到
            </Typography>
            {copyFailed && (
              <Box sx={{ mb: 1.5 }}>
                <Typography variant="caption" sx={{ color: '#f0b35e', display: 'block', mb: 0.5 }}>
                  自动复制失败，请手动复制链接：
                </Typography>
                <Box component="input" readOnly value={shareUrl} onFocus={(e) => e.currentTarget.select()} sx={{ width: '100%', bgcolor: '#1a1a1a', color: '#EAEAEA', border: '1px solid #333', p: 1, fontSize: '0.75rem' }} />
              </Box>
            )}
            <Stack spacing={1}>
              {canNativeShare && (
                <Button ref={firstActionRef} fullWidth startIcon={<IosShare sx={{ color: 'primary.main' }} />} onClick={handleNativeShare} sx={actionButtonSx}>
                  系统分享
                </Button>
              )}
              <Button
                ref={canNativeShare ? undefined : firstActionRef}
                fullWidth
                startIcon={copied ? <Check sx={{ color: 'primary.main' }} /> : <ContentCopy sx={{ color: 'primary.main' }} />}
                onClick={handleCopy}
                sx={{
                  ...actionButtonSx,
                  color: copied ? 'primary.main' : '#EAEAEA',
                  bgcolor: copied ? 'rgba(224,164,88,0.1)' : 'rgba(255,255,255,0.05)',
                }}
              >
                {copied ? '已复制链接' : '复制链接'}
              </Button>
              <Button fullWidth startIcon={<Chat sx={{ color: 'primary.main' }} />} onClick={() => { setQrFailed(false); setView('wechat'); }} sx={actionButtonSx}>
                微信（二维码）
              </Button>
              <Button fullWidth onClick={handleWeibo} startIcon={<Public sx={{ color: 'primary.main' }} />} sx={actionButtonSx}>
                微博
              </Button>
              <Button fullWidth onClick={handleTwitter} startIcon={<Tag sx={{ color: 'primary.main' }} />} sx={actionButtonSx}>
                Twitter
              </Button>
            </Stack>
          </>
        )}
      </Popover>
    </>
  );
}
