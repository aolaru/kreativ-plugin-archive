'use client';
import { useEffect, useRef, useState } from 'react';

export function RecordSections({ hasAudio }: { hasAudio: boolean }) {
  const [active, setActive] = useState('overview');
  const nav = useRef<HTMLElement>(null);
  const sections = [
    { id: 'overview', label: 'Overview' },
    { id: 'versions', label: 'Versions' },
    { id: 'specifications', label: 'Specifications' },
    ...(hasAudio ? [{ id: 'audio', label: 'Audio' }] : []),
    { id: 'sources', label: 'Sources' },
  ];
  useEffect(() => {
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const headerHeight =
          parseFloat(
            getComputedStyle(document.documentElement).getPropertyValue(
              '--site-header-height',
            ),
          ) || 72;
        const threshold = headerHeight + (nav.current?.offsetHeight ?? 55) + 28;
        let current = 'overview';
        for (const section of sections) {
          if (
            (document.getElementById(section.id)?.getBoundingClientRect().top ??
              Infinity) <= threshold
          )
            current = section.id;
        }
        setActive(current);
      });
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [hasAudio]);
  return (
    <nav className="record-tabs" aria-label="Entry sections" ref={nav}>
      {sections.map((section) => (
        <a
          key={section.id}
          href={`#${section.id}`}
          aria-current={active === section.id ? 'location' : undefined}
          onClick={() => setActive(section.id)}
        >
          {section.label}
        </a>
      ))}
    </nav>
  );
}
