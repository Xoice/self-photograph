import { useState, useRef, useEffect, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Box, Typography, Stack, Fade, Paper, Drawer, IconButton, Divider, Collapse, ButtonBase } from '@mui/material';
import { ExpandMore, Menu as MenuIcon, Close, ExpandLess } from '@mui/icons-material';
import { handleNavigation } from '../../utils/navigation';
import { useGalleryCategories } from '../../hooks/useGalleryCategories';
import { useSiteConfig } from '../../hooks/useSiteConfig';

const navItems = [
  { label: '首页', id: 'hero' },
  { label: '画廊', id: 'gallery', hasSubmenu: true },
  { label: '影视', id: 'video' },
  { label: '摄影研学', id: 'photographystudy' },
  { label: '联系', id: 'connect' },
];

const Navbar = () => {
  const [hoveredMenu, setHoveredMenu] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileExpandMenu, setMobileExpandMenu] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hoverOpenedAtRef = useRef(0);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const firstMenuItemRef = useRef<HTMLAnchorElement>(null);
  const navigate = useNavigate();
  const location = useLocation();
  const { data: categories = [] } = useGalleryCategories();
  const { data: config } = useSiteConfig();
  const brandName = config?.brandName || 'XOICE';

  const clearCloseTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const scheduleCloseMenu = () => {
    clearCloseTimer();
    timerRef.current = setTimeout(() => setHoveredMenu(null), 300);
  };

  const closeSubmenuAndFocusTrigger = useCallback(() => {
    clearCloseTimer();
    setHoveredMenu(null);
    triggerRef.current?.focus();
  }, [clearCloseTimer]);

  useEffect(() => {
    return () => clearCloseTimer();
  }, [clearCloseTimer]);

  useEffect(() => {
    if (!hoveredMenu) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeSubmenuAndFocusTrigger();
      }
    };
    const onPointerDown = (event: PointerEvent) => {
      if (event.target instanceof Element && !event.target.closest('#gallery-nav-menu') && !event.target.closest('button[aria-haspopup="menu"]')) {
        clearCloseTimer();
        setHoveredMenu(null);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [hoveredMenu, clearCloseTimer, closeSubmenuAndFocusTrigger]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 路由变更后关闭菜单，属外部状态同步
    setMobileOpen(false);
    setHoveredMenu(null);
  }, [location]);

  if (location.pathname.startsWith('/admin')) return null;

  const activeId = location.pathname.startsWith('/gallery')
    ? 'gallery'
    : location.pathname === '/' && location.hash
      ? location.hash.replace(/^#/, '')
      : '';

  const handleNavClick = (targetId: string) => {
    handleNavigation(targetId, navigate, location);
  };

  const handleLogoClick = (event: React.MouseEvent) => {
    event.preventDefault();
    if (location.pathname === '/') {
      handleNavClick('hero');
      if (location.hash !== '#hero') {
        navigate({ pathname: '/', hash: '#hero' });
      }
    } else {
      navigate('/');
    }
  };

  const handleMobileNavClick = (targetId: string) => {
    setMobileOpen(false);
    clearCloseTimer();
    timerRef.current = setTimeout(() => handleNavClick(targetId), 100);
  };

  const handleCategoryClick = (slug: string) => {
    clearCloseTimer();
    setHoveredMenu(null);
    setMobileOpen(false);
    navigate(`/gallery?category=${slug}`);
  };

  const handleAllWorksClick = () => {
    clearCloseTimer();
    setHoveredMenu(null);
    setMobileOpen(false);
    navigate('/gallery');
  };

  return (
    <>
      <Box
        component="nav"
        sx={{
          position: 'fixed',
          top: 0,
          width: '100%',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          px: { xs: 2, md: 4 },
          py: 2,
          pt: 'calc(1rem + env(safe-area-inset-top))',
          zIndex: 100,
          bgcolor: 'rgba(6,6,6,0.86)',
          borderBottom: '1px solid rgba(255,255,255,0.06)',
          color: '#EAEAEA',
        }}
      >
        <Box
          component="a"
          href="/"
          onClick={handleLogoClick}
          aria-label={`${brandName} 返回首页`}
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1.25,
            textDecoration: 'none',
            color: '#EAEAEA',
            minHeight: 44,
            fontFamily: "'Space Grotesk', -apple-system, sans-serif",
            '&:hover .brand-name': { color: 'primary.main' },
          }}
        >
          <Box component="span" sx={{ width: 8, height: 8, bgcolor: 'primary.main', flexShrink: 0, transition: 'transform 0.3s', '.MuiBox-root:hover &': { transform: 'rotate(45deg)' } }} />
          <Typography
            className="brand-name"
            component="span"
            sx={{
              fontFamily: 'inherit',
              fontWeight: 700,
              fontSize: { xs: '1.05rem', md: '1.2rem' },
              letterSpacing: '0.14em',
              textTransform: 'uppercase',
              transition: 'color 0.25s',
            }}
          >
            {brandName}
          </Typography>
        </Box>

        <IconButton
          className="interactable"
          aria-label="打开菜单"
          onClick={() => setMobileOpen(true)}
          sx={{
            display: { xs: 'flex', md: 'none' },
            color: 'inherit',
            width: 44,
            height: 44,
            p: 1,
          }}
        >
          <MenuIcon sx={{ fontSize: 28 }} />
        </IconButton>

        <Box sx={{ position: 'relative', display: { xs: 'none', md: 'flex' } }}>
          <Stack direction="row" spacing={4}>
            {navItems.map((item) => {
              const isMenuOpen = Boolean(item.hasSubmenu && hoveredMenu === item.label);
              const isActive = activeId === item.id;
              const triggerSx = {
                fontFamily: "'Space Grotesk', 'Noto Sans SC', sans-serif",
                fontSize: '0.92rem',
                fontWeight: 500,
                lineHeight: 1.5,
                letterSpacing: '0.04em',
                textTransform: 'none',
                color: isActive ? 'primary.main' : '#EAEAEA',
                textDecoration: 'none',
                display: 'flex',
                alignItems: 'center',
                gap: 0.5,
                position: 'relative',
                px: 0,
                py: 0.5,
                minHeight: 40,
                borderRadius: 0,
                '&::after': {
                  content: '""',
                  position: 'absolute',
                  bottom: 0,
                  left: 0,
                  width: isMenuOpen || isActive ? '100%' : '0%',
                  height: '2px',
                  bgcolor: 'primary.main',
                  transition: 'width 0.3s ease',
                },
                '&:hover': { color: 'primary.main' },
                '&:hover::after': { width: '100%' },
              };

              return (
                <Box
                  key={item.label}
                  onMouseEnter={() => {
                    clearCloseTimer();
                    if (item.hasSubmenu) {
                      setHoveredMenu(item.label);
                      hoverOpenedAtRef.current = performance.now();
                    }
                  }}
                  onMouseLeave={() => {
                    if (item.hasSubmenu) scheduleCloseMenu();
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape' && isMenuOpen) {
                      e.preventDefault();
                      closeSubmenuAndFocusTrigger();
                    }
                  }}
                  sx={{ position: 'relative' }}
                >
                  {item.hasSubmenu ? (
                    <ButtonBase
                      ref={triggerRef}
                      component="button"
                      type="button"
                      aria-haspopup="menu"
                      aria-expanded={isMenuOpen}
                      aria-controls="gallery-nav-menu"
                      className="interactable"
                      onClick={() => {
                        clearCloseTimer();
                        const justHoverOpened = performance.now() - hoverOpenedAtRef.current < 350;
                        if (justHoverOpened) {
                          hoverOpenedAtRef.current = 0;
                          setHoveredMenu(item.label);
                        } else {
                          setHoveredMenu((prev) => (prev === item.label ? null : item.label));
                        }
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'ArrowDown') {
                          e.preventDefault();
                          clearCloseTimer();
                          setHoveredMenu(item.label);
                          requestAnimationFrame(() => firstMenuItemRef.current?.focus());
                        } else if (e.key === 'Escape') {
                          e.preventDefault();
                          closeSubmenuAndFocusTrigger();
                        }
                      }}
                      sx={triggerSx}
                    >
                      {item.label}
                      <ExpandMore sx={{ fontSize: '1rem', transition: 'transform 0.3s', transform: isMenuOpen ? 'rotate(180deg)' : 'none' }} />
                    </ButtonBase>
                  ) : (
                    <ButtonBase
                      component="a"
                      href={`#${item.id}`}
                      className="interactable"
                      onClick={(e) => {
                        e.preventDefault();
                        handleNavClick(item.id);
                      }}
                      sx={triggerSx}
                    >
                      {item.label}
                    </ButtonBase>
                  )}

                  {item.hasSubmenu && isMenuOpen && (
                    <Box
                      onMouseEnter={() => clearCloseTimer()}
                      onMouseLeave={scheduleCloseMenu}
                      sx={{
                        position: 'absolute',
                        top: '100%',
                        left: '50%',
                        transform: 'translateX(-50%)',
                        mt: 0,
                        pt: 2,
                        zIndex: 1000,
                      }}
                    >
                      <Fade in timeout={180}>
                        <Paper
                          id="gallery-nav-menu"
                          role="menu"
                          aria-label="画廊分类"
                          elevation={0}
                          sx={{
                            p: 3,
                            minWidth: '400px',
                            bgcolor: '#101010',
                            backgroundImage: 'none',
                            border: '1px solid rgba(255,255,255,0.08)',
                            borderRadius: 0,
                          }}
                        >
                          <Stack spacing={3}>
                            <ButtonBase
                              ref={firstMenuItemRef}
                              component="a"
                              href="/gallery"
                              role="menuitem"
                              onClick={(e) => { e.preventDefault(); handleAllWorksClick(); }}
                              sx={{
                                justifyContent: 'flex-start',
                                minHeight: 40,
                                fontSize: '1rem',
                                fontWeight: 700,
                                color: 'primary.main',
                                textTransform: 'uppercase',
                                letterSpacing: '0.1em',
                                '&:hover': { opacity: 0.8 },
                              }}
                            >
                              全部作品
                            </ButtonBase>
                            <Stack direction="row" spacing={6}>
                              {categories.map((category) => (
                                <Box key={category.id} sx={{ minWidth: '120px' }}>
                                  <ButtonBase
                                    component="a"
                                    href={`/gallery?category=${category.slug}`}
                                    role="menuitem"
                                    onClick={(e) => { e.preventDefault(); handleCategoryClick(category.slug); }}
                                    sx={{
                                      justifyContent: 'flex-start',
                                      width: '100%',
                                      minHeight: 40,
                                      fontSize: '1rem',
                                      fontWeight: 700,
                                      mb: 1,
                                      color: 'primary.main',
                                      textTransform: 'uppercase',
                                      letterSpacing: '0.1em',
                                      '&:hover': { opacity: 0.8 },
                                    }}
                                  >
                                    {category.name}
                                  </ButtonBase>
                                  {category.children && category.children.length > 0 && (
                                    <Stack spacing={0.5}>
                                      {category.children.map((sub) => (
                                        <ButtonBase
                                          key={sub.id}
                                          component="a"
                                          href={`/gallery?category=${sub.slug}`}
                                          role="menuitem"
                                          onClick={(e) => { e.preventDefault(); handleCategoryClick(sub.slug); }}
                                          sx={{
                                            justifyContent: 'flex-start',
                                            width: '100%',
                                            minHeight: 36,
                                            fontSize: '0.85rem',
                                            color: '#EAEAEA',
                                            transition: 'all 0.3s',
                                            '&:hover': { color: 'primary.main' },
                                          }}
                                        >
                                          {sub.name}
                                        </ButtonBase>
                                      ))}
                                    </Stack>
                                  )}
                                </Box>
                              ))}
                            </Stack>
                          </Stack>
                        </Paper>
                      </Fade>
                    </Box>
                  )}
                </Box>
              );
            })}
          </Stack>
        </Box>
      </Box>

      <Drawer
        anchor="right"
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        PaperProps={{
          sx: {
            width: { xs: 'min(86vw, 360px)', sm: 320 },
            maxWidth: '100%',
            bgcolor: '#101010',
            backgroundImage: 'none',
            color: '#EAEAEA',
            pt: 'env(safe-area-inset-top)',
            pb: 'env(safe-area-inset-bottom)',
          },
        }}
      >
        <Box sx={{ p: { xs: 2, sm: 3 }, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Typography variant="h6" sx={{ color: 'primary.main', fontWeight: 700, letterSpacing: '0.1em' }}>
            {brandName}
          </Typography>
          <IconButton aria-label="关闭菜单" onClick={() => setMobileOpen(false)} sx={{ color: 'inherit', width: 44, height: 44 }}>
            <Close />
          </IconButton>
        </Box>

        <Divider sx={{ borderColor: 'rgba(255,255,255,0.08)' }} />

        <Stack sx={{ p: { xs: 1, sm: 2 } }}>
          {navItems.map((item) => (
            <Box key={item.label}>
              <ButtonBase
                component="button"
                type="button"
                aria-expanded={item.hasSubmenu ? mobileExpandMenu === item.label : undefined}
                aria-controls={item.hasSubmenu ? `${item.id}-mobile-submenu` : undefined}
                onClick={() => {
                  if (item.hasSubmenu) {
                    setMobileExpandMenu(mobileExpandMenu === item.label ? null : item.label);
                  } else {
                    handleMobileNavClick(item.id);
                  }
                }}
                sx={{
                  display: 'flex',
                  width: '100%',
                  minHeight: 48,
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  py: 1.5,
                  px: 2,
                  borderRadius: 1,
                  textAlign: 'left',
                  '&:hover': { bgcolor: 'rgba(255,255,255,0.05)' },
                }}
              >
                <Typography sx={{ fontSize: '1rem', fontWeight: 400, letterSpacing: '0.04em', textTransform: 'none' }}>
                  {item.label}
                </Typography>
                {item.hasSubmenu && (
                  mobileExpandMenu === item.label ? <ExpandLess /> : <ExpandMore />
                )}
              </ButtonBase>

              {item.hasSubmenu && (
                <Collapse id={`${item.id}-mobile-submenu`} in={mobileExpandMenu === item.label}>
                  <Stack sx={{ pl: 2, pr: 1, pb: 1 }}>
                    <ButtonBase
                      component="button"
                      type="button"
                      onClick={handleAllWorksClick}
                      sx={{
                        justifyContent: 'flex-start',
                        width: '100%',
                        minHeight: 44,
                        fontSize: '0.875rem',
                        color: 'primary.main',
                        fontWeight: 600,
                        px: 1.5,
                        cursor: 'pointer',
                        '&:hover': { bgcolor: 'rgba(255,255,255,0.04)' },
                      }}
                    >
                      全部作品
                    </ButtonBase>
                    {categories.map((category) => (
                      <Box key={category.id}>
                        <ButtonBase
                          component="button"
                          type="button"
                          onClick={() => handleCategoryClick(category.slug)}
                          sx={{
                            justifyContent: 'flex-start',
                            width: '100%',
                            minHeight: 44,
                            px: 1.5,
                            fontSize: '0.875rem',
                            color: 'primary.main',
                            fontWeight: 600,
                            textTransform: 'uppercase',
                            '&:hover': { bgcolor: 'rgba(255,255,255,0.04)' },
                          }}
                        >
                          {category.name}
                        </ButtonBase>
                        {category.children && category.children.length > 0 && (
                          <Stack sx={{ pl: 1, width: '100%' }}>
                            {category.children.map((sub) => (
                              <ButtonBase
                                component="button"
                                type="button"
                                key={sub.id}
                                onClick={() => handleCategoryClick(sub.slug)}
                                sx={{
                                  justifyContent: 'flex-start',
                                  width: '100%',
                                  minHeight: 44,
                                  px: 1.5,
                                  fontSize: '0.875rem',
                                  color: '#B8B8B8',
                                  '&:hover': { color: 'primary.main' },
                                }}
                              >
                                {sub.name}
                              </ButtonBase>
                            ))}
                          </Stack>
                        )}
                      </Box>
                    ))}
                  </Stack>
                </Collapse>
              )}
            </Box>
          ))}
        </Stack>
      </Drawer>
    </>
  );
};

export default Navbar;
