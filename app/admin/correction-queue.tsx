'use client';

import { useEffect, useState } from 'react';

type Correction = {
  id: string;
  contact_email: string;
  proposed_change: string;
  explanation: string | null;
  source_url: string;
  status: string;
  review_note: string | null;
  products: {
    id: string;
    name: string;
    slug: string;
    developers: { slug: string };
  } | null;
  developers: { id: string; name: string; slug: string } | null;
};

export function CorrectionQueue({ token }: { token: string }) {
  const [items, setItems] = useState<Correction[]>([]);
  const [view, setView] = useState('pending');
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    setItems([]);
    fetch(`/api/admin/corrections?view=${view}`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal,
    })
      .then(async (response) => {
        const result = (await response.json()) as {
          error?: string;
          corrections: Correction[];
        };
        if (!response.ok) throw new Error(result.error);
        return result;
      })
      .then((result) => setItems(result.corrections))
      .catch((error) => {
        if (!controller.signal.aborted)
          setError(error.message ?? 'Unable to load corrections.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [token, view, attempt]);
  async function review(id: string, decision: string) {
    setBusy(id);
    setError('');
    setNotice('');
    try {
      const response = await fetch('/api/admin/corrections', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ id, decision, reviewNote: notes[id] }),
      });
      const result = (await response.json()) as {
        error?: string;
        message: string;
      };
      if (!response.ok) throw new Error(result.error);
      setItems((current) => current.filter((item) => item.id !== id));
      setNotice(result.message);
    } catch (error) {
      setError(
        error instanceof Error ? error.message : 'Unable to save this review.',
      );
    } finally {
      setBusy(null);
    }
  }
  return (
    <section className="submission-queue">
      <p className="eyebrow">Sourced corrections</p>
      <h2>Archive edit suggestions</h2>
      <p>
        Check the source, save verified changes in the editor, then mark the
        suggestion resolved. Resolving a suggestion does not automatically
        rewrite an archive record.
      </p>
      <div className="queue-tabs">
        <button
          onClick={() => setView('pending')}
          aria-pressed={view === 'pending'}
        >
          Awaiting review
        </button>
        <button
          onClick={() => setView('reviewed')}
          aria-pressed={view === 'reviewed'}
        >
          Reviewed corrections
        </button>
      </div>
      {notice && (
        <p className="queue-notice" role="status">
          {notice}
        </p>
      )}
      {error && (
        <p className="queue-error" role="alert">
          {error}{' '}
          <button onClick={() => setAttempt((value) => value + 1)}>
            Retry loading
          </button>
        </p>
      )}
      {loading ? (
        <p role="status">Loading corrections…</p>
      ) : (
        items.map((item) => (
          <article key={item.id}>
            <h3>{item.products?.name ?? item.developers?.name}</h3>
            <p>{item.proposed_change}</p>
            {item.explanation && <p>{item.explanation}</p>}
            <div className="queue-links">
              <a href={item.source_url} target="_blank" rel="noreferrer">
                Supporting source ↗
              </a>
              <a href={`mailto:${item.contact_email}`}>Contact contributor</a>
              {item.products ? (
                <>
                  <a
                    href={`/plugin/${item.products.developers.slug}/${item.products.slug}`}
                  >
                    View record ↗
                  </a>
                  <a
                    href={`/admin/edit?product=${item.products.id}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open editor ↗
                  </a>
                </>
              ) : (
                <a href={`/developer/${item.developers?.slug}`}>
                  View developer ↗
                </a>
              )}
            </div>
            {view === 'pending' ? (
              <>
                <label className="queue-note">
                  Editorial outcome *
                  <textarea
                    rows={3}
                    maxLength={2000}
                    value={notes[item.id] ?? ''}
                    onChange={(event) =>
                      setNotes({ ...notes, [item.id]: event.target.value })
                    }
                    placeholder="Explain the changes saved, or why this suggestion was declined."
                  />
                </label>
                <div className="queue-actions">
                  <button
                    disabled={
                      busy !== null || (notes[item.id]?.trim().length ?? 0) < 3
                    }
                    onClick={() => review(item.id, 'approved')}
                  >
                    Mark resolved after editing
                  </button>
                  <button
                    disabled={
                      busy !== null || (notes[item.id]?.trim().length ?? 0) < 3
                    }
                    onClick={() => review(item.id, 'rejected')}
                  >
                    Decline with note
                  </button>
                </div>
              </>
            ) : (
              <div className={`review-outcome ${item.status}`}>
                <b>{item.status === 'approved' ? 'Resolved' : 'Declined'}</b>
                <p>{item.review_note}</p>
              </div>
            )}
          </article>
        ))
      )}
      {!loading && !error && !items.length && (
        <p className="queue-empty">
          No {view === 'pending' ? 'pending' : 'reviewed'} corrections.
        </p>
      )}
    </section>
  );
}
