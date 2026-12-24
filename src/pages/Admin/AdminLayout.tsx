import { useEffect, useRef, useState } from 'react';
import { useNavigate, useLocation, Outlet } from 'react-router-dom';
import { Box, Typography, List, ListItem, ListItemButton, ListItemIcon, ListItemText, IconButton, Divider, CircularProgress, Drawer, Button } from '@mui/material';
import { Dashboard, Image, OndemandVideo, School, Logout, Menu as MenuIcon, Close, PhotoLibrary, Category, Mail, Settings, AccountCircle } from '@mui/icons-material';
import { useAuth } from '@/contexts/AuthContext';
import type { UserProfile } from '@/api/auth';
import { useUnsavedChanges } from '@/contexts/UnsavedChangesContext';
import ConfirmDialog from '@/components/ui/ConfirmDialog';

const menuItems = [
  { label: '概览', path: '/admin', icon: <Dashboard /> },
  { label: '作品管理', path: '/admin/works', icon: <Image /> },
  { label: '视频管理', path: '/admin/videos', icon: <OndemandVideo /> },
  { label: '研学管理', path: '/admin/workshops', icon: <School /> },
  { label: '分类管理', path: '/admin/categories', icon: <Category /> },
  { label: '线索管理', path: '/admin/leads', icon: <Mail /> },
  { label: '站点配置', path: '/admin/site-config', icon: <Settings /> },
  { label: '媒体库', path: '/admin/media', icon: <PhotoLibrary /> },
  { label: '账号设置', path: '/admin/account', icon: <AccountCircle /> },
];

const AdminLayout = () => {
  const { user, loading, isAuthenticated, authError, logout, retryAuth } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { isDirty, setDirty } = useUnsavedChanges();
  const [pendingPath, setPendingPath] = useState<string | null>(null);
  const authEventRef = useRef<'expired' | 'manual' | null>(null);
  const hadAuthenticatedRef = useRef(false);

  useEffect(() => {
    const onUnauthorized = () => {
      authEventRef.current = 'expired';
    };
    window.addEventListener('auth:unauthorized', onUnauthorized);
    return () => window.removeEventListener('auth:unauthorized', onUnauthorized);
  }, []);

  useEffect(() => {
    if (isAuthenticated) {
      hadAuthenticatedRef.current = true;
      authEventRef.current = null;
      return;
    }
    if (authError) return;
    if (!loading && !isAuthenticated) {
      const wasExpired = authEventRef.current === 'expired' || (hadAuthenticatedRef.current && authEventRef.current !== 'manual');
      const from = location.pathname + location.search;
      authEventRef.current = null;
      hadAuthenticatedRef.current = false;
      navigate('/admin/login', {
        replace: true,
        state: wasExpired ? { expired: true, from } : { from },
      });
    }
  }, [loading, isAuthenticated, authError, navigate, location.pathname, location.search]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 路由变更后关闭侧栏，属外部状态同步
    setSidebarOpen(false);
  }, [location]);

  if (loading || !isAuthenticated) {
    if (!loading && authError) {
      return (
        <Box sx={{ minHeight: '100vh', bgcolor: '#050505', display: 'flex', flexDirection: 'column', gap: 2, justifyContent: 'center', alignItems: 'center', px: 3, textAlign: 'center' }}>
          <Typography sx={{ color: 'text.secondary' }}>{authError}</Typography>
          <Button variant="outlined" onClick={retryAuth} sx={{ minHeight: 44 }}>重试</Button>
        </Box>
      );
    }
    return (
      <Box sx={{ minHeight: '100vh', bgcolor: '#050505', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
        <CircularProgress sx={{ color: 'primary.main' }} />
      </Box>
    );
  }

  const handleCloseSidebar = () => setSidebarOpen(false);

  const handleLogout = () => {
    if (isDirty) {
      setPendingPath('/admin/login');
      return;
    }
    authEventRef.current = 'manual';
    logout();
    navigate('/admin/login');
  };

  const handleNavigate = (path: string) => {
    if (isDirty && path !== location.pathname) {
      setPendingPath(path);
      return;
    }
    navigate(path);
  };

  const handleDiscardAndNavigate = () => {
    if (!pendingPath) return;
    setDirty(false);
    const path = pendingPath;
    setPendingPath(null);
    if (path === '/admin/login') {
      authEventRef.current = 'manual';
      logout();
    }
    navigate(path);
  };

  const sidebarWidth = 240;

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: '#050505', display: 'flex' }}>
      <Box
        sx={{
          display: { xs: 'flex', md: 'none' },
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          height: 'calc(56px + env(safe-area-inset-top))',
          pt: 'env(safe-area-inset-top)',
          bgcolor: '#0B0B0B',
          borderBottom: '1px solid rgba(255,255,255,0.08)',
          alignItems: 'center',
          justifyContent: 'space-between',
          px: 2,
          zIndex: 1100,
        }}
      >
        <IconButton aria-label="打开后台菜单" onClick={() => setSidebarOpen(true)} sx={{ color: 'inherit', width: 44, height: 44 }}>
          <MenuIcon />
        </IconButton>
        <Typography variant="h6" sx={{ fontWeight: 700, color: 'primary.main' }}>
          XOICE Admin
        </Typography>
        <Box sx={{ width: 44 }} />
      </Box>

      <Box
        sx={{
          width: sidebarWidth,
          flexShrink: 0,
          bgcolor: '#0B0B0B',
          borderRight: '1px solid rgba(255,255,255,0.08)',
          display: { xs: 'none', md: 'flex' },
          flexDirection: 'column',
          position: 'fixed',
          top: 0,
          bottom: 0,
          left: 0,
          zIndex: 1000,
        }}
      >
        <SidebarContent user={user} location={location} onLogout={handleLogout} onNavigate={handleNavigate} />
      </Box>

      <Drawer
        anchor="left"
        open={sidebarOpen}
        onClose={handleCloseSidebar}
        sx={{ display: { xs: 'block', md: 'none' }, '& .MuiBackdrop-root': { bgcolor: 'rgba(0,0,0,0.5)' } }}
        slotProps={{
          paper: {
            sx: {
              width: 'min(86vw, 320px)',
              bgcolor: '#0B0B0B',
              color: 'text.primary',
              borderRight: '1px solid rgba(255,255,255,0.08)',
              pb: 'env(safe-area-inset-bottom)',
              display: 'flex',
              flexDirection: 'column',
            },
          },
        }}
      >
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', p: 1, pt: 'calc(0.5rem + env(safe-area-inset-top))' }}>
          <IconButton aria-label="关闭后台菜单" onClick={handleCloseSidebar} sx={{ color: 'inherit', width: 44, height: 44 }}>
            <Close />
          </IconButton>
        </Box>
        <Box sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
          <SidebarContent user={user} location={location} onLogout={handleLogout} onNavigate={handleNavigate} />
        </Box>
      </Drawer>

      <ConfirmDialog
        open={Boolean(pendingPath)}
        title="放弃未保存修改？"
        description="当前页面还有未保存的内容，离开后这些修改将丢失。"
        confirmLabel="放弃并离开"
        onClose={() => setPendingPath(null)}
        onConfirm={handleDiscardAndNavigate}
      />

      <Box
        component="main"
        sx={{
          flex: 1,
          ml: { xs: 0, md: `${sidebarWidth}px` },
          mt: { xs: 'calc(60px + env(safe-area-inset-top))', md: '48px' },
          minHeight: '100vh',
        }}
      >
        <Outlet />
      </Box>
    </Box>
  );
};

