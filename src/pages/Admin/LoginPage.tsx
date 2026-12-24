import { useState } from 'react';
import { Link as RouterLink, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Box, Typography, TextField, Button, Alert, IconButton, InputAdornment } from '@mui/material';
import { Visibility, VisibilityOff } from '@mui/icons-material';
import { useAuth } from '@/contexts/AuthContext';
import { getFriendlyErrorMessage } from '@/utils/error';
import { useGalleryWorks } from '@/hooks/useGalleryWorks';
import { useSiteConfig } from '@/hooks/useSiteConfig';
import { getImageSource } from '@/utils/imageVariants';

function resolveFrom(state: unknown, search: string): string {
  const stateFrom = (state as { from?: unknown } | null)?.from;
  if (typeof stateFrom === 'string' && stateFrom.startsWith('/admin') && !stateFrom.startsWith('/admin/login')) {
    return stateFrom;
  }
  const params = new URLSearchParams(search);
  const queryFrom = params.get('from');
  if (queryFrom && queryFrom.startsWith('/admin') && !queryFrom.startsWith('/admin/login')) {
    return queryFrom;
  }
  return '/admin';
}

const inputSx = {
  mb: 3,
  '& .MuiOutlinedInput-root': {
    bgcolor: 'rgba(255,255,255,0.03)',
    borderRadius: 0,
    '& fieldset': { borderColor: 'rgba(255,255,255,0.12)' },
    '&:hover fieldset': { borderColor: 'rgba(255,255,255,0.25)' },
    '&.Mui-focused fieldset': { borderColor: 'primary.main' },
    '& input': { fontSize: '1rem' },
  },
  '& .MuiInputLabel-root': { color: 'text.secondary', fontSize: '0.95rem' },
  '& .MuiInputLabel-root.Mui-focused': { color: 'primary.main' },
};

