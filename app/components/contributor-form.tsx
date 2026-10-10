'use client';
import { useState, type FormEvent, type InputHTMLAttributes } from 'react';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import {
  validateContributorForm,
  type FieldErrors,
} from '@/lib/form-validation';

export function ContributorForm({
  kind,
  productId,
  developerId,
}: {
  kind: 'plugin' | 'correction';
  productId?: string;
  developerId?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [status, setStatus] = useState<{ ok: boolean; message: string } | null>(
    null,
  );
  const prefix = kind === 'plugin' ? 'submission' : 'correction';
  function validateField(
    event: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) {
    if (!event.currentTarget.form) return;
    const next = validateContributorForm(
      Object.fromEntries(new FormData(event.currentTarget.form)) as Record<
        string,
        string
      >,
      kind,
    );
    const name = event.currentTarget.name;
    setErrors((previous) => ({ ...previous, [name]: next[name] ?? '' }));
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form)) as Record<
      string,
      string
    >;
    const next = validateContributorForm(values, kind);
    setErrors(next);
    setStatus(null);
    if (Object.keys(next).length) {
      const input = form.elements.namedItem(Object.keys(next)[0]) as
        | HTMLInputElement
        | HTMLTextAreaElement
        | null;
      input?.closest('details')?.setAttribute('open', '');
      input?.focus();
      setStatus({
        ok: false,
        message:
          'Please check the highlighted fields. Your details have been kept.',
      });
      return;
    }
    setBusy(true);
    try {
      const response = await fetch(
        kind === 'plugin' ? '/api/submissions' : '/api/corrections',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...values, productId, developerId }),
        },
      );
      const result = (await response.json()) as {
        error?: string;
        message?: string;
      };
      if (!response.ok)
        throw new Error(result.error ?? 'Unable to send this contribution.');
      setStatus({
        ok: true,
        message:
          result.message ??
          'Sent for editorial review. Thank you for helping improve the archive.',
      });
      form.reset();
    } catch (error) {
      setStatus({
        ok: false,
        message: `${error instanceof Error ? error.message : 'Unable to send this contribution.'} Your details have been kept; please try again.`,
      });
    } finally {
      setBusy(false);
    }
  }
  function field(
    name: string,
    label: string,
    options: InputHTMLAttributes<HTMLInputElement> & {
      textarea?: boolean;
      rows?: number;
      help?: string;
      full?: boolean;
    } = {},
  ) {
    const { textarea, rows, help, full, ...inputOptions } = options;
    const id = `${prefix}-${name}`;
    const shared = {
      id,
      name,
      onBlur: validateField,
      'aria-invalid': errors[name] ? (true as const) : undefined,
      'aria-describedby':
        [help ? `${id}-help` : '', errors[name] ? `${id}-error` : '']
          .filter(Boolean)
          .join(' ') || undefined,
    };
    return (
      <div className={`contributor-field ${full ? 'full' : ''}`} key={name}>
        <label htmlFor={id}>
          {label}
          {options.required && <span aria-hidden="true"> *</span>}
        </label>
        {textarea ? (
          <textarea
            {...shared}
            rows={rows ?? 4}
            maxLength={options.maxLength}
            required={options.required}
            placeholder={options.placeholder}
          />
        ) : (
          <input {...shared} {...inputOptions} />
        )}
        {help && <small id={`${id}-help`}>{help}</small>}
        {errors[name] && (
          <p id={`${id}-error`} className="field-error">
            {errors[name]}
          </p>
        )}
      </div>
    );
  }
  return (
    <form
      className="submission-form contributor-form"
      noValidate
      onSubmit={submit}
      aria-busy={busy}
    >
      <p className="form-required-note">Fields marked * are required.</p>
      <fieldset disabled={busy}>
        <legend className="sr-only">
          {kind === 'plugin'
            ? 'Plugin submission details'
            : 'Sourced correction details'}
        </legend>
        <div className="submission-grid">
          {kind === 'plugin' ? (
            <>
              {field('developerName', 'Developer or company', {
                required: true,
                maxLength: 160,
                autoComplete: 'organization',
                placeholder: 'Developer name',
              })}
              {field('productName', 'Plugin name', {
                required: true,
                maxLength: 160,
                placeholder: 'Product name',
              })}
              {field('officialUrl', 'Official product page', {
                required: true,
                type: 'url',
                maxLength: 1000,
                full: true,
                placeholder: 'https://…',
                help: 'A public product page, announcement, or official archived page.',
              })}
              {field('contactEmail', 'Contact email', {
                required: true,
                type: 'email',
                maxLength: 254,
                autoComplete: 'email',
                full: true,
                placeholder: 'you@company.com',
              })}
            </>
          ) : (
            <>
              {field('proposedChange', 'Proposed correction', {
                textarea: true,
                required: true,
                minLength: 10,
                maxLength: 5000,
                full: true,
                placeholder: 'What is incorrect, and what should replace it?',
                help: 'At least 10 characters. Include the relevant date, version, or fact.',
              })}
              {field('sourceUrl', 'Supporting source', {
                required: true,
                type: 'url',
                maxLength: 1000,
                full: true,
                placeholder: 'https://…',
              })}
              {field('contactEmail', 'Contact email', {
                required: true,
                type: 'email',
                maxLength: 254,
                autoComplete: 'email',
                full: true,
              })}
            </>
          )}
        </div>
        <details className="optional-contribution-fields">
          <summary>
            {kind === 'plugin'
              ? 'Add optional product details'
              : 'Add optional context'}
          </summary>
          <div className="submission-grid">
            {kind === 'plugin' ? (
              <>
                {field('developerWebsite', 'Developer website', {
                  type: 'url',
                  maxLength: 1000,
                  placeholder: 'https://…',
                })}
                {field('productType', 'Plugin type', {
                  maxLength: 160,
                  placeholder: 'Synthesizer, reverb, utility…',
                })}
                {field('initialReleaseYear', 'Initial release year', {
                  type: 'number',
                  min: 1950,
                  max: 2100,
                  placeholder: '2026',
                })}
                {field('description', 'Product description', {
                  textarea: true,
                  maxLength: 5000,
                  full: true,
                  placeholder:
                    'Essential features and facts for editorial review.',
                })}
                {field('sourceUrl', 'Supporting documentation', {
                  type: 'url',
                  maxLength: 1000,
                  full: true,
                  placeholder: 'https://…',
                  help: 'A manual, release note, or dated announcement.',
                })}
              </>
            ) : (
              field('explanation', 'Additional context', {
                textarea: true,
                maxLength: 2000,
                rows: 3,
                full: true,
              })
            )}
          </div>
        </details>
        <input
          name="company"
          className="bot-trap"
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
        />
      </fieldset>
      <p className="correction-privacy">
        Your contact email is visible only to archive editors, not published.{' '}
        <a href="/privacy">Privacy policy</a>
      </p>
      {status && (
        <p
          className={`submission-status ${status.ok ? 'success' : 'error'}`}
          role={status.ok ? 'status' : 'alert'}
        >
          {status.ok && <CheckCircle2 size={20} />} {status.message}
        </p>
      )}
      <button className="submit-button" type="submit" disabled={busy}>
        {busy
          ? 'Sending…'
          : kind === 'plugin'
            ? 'Send for editorial review'
            : 'Send correction for review'}{' '}
        <ArrowRight size={16} />
      </button>
    </form>
  );
}
