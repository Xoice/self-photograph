import { useEffect, Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route, useLocation, useNavigate, Link, Navigate } from 'react-router-dom';
import { ThemeProvider, CssBaseline, Box, Typography, CircularProgress } from '@mui/material';
import { HelmetProvider } from 'react-helmet-async';
import Lenis from 'lenis';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import xoiceTheme from './theme';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import ScrollToTop from './components/ScrollToTop';
import ModalScrollLockBridge from './components/ModalScrollLockBridge';
import { setLenisInstance } from './utils/lenis';
import CustomCursor from './components/ui/CustomCursor';
import Navbar from './components/layout/Navbar';
import PageTransition from './components/ui/PageTransition';
import HeroSection from './pages/Home/sections/HeroSection';
import BioSection from './pages/Home/sections/BioSection';
import GallerySection from './pages/Home/sections/GallerySection';
import VideoSection from './pages/Home/sections/VideoSection';
import PhotographyStudy from './pages/Home/sections/PhotographyStudy';
import ContactSection from './pages/Home/sections/ContactSection';
import { useSiteConfig } from './hooks/useSiteConfig';
import { AuthProvider } from './contexts/AuthContext';
import { UnsavedChangesProvider } from './contexts/UnsavedChangesContext';
import { handleNavigation } from './utils/navigation';
import { usePrefersReducedMotion } from './utils/motion';
import { safeExternalUrl } from './utils/safeExternalUrl';

