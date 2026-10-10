'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Menu, Search, X } from 'lucide-react';

export function PublicShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const header = useRef<HTMLElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    setOpen(false);
  }, [path]);
  useEffect(() => {
    if (!header.current) return;
    const observer = new ResizeObserver(() =>
      document.documentElement.style.setProperty(
        '--site-header-height',
        `${header.current?.offsetHeight ?? 72}px`,
      ),
    );
    observer.observe(header.current);
    return () => observer.disconnect();
  }, [path]);
  useEffect(() => {
    if (path.startsWith('/admin')) return;
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && open) {
        setOpen(false);
        menuButton.current?.focus();
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        const search =
          document.getElementById('archive-search') ??
          document.getElementById('catalog-search');
        if (search) search.focus();
        else window.location.assign('/browse');
      }
    };
    document.addEventListener('keydown', escape);
    return () => document.removeEventListener('keydown', escape);
  }, [open, path]);
  if (path.startsWith('/admin')) return children;
  const links = [
    ['Browse', '/browse'],
    ['Developers', '/developers'],
    ['Discontinued', '/status/discontinued'],
    ['About', '/#about'],
  ];
  return (
    <div className="public-shell">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <header className="shared-header" ref={header}>
        <a className="wordmark" href="/" aria-label="audioplugin.io home">
          <span className="mark">A</span>
          <span>audioplugin.io</span>
          <small>archive</small>
        </a>
        <nav className="desktop-navigation" aria-label="Primary navigation">
          {links.map(([label, href]) => (
            <a
              key={href}
              href={href}
              aria-current={path === href ? 'page' : undefined}
            >
              {label}
            </a>
          ))}
        </nav>
        <div className="shared-header-actions">
          <a
            className="global-search"
            href="/browse"
            aria-label="Search the archive"
          >
            <Search size={18} />
            <span>Search</span>
          </a>
          <a className="primary-contribute" href="/submit">
            Submit a plugin
          </a>
          <a className="editor-access" href="/admin">
            Editor access
          </a>
          <button
            ref={menuButton}
            type="button"
            className="shared-menu-button"
            aria-label={open ? 'Close navigation' : 'Open navigation'}
            aria-expanded={open}
            aria-controls="mobile-navigation"
            onClick={() => setOpen(!open)}
          >
            {open ? <X /> : <Menu />}
          </button>
        </div>
        {open && (
          <nav
            id="mobile-navigation"
            className="shared-mobile-navigation"
            aria-label="Mobile navigation"
            onClick={() => setOpen(false)}
          >
            {[
              ...links,
              ['Search', '/browse'],
              ['Submit a plugin', '/submit'],
              ['Editor access', '/admin'],
            ].map(([label, href]) => (
              <a
                key={label}
                href={href}
                aria-current={path === href ? 'page' : undefined}
              >
                {label}
              </a>
            ))}
          </nav>
        )}
      </header>
      <div id="main-content" tabIndex={-1}>
        {children}
      </div>
    </div>
  );
}
