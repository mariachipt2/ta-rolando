"use client";
import Link from 'next/link';
import { Compass, CalendarRange, Umbrella, Bookmark, MapPin } from 'lucide-react';
import { LazyMotion, domAnimation, m, useReducedMotion } from 'motion/react';

const items = [
  { key: 'home', href: '/', match: (p: string) => p === '/' || p === '/previa', label: 'Explorar', icon: Compass },
  { key: 'map', href: '/mapa', match: (p: string) => p === '/mapa', label: 'Mapa', icon: MapPin },
  { key: 'weekend', href: '/fim-de-semana', match: (p: string) => p === '/fim-de-semana', label: 'Fds', icon: CalendarRange },
  { key: 'covered', href: '/cobertos', match: (p: string) => p === '/cobertos', label: 'Cobertos', icon: Umbrella },
  { key: 'agenda', href: '/agenda', match: (p: string) => p === '/agenda', label: 'Agenda', icon: Bookmark },
] as const;

export function MobileAppBar({
  active,
  path,
}: {
  active: boolean;
  path: string;
}) {
  const reduceMotion = useReducedMotion();
  if (!active || path === '/admin') return null;

  return (
    <LazyMotion features={domAnimation} strict>
      <nav className="mobile-app-bar" aria-label="Navegação rápida">
        {items.map((item) => {
          const isActive = item.match(path);
          const Icon = item.icon;
          return (
            <Link
              key={item.key}
              href={item.href}
              className={isActive ? 'is-active' : undefined}
              aria-current={isActive ? 'page' : undefined}
            >
              {isActive && (
                <m.span
                  layoutId="mobile-app-bar-pill"
                  className="mobile-app-bar-pill"
                  transition={
                    reduceMotion
                      ? { duration: 0 }
                      : { type: 'spring', stiffness: 420, damping: 32 }
                  }
                />
              )}
              <Icon size={19} aria-hidden="true" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </LazyMotion>
  );
}