function SidebarContent({ user, location, onLogout, onNavigate }: { user: UserProfile | null; location: { pathname: string }; onLogout: () => void; onNavigate: (path: string) => void }) {
  return (
    <>
      <Box sx={{ p: 3, pb: 2 }}>
        <Typography variant="h6" sx={{ fontWeight: 700, color: 'primary.main', letterSpacing: '0.05em' }}>
          XOICE
        </Typography>
        <Typography variant="caption" sx={{ color: 'text.secondary' }}>
          管理后台
        </Typography>
      </Box>

      <Divider sx={{ borderColor: 'rgba(255,255,255,0.08)' }} />

      <List sx={{ flex: 1, px: 1, py: 2, overflowY: 'auto' }}>
        {menuItems.map((item) => {
          const isActive = item.path === '/admin/workshops'
            ? location.pathname.startsWith('/admin/workshops')
            : location.pathname === item.path;
          return (
            <ListItem key={item.path} disablePadding sx={{ mb: 0.5 }}>
              <ListItemButton
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(item.path);
                }}
                sx={{
                  position: 'relative',
                  borderRadius: 0,
                  bgcolor: isActive ? 'rgba(224,164,88,0.1)' : 'transparent',
                  '&::before': isActive ? {
                    content: '""',
                    position: 'absolute',
                    left: 0,
                    top: 8,
                    bottom: 8,
                    width: 3,
                    bgcolor: 'primary.main',
                  } : undefined,
                  '&:hover': { bgcolor: isActive ? 'rgba(224,164,88,0.14)' : 'rgba(255,255,255,0.04)' },
                }}
              >
                <ListItemIcon sx={{ color: isActive ? 'primary.main' : 'text.secondary', minWidth: 40 }}>
                  {item.icon}
                </ListItemIcon>
                <ListItemText
                  primary={item.label}
                  primaryTypographyProps={{
                    fontSize: '0.9rem',
                    color: isActive ? 'primary.main' : 'text.primary',
                    fontWeight: isActive ? 600 : 400,
                  }}
                />
              </ListItemButton>
            </ListItem>
          );
        })}
      </List>

      <Divider sx={{ borderColor: 'rgba(255,255,255,0.08)' }} />

      <Box sx={{ p: 2 }}>
        <Typography variant="body2" sx={{ color: 'text.secondary', mb: 1, fontSize: '0.8rem' }}>
          {user?.name}
        </Typography>
        <ListItemButton
          onClick={onLogout}
          sx={{ borderRadius: 0, px: 2, minHeight: 44 }}
        >
          <ListItemIcon sx={{ color: 'text.secondary', minWidth: 40 }}>
            <Logout />
          </ListItemIcon>
          <ListItemText primary="退出登录" primaryTypographyProps={{ fontSize: '0.9rem' }} />
        </ListItemButton>
      </Box>
    </>
  );
}

export default AdminLayout;
