'use client';

export default function ArchiveError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="browse-page">
      <section className="browse-hero" role="alert">
        <p className="eyebrow">Temporarily unavailable</p>
        <h1>We couldn’t load the archive.</h1>
        <p>
          This does not mean the record is missing. Please try again in a
          moment.
        </p>
        <button className="submit-button" onClick={reset}>
          Try again
        </button>
        <a className="entry-link" href="/">
          Return to the archive
        </a>
      </section>
    </main>
  );
}
