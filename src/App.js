import React, { lazy, Suspense, useEffect, useLayoutEffect, useRef } from 'react';
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
  useNavigate,
  useLocation,
  useNavigationType,
} from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import { useTranslation } from 'react-i18next';
import { languageFromPathname } from './i18n/language';
import pagesConfig from './seo/pages.json';
import './App.css';
import TopBar from './components/TopBar';
import NavigationBar from './components/NavigationBar';
import Footer from './components/Footer';
import CookieConsent from './components/CookieConsent';
import BackToTop from './components/BackToTop';
import { ToastProvider } from './components/Toast';
import GoogleAnalytics from './components/GoogleAnalytics';
import SEO from './components/SEO';
import ErrorBoundary from './components/ErrorBoundary';
import Home from './pages/Home';
const History = lazy(() => import('./pages/History'));
const ValueProposal = lazy(() => import('./pages/ValueProposal'));
const MissionValues = lazy(() => import('./pages/MissionValues'));
const HomeCare = lazy(() => import('./pages/HomeCare'));
const PousadasForm = lazy(() => import('./pages/PousadasForm'));
const NursingRehabilitation = lazy(() => import('./pages/NursingRehabilitation'));
const MedicalAssistance = lazy(() => import('./pages/MedicalAssistance'));
const CaregiverSupport = lazy(() => import('./pages/CaregiverSupport'));
const PostpartumSupport = lazy(() => import('./pages/PostpartumSupport'));
const Contacts = lazy(() => import('./pages/Contacts'));
const Privacy = lazy(() => import('./pages/Privacy'));
const Terms = lazy(() => import('./pages/Terms'));
const Testimonials = lazy(() => import('./pages/Testimonials'));
const KindnessCare = lazy(() => import('./pages/KindnessCare'));
const KindnessLongevity = lazy(() => import('./pages/KindnessLongevity'));
const KindnessAcademy = lazy(() => import('./pages/KindnessAcademy'));
const KindnessExperiences = lazy(() => import('./pages/KindnessExperiences'));
const KindnessCommunity = lazy(() => import('./pages/KindnessCommunity'));
const NotFound = lazy(() => import('./pages/NotFound'));

const COMPONENTS = {
  Home,
  History,
  ValueProposal,
  MissionValues,
  HomeCare,
  PousadasForm,
  NursingRehabilitation,
  MedicalAssistance,
  CaregiverSupport,
  PostpartumSupport,
  Contacts,
  Privacy,
  Terms,
  Testimonials,
  KindnessCare,
  KindnessLongevity,
  KindnessAcademy,
  KindnessExperiences,
  KindnessCommunity,
  NotFound,
};

const configuredPages = Array.isArray(pagesConfig.pages) ? pagesConfig.pages : [];
const configuredRedirects = Array.isArray(pagesConfig.redirects) ? pagesConfig.redirects : [];

const pageRoutes = configuredPages.flatMap((page) => {
  const Component = COMPONENTS[page.component];
  if (!Component) return [];
  return [page.pt, page.en]
    .filter((path) => typeof path === 'string' && path.length > 0)
    .map((path) => <Route key={path} path={path} element={<Component />} />);
});

const redirectRoutes = configuredRedirects.map(({ from, to }) => (
  <Route key={from} path={from} element={<Navigate to={to} replace />} />
));

function LanguageFromPath() {
  const { i18n } = useTranslation();
  const { pathname } = useLocation();
  const navigationType = useNavigationType();
  const previousPathRef = useRef(pathname);

  useLayoutEffect(() => {
    const lang = languageFromPathname(pathname);
    if (!i18n.language?.startsWith(lang)) {
      i18n.changeLanguage(lang);
    }

    // O foco é uma resposta a navegações client-side (PUSH/REPLACE): não
    // roubar o foco na montagem inicial, que chega como POP. A comparação
    // do pathname protege também contra o re-run do StrictMode.
    if (navigationType !== 'POP' && previousPathRef.current !== pathname) {
      previousPathRef.current = pathname;
      const main = document.getElementById('conteudo');
      if (main) {
        main.tabIndex = -1;
        main.focus({ preventScroll: true });
      }
    }
  }, [pathname, i18n, navigationType]);

  return null;
}

