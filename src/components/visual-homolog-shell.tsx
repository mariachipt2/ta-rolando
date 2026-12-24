"use client";
import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { MobileAppBar } from './mobile-app-bar';
import './visual-homolog.css';

export function VisualHomologShell() {
  const pathname = usePathname() || '/';
  const isPublic = pathname !== '/admin';

  useEffect(() => {
    if (isPublic) {
      document.documentElement.dataset.visualHomolog = '1';
    } else {
      delete document.documentElement.dataset.visualHomolog;
    }
    return () => {
      delete document.documentElement.dataset.visualHomolog;
    };
  }, [isPublic]);

  if (!isPublic) return null;

  return <MobileAppBar active path={pathname} />;
}
