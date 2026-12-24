"use client";
import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { MobileAppBar } from './mobile-app-bar';
import './visual-homolog.css';

const HOMOLOG_KEY = 'tr:visual-homolog';

export function VisualHomologShell() {
  const pathname = usePathname() || '/';
  const router = useRouter();
  const [active, setActive] = useState(false);

  useEffect(() => {
    if (pathname === '/previa') {
      try {
        sessionStorage.setItem(HOMOLOG_KEY, '1');
      } catch {}
      setActive(true);
      return;
    }
    try {
      setActive(sessionStorage.getItem(HOMOLOG_KEY) === '1');
    } catch {
      setActive(false);
    }
  }, [pathname]);

  useEffect(() => {
    if (active) {
      document.documentElement.dataset.visualHomolog = '1';
    } else {
      delete document.documentElement.dataset.visualHomolog;
    }
    return () => {
      delete document.documentElement.dataset.visualHomolog;
    };
  }, [active]);

  if (!active || pathname === '/admin') return null;

  const exit = () => {
    try {
      sessionStorage.removeItem(HOMOLOG_KEY);
    } catch {}
    setActive(false);
    if (pathname === '/previa') router.push('/');
  };

  return (
    <>
      <div className="shell homolog-bar" role="region" aria-label="Modo de homologação visual">
        <div className="homolog-bar-copy">
          <strong>Homologação visual</strong>
          <span>Novo visual ativo só nesta sessão. O site público segue intacto.</span>
        </div>
        <div className="homolog-bar-actions">
          <button type="button" className="homolog-exit" onClick={exit}>
            Sair da homologação
          </button>
        </div>
      </div>
      <MobileAppBar active={active} path={pathname} />
    </>
  );
}