function Loading() {
  const { t } = useTranslation();
  return (
    <div className="app-loading" role="status">
      {t('loading')}
    </div>
  );
}

function SkipLink() {
  const { t } = useTranslation();
  return <a className="skip-link" href="#conteudo">{t('nav.skip')}</a>;
}

function isSafeInternalPath(value) {
  if (typeof value !== 'string' || value.length < 1 || value.length > 512) return false;
  if (!value.startsWith('/') || value.startsWith('//') || value.includes('\\') || value.includes('://')) return false;
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 32 || code === 127) return false;
  }
  return true;
}

const RELOAD_COOLDOWN_MS = 30_000;
const RELOAD_TIMESTAMP_KEY = 'kc-chunk-reloaded-at';

function SpaRecovery() {
  const navigate = useNavigate();

  useEffect(() => {
    const recoverChunk = (event) => {
      const message = String(event?.reason?.message || event?.message || '');
      if (!/ChunkLoadError|Loading chunk \d+ failed|dynamically imported module/i.test(message)) return;
      const here = `${window.location.pathname}${window.location.search}${window.location.hash}`;
      if (!isSafeInternalPath(here)) return;
      try {
        const lastReload = Number(sessionStorage.getItem(RELOAD_TIMESTAMP_KEY) || 0);
        // Uma janela temporal evita recarregar em loop quando o chunk continua
        // indisponível; o ErrorBoundary oferece "Tentar novamente" ao utilizador.
        if (Number.isFinite(lastReload) && Date.now() - lastReload < RELOAD_COOLDOWN_MS) return;
        sessionStorage.removeItem('kc-chunk-reloaded');
        sessionStorage.setItem(RELOAD_TIMESTAMP_KEY, String(Date.now()));
        if (here !== '/') sessionStorage.setItem('kc-spa-path', here);
      } catch (e) {
        return;
      }
      window.location.reload();
    };

    window.addEventListener('unhandledrejection', recoverChunk);
    window.addEventListener('error', recoverChunk);

    let stored = '';
    try {
      stored = sessionStorage.getItem('kc-spa-path') || '';
      if (stored) sessionStorage.removeItem('kc-spa-path');
    } catch (e) {
      stored = '';
    }
    if (isSafeInternalPath(stored) && stored !== '/') {
      navigate(stored, { replace: true });
    }

    return () => {
      window.removeEventListener('unhandledrejection', recoverChunk);
      window.removeEventListener('error', recoverChunk);
    };
  }, [navigate]);

  return null;
}

function TrailingSlash() {
  const { pathname, search, hash } = useLocation();
  if (pathname.length > 1 && pathname.endsWith('/')) {
    return <Navigate to={`${pathname.replace(/\/+$/, '')}${search}${hash}`} replace />;
  }
  return null;
}

function App() {
  return (
    <HelmetProvider>
      <Router>
        <ToastProvider>
          <div className="App">
            <GoogleAnalytics />
            <SEO />
            <SpaRecovery />
            <TrailingSlash />
            <LanguageFromPath />
            <SkipLink />
            <TopBar />
            <NavigationBar />
            <main id="conteudo" className="main-content">
              <Suspense fallback={<Loading />}>
                <ErrorBoundary>
                  <Routes>
                    {pageRoutes}
                    {redirectRoutes}
                    <Route path="*" element={<NotFound />} />
                  </Routes>
                </ErrorBoundary>
              </Suspense>
            </main>
            <CookieConsent />
            <BackToTop />
            <Footer />
          </div>
        </ToastProvider>
      </Router>
    </HelmetProvider>
  );
}

export default App;
