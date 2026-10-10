'use client';
import { useEffect, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { ContributorForm } from './contributor-form';

export function CorrectionForm({
  productId,
  developerId,
  name,
}: {
  productId?: string;
  developerId?: string;
  name: string;
}) {
  const [expanded, setExpanded] = useState(false);
  useEffect(() => {
    const hash = () => {
      if (window.location.hash === '#suggest') setExpanded(true);
    };
    const link = (event: MouseEvent) => {
      const anchor = (event.target as Element)?.closest('a');
      if (
        anchor &&
        new URL(anchor.href).pathname === window.location.pathname &&
        new URL(anchor.href).hash === '#suggest'
      )
        setExpanded(true);
    };
    hash();
    window.addEventListener('hashchange', hash);
    document.addEventListener('click', link);
    return () => {
      window.removeEventListener('hashchange', hash);
      document.removeEventListener('click', link);
    };
  }, []);
  return (
    <section id="suggest" className="correction-section">
      <p className="eyebrow">Keep the record accurate</p>
      <details
        open={expanded}
        onToggle={(event) => setExpanded(event.currentTarget.open)}
      >
        <summary>
          <h2>Suggest an edit to {name}</h2>
          <ChevronDown size={22} />
        </summary>
        <p>
          Send an incorrect date, missing screenshot, or useful reference for
          editorial review. The public record changes only after an editor
          checks the evidence.
        </p>
        <ContributorForm
          kind="correction"
          productId={productId}
          developerId={developerId}
        />
      </details>
    </section>
  );
}
