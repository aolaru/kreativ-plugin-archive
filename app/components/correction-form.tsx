'use client';

import { useState, type FormEvent } from 'react';

export function CorrectionForm({
  productId,
  developerId,
  name,
}: {
  productId?: string;
  developerId?: string;
  name: string;
}) {
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; message: string } | null>(
    null,
  );
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    setBusy(true);
    setStatus(null);
    try {
      const response = await fetch('/api/corrections', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...values, productId, developerId }),
      });
      const result = (await response.json()) as {
        error?: string;
        message: string;
      };
      if (!response.ok)
        throw new Error(result.error ?? 'Unable to send this correction.');
      setStatus({ ok: true, message: result.message });
      form.reset();
    } catch (error) {
      setStatus({
        ok: false,
        message:
          error instanceof Error
            ? error.message
            : 'Unable to send this correction. Your message has not been saved.',
      });
    } finally {
      setBusy(false);
    }
  }
  return (
    <section
      id="suggest"
      className="correction-section"
      aria-labelledby="correction-title"
    >
      <p className="eyebrow">Keep the record accurate</p>
      <h2 id="correction-title">Suggest an edit to {name}</h2>
      <p>
        Found an incorrect date, missing screenshot, or useful reference? Send a
        sourced correction. Editors review every suggestion before changing the
        archive.
      </p>
      <form className="submission-form" onSubmit={submit}>
        <label>
          Proposed correction *
          <textarea
            name="proposedChange"
            required
            minLength={10}
            maxLength={5000}
            rows={4}
            placeholder="Describe the current information and what should replace it."
          />
        </label>
        <label>
          Supporting source *
          <input
            name="sourceUrl"
            type="url"
            required
            maxLength={1000}
            placeholder="https://…"
          />
        </label>
        <label>
          Additional context
          <textarea name="explanation" maxLength={2000} rows={2} />
        </label>
        <label>
          Contact email *
          <input
            name="contactEmail"
            type="email"
            required
            maxLength={254}
            autoComplete="email"
          />
        </label>
        <p className="correction-privacy">
          Your email is visible only to archive editors, not published.{' '}
          <a href="/privacy">Privacy policy</a>
        </p>
        <input
          name="company"
          className="bot-trap"
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
        />
        {status && (
          <p
            className={`submission-status ${status.ok ? 'success' : 'error'}`}
            role={status.ok ? 'status' : 'alert'}
          >
            {status.message}
          </p>
        )}
        <button className="submit-button" disabled={busy}>
          {busy ? 'Sending…' : 'Send correction for review'}
        </button>
      </form>
    </section>
  );
}
