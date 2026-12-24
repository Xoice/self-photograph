import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Box, Typography, TextField, Button, Alert, Container, Paper } from '@mui/material';
import { useAuth } from '@/contexts/AuthContext';
import { getFriendlyErrorMessage } from '@/utils/error';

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

const LoginPage = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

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
    <Box sx={{ minHeight: '100vh', '@supports (height: 100dvh)': { minHeight: '100dvh' }, bgcolor: '#050505', display: 'flex', alignItems: 'center' }}>
      <Container maxWidth="sm">
        <Paper
          elevation={0}
          sx={{
            p: 5,
            bgcolor: 'background.paper',
            border: '1px solid rgba(255,255,255,0.08)',
            borderRadius: 0,
          }}
        >
          <Typography variant="h4" sx={{ mb: 1, fontWeight: 700 }}>
            管理后台
          </Typography>
          <Typography variant="body2" sx={{ mb: 4, color: 'text.secondary' }}>
            XOICE Photography Admin
          </Typography>

          {error && (
            <Alert severity="error" sx={{ mb: 3, bgcolor: 'rgba(244,67,54,0.1)', color: '#f44336' }}>
              {error}
            </Alert>
          )}

          <Box component="form" onSubmit={handleSubmit}>
            <TextField
              label="邮箱"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              fullWidth
              required
              sx={{
                mb: 3,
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
              label="密码"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              fullWidth
              required
              sx={{
                mb: 4,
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
            {showExpired && (
              <Alert severity="warning" sx={{ mb: 3 }}>
                登录状态已失效，请重新登录（您之前在页面未保存的修改可能已丢失）
              </Alert>
            )}
            <Button
              type="submit"
              variant="contained"
              fullWidth
              disabled={loading}
              sx={{
                py: 1.5,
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
        </Paper>
      </Container>
    </Box>
  );
};

export default LoginPage;