const GalleryListPage = lazy(() => import('./pages/Gallery/GalleryListPage'));
const WorkDetailPage = lazy(() => import('./pages/Gallery/WorkDetailPage'));
const WorkshopDetailPage = lazy(() => import('./pages/Workshops/WorkshopDetailPage'));
const WorkshopListPage = lazy(() => import('./pages/Workshops/WorkshopListPage'));
const LoginPage = lazy(() => import('./pages/Admin/LoginPage'));
const AdminLayout = lazy(() => import('./pages/Admin/AdminLayout'));
const DashboardPage = lazy(() => import('./pages/Admin/DashboardPage'));
const WorksManager = lazy(() => import('./pages/Admin/WorksManager'));
const VideosManager = lazy(() => import('./pages/Admin/VideosManager'));
const WorkshopsManager = lazy(() => import('./pages/Admin/WorkshopsManager'));
const WorkshopEditorPage = lazy(() => import('./pages/Admin/WorkshopEditorPage'));
const CategoriesPage = lazy(() => import('./pages/Admin/CategoriesPage'));
const LeadsPage = lazy(() => import('./pages/Admin/LeadsPage'));
const SiteConfigPage = lazy(() => import('./pages/Admin/SiteConfigPage'));
const MediaPage = lazy(() => import('./pages/Admin/MediaPage'));
const AccountPage = lazy(() => import('./pages/Admin/AccountPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));

function PageLoader() {
  return (
    <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh', bgcolor: '#050505' }}>
      <Box sx={{ textAlign: 'center' }}>
        <CircularProgress sx={{ color: 'primary.main', mb: 2 }} />
        <Box sx={{ color: '#999', fontSize: '0.85rem' }}>加载中...</Box>
      </Box>
    </Box>
  );
}

function Footer() {
  const { data: config } = useSiteConfig();
  const year = new Date().getFullYear();
  // 渲染兜底：非 http/https 协议（如被注入的 javascript:）一律不输出链接
  const bilibili = safeExternalUrl(config?.socialLinks?.bilibili);
  const location = useLocation();
  const navigate = useNavigate();
  if (location.pathname.startsWith('/admin')) return null;

  const brandLabel = `${config?.brandName || 'XOICE'} Photography`;
  const linkSx = {
    color: '#B0B0B0',
    fontSize: '0.85rem',
    lineHeight: 1.4,
    textDecoration: 'none',
    transition: 'color 0.2s ease',
    display: 'inline-flex',
    alignItems: 'center',
    minHeight: 40,
    py: 0.75,
    px: 0.5,
    '&:hover': { color: 'primary.main' },
  };

  return (
    <Box
      component="footer"
      data-testid="site-footer"
      sx={{
        bgcolor: 'background.default',
        borderTop: '1px solid rgba(255,255,255,0.08)',
        px: { xs: 2.5, md: 5 },
        pt: { xs: 4, md: 5 },
        pb: 'calc(24px + env(safe-area-inset-bottom, 0px))',
      }}
    >
      <Box
        sx={{
          display: 'flex',
          flexDirection: { xs: 'column', md: 'row' },
          justifyContent: 'space-between',
          alignItems: { xs: 'flex-start', md: 'center' },
          gap: { xs: 2.5, md: 3 },
        }}
      >
        <Typography sx={{ fontSize: '0.95rem', fontWeight: 600, letterSpacing: '0.04em', color: '#EAEAEA', lineHeight: 1.4 }}>
          {brandLabel}
        </Typography>

        <Box
          data-testid="footer-links"
          sx={{ display: 'flex', flexWrap: 'wrap', columnGap: { xs: 1.5, md: 3.5 }, rowGap: 0.5, mx: -0.5 }}
        >
          {[
            { label: '首页', to: '/', hash: '#hero' },
            { label: '画廊', to: '/gallery' },
            { label: '影视', to: '/', hash: '#video' },
            { label: '研学', to: '/', hash: '#photographystudy' },
            { label: '联系', to: '/', hash: '#connect' },
          ].map((item) => (
            <Typography
              key={item.label}
              component={Link}
              to={item.to}
              onClick={item.hash ? (event) => {
                event.preventDefault();
                handleNavigation(item.hash!.slice(1), navigate, location);
              } : undefined}
              sx={linkSx}
            >
              {item.label}
            </Typography>
          ))}
          {bilibili && (
            <Typography
              component="a"
              href={bilibili}
              target="_blank"
              rel="noopener noreferrer"
              sx={linkSx}
            >
              B 站空间
            </Typography>
          )}
        </Box>
      </Box>

      <Box
        sx={{
          borderTop: '1px solid rgba(255,255,255,0.06)',
          pt: 2.5,
          mt: { xs: 3, md: 3.5 },
          display: 'flex',
          flexDirection: { xs: 'column', md: 'row' },
          justifyContent: 'space-between',
          alignItems: { xs: 'flex-start', md: 'center' },
          gap: 1,
        }}
      >
        <Typography variant="caption" sx={{ fontSize: '0.75rem', color: '#8C8C8C', lineHeight: 1.5 }}>
          &copy; {year} {config?.brandName || 'XOICE'}. All rights reserved.
        </Typography>
        <Typography variant="caption" sx={{ fontSize: '0.75rem', color: '#8C8C8C', lineHeight: 1.5 }}>
          {config?.footerText || '记录县城与星空之间'}
        </Typography>
      </Box>
    </Box>
  );
}

const GOOGLE_FONTS_HREF = 'https://fonts.googleapis.com/css2?family=Noto+Sans+SC:wght@300;400;500;600;700&family=Space+Grotesk:wght@300;400;500;600;700&display=swap';

function App() {
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    if (document.querySelector(`link[rel="stylesheet"][href="${GOOGLE_FONTS_HREF}"]`)) return undefined;
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = GOOGLE_FONTS_HREF;
    document.head.appendChild(link);
    return undefined;
  }, []);

  useEffect(() => {
    if (reducedMotion) {
      setLenisInstance(null);
      return undefined;
    }

    const lenis = new Lenis({
      duration: 0.9,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      prevent: (node) => Boolean(
        node.closest?.('[data-lenis-prevent], .MuiDialog-paper, .MuiDrawer-paper, .MuiModal-root'),
      ),
    });

    setLenisInstance(lenis);

    lenis.on('scroll', ScrollTrigger.update);

    let rafId: number;
    function raf(time: number) {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    }
    rafId = requestAnimationFrame(raf);

    return () => {
      cancelAnimationFrame(rafId);
      lenis.destroy();
      setLenisInstance(null);
    };
  }, [reducedMotion]);

  return (
    <ThemeProvider theme={xoiceTheme}>
      <CssBaseline />
      <HelmetProvider>
      <AuthProvider>
      <UnsavedChangesProvider>
        <Router>
          <ScrollToTop />
          <ModalScrollLockBridge />
          <CustomCursor />
          <Box
            component="a"
            href="#main-content"
            onClick={(event) => {
              event.preventDefault();
              const target = document.getElementById('main-content') || document.querySelector('main') || document.querySelector('[data-page-transition] > *:first-child');
              if (!target) return;
              if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
              target.focus({ preventScroll: true });
              target.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
            }}
            sx={{
              position: 'fixed',
              top: -80,
              left: 16,
              zIndex: 2000,
              bgcolor: 'primary.main',
              color: '#050505',
              fontWeight: 600,
              fontSize: '0.9rem',
              px: 2.5,
              py: 1.25,
              borderRadius: 1,
              textDecoration: 'none',
              transition: 'top 0.2s ease',
              '&:focus': {
                top: 12,
                outline: '2px solid #EAEAEA',
                outlineOffset: '2px',
              },
            }}
          >
            跳转到主要内容
          </Box>

          <Navbar />

          <ErrorBoundary>
          <PageTransition>
          <Routes>
          <Route path="/" element={
            <main id="main-content" tabIndex={-1}>
              <HeroSection />
              <BioSection />
              <GallerySection />
              <VideoSection />
              <PhotographyStudy />
              <ContactSection />
            </main>
          } />
          <Route path="/gallery" element={<Suspense fallback={<PageLoader />}><GalleryListPage /></Suspense>} />
          <Route path="/gallery/:slug" element={<Suspense fallback={<PageLoader />}><WorkDetailPage /></Suspense>} />
          <Route path="/workshops" element={<Suspense fallback={<PageLoader />}><WorkshopListPage /></Suspense>} />
          <Route path="/workshops/:slug" element={<Suspense fallback={<PageLoader />}><WorkshopDetailPage /></Suspense>} />
          {/* 旧兼容入口：原 kenya-expedition slug 不存在，重定向到真实 seed 研学 slug */}
          <Route path="/photographystudy/kenya-expedition" element={<Navigate to="/workshops/kenya-wildlife-expedition" replace />} />
          <Route path="/admin/login" element={<Suspense fallback={<PageLoader />}><LoginPage /></Suspense>} />
          <Route path="/admin" element={<Suspense fallback={<PageLoader />}><AdminLayout /></Suspense>}>
            <Route index element={<Suspense fallback={<PageLoader />}><DashboardPage /></Suspense>} />
            <Route path="works" element={<Suspense fallback={<PageLoader />}><WorksManager /></Suspense>} />
            <Route path="videos" element={<Suspense fallback={<PageLoader />}><VideosManager /></Suspense>} />
            <Route path="workshops" element={<Suspense fallback={<PageLoader />}><WorkshopsManager /></Suspense>} />
            <Route path="workshops/new" element={<Suspense fallback={<PageLoader />}><WorkshopEditorPage /></Suspense>} />
            <Route path="workshops/edit/:id" element={<Suspense fallback={<PageLoader />}><WorkshopEditorPage /></Suspense>} />
            <Route path="categories" element={<Suspense fallback={<PageLoader />}><CategoriesPage /></Suspense>} />
            <Route path="leads" element={<Suspense fallback={<PageLoader />}><LeadsPage /></Suspense>} />
            <Route path="site-config" element={<Suspense fallback={<PageLoader />}><SiteConfigPage /></Suspense>} />
            <Route path="media" element={<Suspense fallback={<PageLoader />}><MediaPage /></Suspense>} />
            <Route path="account" element={<Suspense fallback={<PageLoader />}><AccountPage /></Suspense>} />
          </Route>
          <Route path="*" element={<Suspense fallback={<PageLoader />}><NotFoundPage /></Suspense>} />
          </Routes>
          </PageTransition>
          </ErrorBoundary>

          <Footer />
        </Router>
      </UnsavedChangesProvider>
      </AuthProvider>
      </HelmetProvider>
    </ThemeProvider>
  );
}

export default App;
