export function languageFromPathname(pathname) {
  const raw = pathname == null
    ? (typeof window === 'undefined' ? '/' : (window.location.pathname || '/'))
    : pathname;
  const path = (raw || '/').replace(/\/+$/, '') || '/';
  return path === '/en' || path.startsWith('/en/') ? 'en' : 'pt';
}
