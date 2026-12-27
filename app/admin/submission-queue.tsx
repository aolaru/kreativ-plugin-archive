'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, ClipboardCheck, Inbox, Mail, X } from 'lucide-react';

type Submission = {
  id: string;
  developer_name: string;
  developer_website: string | null;
  contact_email: string;
  product_name: string;
  product_type: string | null;
  initial_release_year: number | null;
  official_url: string;
  description: string | null;
  source_url: string | null;
  status: 'pending' | 'approved' | 'rejected';
  review_note: string | null;
  created_at: string;
  reviewed_at: string | null;
  existing_product: {
    id: string;
    name: string;
    slug: string;
    developer_slug: string;
    product_type: string | null;
    short_description: string | null;
    initial_release_year: number | null;
    official_url: string | null;
    status: string;
  } | null;
  existing_developer: { website_url: string | null } | null;
};

export function SubmissionQueue({
  token,
  onReviewed,
}: {
  token: string;
  onReviewed: () => void;
}) {
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [view, setView] = useState<'pending' | 'reviewed'>('pending');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const loadSequence = useRef(0);

  async function load(nextView = view, nextPage = page) {
    const sequence = ++loadSequence.current;
    setLoading(true);
    setError(null);
    setSubmissions([]);
    try {
      const response = await fetch(
        `/api/admin/submissions?view=${nextView}&page=${nextPage}`,
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      );
      const data = (await response.json()) as {
        error?: string;
        submissions: Submission[];
        total: number;
        pageSize: number;
      };
      if (sequence !== loadSequence.current) return;
      if (!response.ok) {
        setError(data.error ?? 'Unable to load submissions.');
        return;
      }
      const lastPage = Math.max(1, Math.ceil(data.total / data.pageSize));
      if (nextPage > lastPage) {
        setPage(lastPage);
        return;
      }
      setTotal(data.total);
      setSubmissions(data.submissions ?? []);
    } catch {
      if (sequence === loadSequence.current)
        setError('Unable to load submissions. Please retry.');
    } finally {
      if (sequence === loadSequence.current) setLoading(false);
    }
  }
  useEffect(() => {
    load(view, page);
    return () => {
      loadSequence.current++;
    };
  }, [token, view, page]);

  async function review(
    submissionId: string,
    decision: 'approved' | 'rejected',
  ) {
    setBusy(submissionId);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch('/api/admin/submissions', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          submissionId,
          decision,
          reviewNote: notes[submissionId] ?? '',
        }),
      });
      const data = (await response.json()) as {
        error?: string;
        message: string;
      };
      if (!response.ok)
        setError(data.error ?? 'Unable to complete this review.');
      else {
        setNotice(data.message);
        onReviewed();
        await load(view, page);
      }
    } catch {
      setError('Unable to save this review. Please retry.');
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="submission-queue">
      <div className="queue-heading">
        <div>
          <p className="eyebrow">Contributor intake</p>
          <h2>
            {view === 'pending' ? 'Pending submissions' : 'Review history'}
          </h2>
        </div>
        {view === 'pending' ? (
          <Inbox size={19} />
        ) : (
          <ClipboardCheck size={19} />
        )}
      </div>
      <div className="queue-tabs" role="tablist" aria-label="Submission status">
        <button
          className={view === 'pending' ? 'active' : ''}
          onClick={() => {
            setPage(1);
            setView('pending');
          }}
          role="tab"
          aria-selected={view === 'pending'}
        >
          Awaiting review
        </button>
        <button
          className={view === 'reviewed' ? 'active' : ''}
          onClick={() => {
            setPage(1);
            setView('reviewed');
          }}
          role="tab"
          aria-selected={view === 'reviewed'}
        >
          Reviewed
        </button>
      </div>
      {notice && (
        <p className="queue-notice" role="status">
          {notice}
        </p>
      )}
      {error && (
        <p className="queue-error" role="alert">
          {error} <button onClick={() => load()}>Retry loading</button>
        </p>
      )}
      {loading ? (
        <p role="status">Loading submissions…</p>
      ) : submissions.length ? (
        submissions.map((submission) => (
          <article key={submission.id}>
            <div>
              <b>{submission.product_name}</b>
              <span>
                {submission.developer_name}
                {submission.initial_release_year
                  ? ` · ${submission.initial_release_year}`
                  : ''}
                {submission.product_type ? ` · ${submission.product_type}` : ''}
              </span>
            </div>
            <p>{submission.description || 'No description supplied.'}</p>
            {submission.existing_product && view === 'pending' && (
              <div className="duplicate-warning">
                <h3>Existing record — automatic replacement blocked</h3>
                <p>
                  Review individual changes in the editor. Approving this
                  submission cannot overwrite the archive.
                </p>
                <table>
                  <caption>
                    Existing archive facts compared with the submitted proposal
                  </caption>
                  <thead>
                    <tr>
                      <th>Field</th>
                      <th>Archive</th>
                      <th>Submission</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      [
                        'Description',
                        submission.existing_product.short_description,
                        submission.description,
                      ],
                      [
                        'Product type',
                        submission.existing_product.product_type,
                        submission.product_type,
                      ],
                      [
                        'Initial release',
                        submission.existing_product.initial_release_year,
                        submission.initial_release_year,
                      ],
                      [
                        'Official page',
                        submission.existing_product.official_url,
                        submission.official_url,
                      ],
                      ['Status', submission.existing_product.status, 'active'],
                      [
                        'Developer website',
                        submission.existing_developer?.website_url,
                        submission.developer_website,
                      ],
                    ].map(([field, current, proposed]) => (
                      <tr key={String(field)}>
                        <th scope="row">{field}</th>
                        <td>{current ?? 'Not documented'}</td>
                        <td>{proposed ?? 'Not supplied'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <a
                  href={`/admin/edit?product=${submission.existing_product.id}`}
                >
                  Review in editor ↗
                </a>{' '}
                ·{' '}
                <a
                  href={`/plugin/${submission.existing_product.developer_slug}/${submission.existing_product.slug}`}
                >
                  View public record ↗
                </a>
              </div>
            )}
            <div className="queue-links">
              <a
                href={submission.official_url}
                target="_blank"
                rel="noreferrer"
              >
                Official page ↗
              </a>
              {submission.source_url && (
                <a
                  href={submission.source_url}
                  target="_blank"
                  rel="noreferrer"
                >
                  Supporting source ↗
                </a>
              )}
              {submission.developer_website && (
                <a
                  href={submission.developer_website}
                  target="_blank"
                  rel="noreferrer"
                >
                  Developer website ↗
                </a>
              )}
              <a href={`mailto:${submission.contact_email}`}>
                <Mail size={13} /> {submission.contact_email}
              </a>
            </div>
            {view === 'pending' ? (
              <>
                <label className="queue-note">
                  Editorial note <span>Required for rejection</span>
                  <textarea
                    value={notes[submission.id] ?? ''}
                    onChange={(event) =>
                      setNotes({
                        ...notes,
                        [submission.id]: event.target.value,
                      })
                    }
                    rows={3}
                    maxLength={2000}
                    placeholder="Optional approval note, or explain what needs to change."
                  />
                </label>
                <div className="queue-actions">
                  <button
                    onClick={() => review(submission.id, 'approved')}
                    disabled={
                      busy !== null || Boolean(submission.existing_product)
                    }
                  >
                    <Check size={14} />{' '}
                    {busy === submission.id ? 'Saving…' : 'Approve & publish'}
                  </button>
                  <button
                    onClick={() => review(submission.id, 'rejected')}
                    disabled={busy !== null}
                  >
                    <X size={14} /> Reject with note
                  </button>
                </div>
              </>
            ) : (
              <div className={`review-outcome ${submission.status}`}>
                <b>
                  {submission.status === 'approved'
                    ? 'Approved & published'
                    : 'Rejected'}
                </b>
                {submission.review_note && <p>{submission.review_note}</p>}
                <span>
                  {submission.reviewed_at
                    ? `Reviewed ${new Date(submission.reviewed_at).toLocaleDateString()}`
                    : 'Reviewed'}
                </span>
              </div>
            )}
          </article>
        ))
      ) : !error ? (
        <p className="queue-empty">
          {view === 'pending'
            ? 'Nothing is waiting for review.'
            : 'No reviewed submissions yet.'}
        </p>
      ) : null}
      {!loading && !error && total > 0 && (
        <nav className="queue-pagination" aria-label="Submission pages">
          <button
            type="button"
            disabled={page === 1 || busy !== null}
            onClick={() => setPage(page - 1)}
          >
            Previous
          </button>
          <span aria-live="polite">
            Page {page} of {Math.max(1, Math.ceil(total / 50))} · {total}{' '}
            {view === 'pending' ? 'pending' : 'reviewed'}
          </span>
          <button
            type="button"
            disabled={page >= Math.ceil(total / 50) || busy !== null}
            onClick={() => setPage(page + 1)}
          >
            Next
          </button>
          <button
            type="button"
            disabled={page >= Math.ceil(total / 50) || busy !== null}
            onClick={() => setPage(Math.ceil(total / 50))}
          >
            Last page
          </button>
        </nav>
      )}
    </section>
  );
}
