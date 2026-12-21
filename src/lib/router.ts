import { useEffect, useState, useCallback } from 'react';

export function usePathname() {
  const [location, setLocation] = useState<{ pathname: string; search: string }>(() =>
    typeof window !== 'undefined'
      ? { pathname: window.location.pathname || '/', search: window.location.search || '' }
      : { pathname: '/', search: '' },
  );

  useEffect(() => {
    const handlePop = () =>
      setLocation({ pathname: window.location.pathname || '/', search: window.location.search || '' });
    window.addEventListener('popstate', handlePop);
    return () => window.removeEventListener('popstate', handlePop);
  }, []);

  const navigate = useCallback((to: string) => {
    if (typeof window === 'undefined') return;
    const parsed = new URL(to, window.location.origin);
    const nextPathname = parsed.pathname || '/';
    const nextSearch = parsed.search || '';
    const fullTarget = `${nextPathname}${nextSearch}${parsed.hash || ''}`;

    if (window.location.pathname === nextPathname && window.location.search === nextSearch) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    window.history.pushState({}, '', fullTarget);
    setLocation({ pathname: nextPathname, search: nextSearch });
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  return { pathname: location.pathname, search: location.search, navigate };
}