const LoginPage = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const { data: featuredData } = useGalleryWorks({ featured: true, pageSize: 1 });
  const { data: siteConfig } = useSiteConfig();
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  const featuredWork = featuredData?.items?.[0];
  const featuredSrc = featuredWork?.coverImage
    ? getImageSource(featuredWork.coverImage, featuredWork.coverImageVariants, 'medium')
    : '';
  const bioSrc = siteConfig?.bioImage
    ? getImageSource(siteConfig.bioImage, siteConfig.bioImageVariants, 'medium')
    : '';

  const candidates = [
    featuredSrc ? { src: featuredSrc, caption: featuredWork?.title || '' } : null,
    bioSrc && bioSrc !== featuredSrc
      ? { src: bioSrc, caption: `Photographer Portrait / ${siteConfig?.brandName || 'XOICE'}` }
      : null,
  ].filter((item): item is { src: string; caption: string } => Boolean(item));

  const activeVisual = candidates.find((item) => item.src !== failedSrc) || null;

  const state = (location.state || {}) as { from?: unknown; expired?: unknown };
  const from = resolveFrom(location.state, location.search);
  const initialExpired = state.expired === true || new URLSearchParams(location.search).get('expired') === '1';
  const [expiredDismissed, setExpiredDismissed] = useState(false);
  const showExpired = initialExpired && !expiredDismissed && !error;

  if (isAuthenticated) {
    return <Navigate to={from} replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login({ email, password });
      setExpiredDismissed(true);
      navigate(from, { replace: true });
    } catch (err: unknown) {
      setError(getFriendlyErrorMessage(err, '登录失败，请检查邮箱和密码'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box
      sx={{
        minHeight: '100vh',
        '@supports (height: 100dvh)': { minHeight: '100dvh' },
        bgcolor: '#060606',
        display: 'flex',
        width: '100%',
      }}
    >
      <Box
        data-testid="login-visual-pane"
        aria-hidden="true"
        sx={{
          display: { xs: 'none', md: 'flex' },
          width: { md: '52%', lg: '56%' },
          flexShrink: 0,
          position: 'relative',
          overflow: 'hidden',
          bgcolor: '#0A0A0A',
          backgroundImage: 'radial-gradient(circle at 30% 25%, rgba(224,164,88,0.09) 0%, rgba(10,10,10,0) 55%), linear-gradient(145deg, #121212 0%, #080808 60%, #0D0B09 100%)',
        }}
      >
        {activeVisual && (
          <Box
            key={activeVisual.src}
            component="img"
            data-testid="login-visual-image"
            src={activeVisual.src}
            alt=""
            aria-hidden="true"
            onError={() => setFailedSrc(activeVisual.src)}
            sx={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              objectPosition: 'center 25%',
              opacity: 0.8,
            }}
          />
        )}

        <Box
          sx={{
            position: 'absolute',
            inset: 0,
            background: activeVisual
              ? 'linear-gradient(to top, rgba(6,6,6,0.88) 0%, rgba(6,6,6,0.35) 50%, rgba(6,6,6,0.3) 100%)'
              : 'linear-gradient(to top, rgba(6,6,6,0.75) 0%, rgba(6,6,6,0.1) 100%)',
            zIndex: 1,
          }}
        />

        {!activeVisual && (
          <Box
            sx={{
              position: 'absolute',
              top: '50%',
              left: 56,
              transform: 'translateY(-50%)',
              zIndex: 1,
            }}
          >
            <Typography
              sx={{
                fontFamily: '"Space Grotesk", sans-serif',
                fontSize: '4.5rem',
                fontWeight: 700,
                letterSpacing: '0.14em',
                color: 'rgba(234,234,234,0.14)',
                lineHeight: 1,
              }}
            >
              XOICE
            </Typography>
            <Typography
              sx={{
                fontFamily: '"Space Grotesk", sans-serif',
                fontSize: '1rem',
                letterSpacing: '0.12em',
                color: 'rgba(255,255,255,0.35)',
                mt: 2,
              }}
            >
              Photography &amp; Visual Stories
            </Typography>
          </Box>
        )}

        <Box
          sx={{
            position: 'absolute',
            left: { md: 40, lg: 48 },
            bottom: { md: 40, lg: 48 },
            right: 48,
            zIndex: 2,
          }}
        >
          <Typography
            sx={{
              fontFamily: '"Space Grotesk", sans-serif',
              fontSize: '12px',
              fontWeight: 500,
              color: '#E0A458',
              letterSpacing: '0.2em',
            }}
          >
            XOICE STUDIO
          </Typography>
          <Typography
            sx={{
              fontSize: '2rem',
              fontWeight: 600,
              color: '#FFFFFF',
              lineHeight: 1.3,
              letterSpacing: '0.02em',
              mt: 1.5,
            }}
          >
            光影之间，记录真实
          </Typography>
          <Typography
            sx={{
              mt: 1.5,
              fontSize: '12px',
              color: 'rgba(255,255,255,0.6)',
              letterSpacing: '0.04em',
            }}
          >
            {activeVisual?.caption || 'Photography & Visual Stories'}
          </Typography>
        </Box>
      </Box>

      <Box
        sx={{
          flex: 1,
          minWidth: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          px: { xs: 3, sm: 4, md: 6 },
          py: { xs: 6, md: 4 },
          bgcolor: '#060606',
        }}
      >
        <Box sx={{ width: '100%', maxWidth: 400 }} data-testid="login-form-panel">
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1.5 }}>
            <Box sx={{ width: 8, height: 8, bgcolor: '#E0A458', flexShrink: 0 }} />
            <Typography
              sx={{
                fontFamily: '"Space Grotesk", sans-serif',
                fontSize: '28px',
                fontWeight: 700,
                letterSpacing: '0.14em',
                color: '#EAEAEA',
                lineHeight: 1.1,
              }}
            >
              XOICE
            </Typography>
          </Box>
          <Typography
            variant="h1"
            sx={{
              fontSize: '0.9rem',
              fontWeight: 400,
              color: 'text.secondary',
              letterSpacing: '0.04em',
              mb: 4.5,
            }}
          >
            摄影管理后台
          </Typography>

          {error && (
            <Alert severity="error" sx={{ mb: 3, borderRadius: 0, bgcolor: 'rgba(244,67,54,0.08)', color: '#f48f8b' }}>
              {error}
            </Alert>
          )}

          {showExpired && (
            <Alert severity="warning" sx={{ mb: 3, borderRadius: 0 }}>
              登录状态已失效，请重新登录（您之前在页面未保存的修改可能已丢失）
            </Alert>
          )}

          <Box component="form" onSubmit={handleSubmit}>
            <TextField
              label="邮箱"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              fullWidth
              required
              sx={inputSx}
            />
            <TextField
              label="密码"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              fullWidth
              required
              sx={{ ...inputSx, mb: 4 }}
              slotProps={{
                input: {
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton
                        aria-label={showPassword ? '隐藏密码' : '显示密码'}
                        onClick={() => setShowPassword((prev) => !prev)}
                        edge="end"
                        size="small"
                        sx={{ color: 'text.secondary' }}
                      >
                        {showPassword ? <VisibilityOff fontSize="small" /> : <Visibility fontSize="small" />}
                      </IconButton>
                    </InputAdornment>
                  ),
                },
              }}
            />
            <Button
              type="submit"
              variant="contained"
              fullWidth
              disabled={loading}
              sx={{
                height: 48,
                borderRadius: 0,
                bgcolor: 'primary.main',
                color: '#0A0A0A',
                fontWeight: 600,
                boxShadow: 'none',
                '&:hover': { bgcolor: '#E8B269', boxShadow: 'none' },
              }}
            >
              {loading ? '登录中...' : '登录'}
            </Button>
          </Box>

          <Box sx={{ mt: 4, textAlign: 'center' }}>
            <Typography
              component={RouterLink}
              to="/"
              sx={{
                fontSize: '13px',
                color: 'text.secondary',
                textDecoration: 'none',
                transition: 'color 0.2s',
                '&:hover': { color: 'primary.main' },
              }}
            >
              ← 返回网站首页
            </Typography>
          </Box>
        </Box>
      </Box>
    </Box>
  );
};

export default LoginPage;
