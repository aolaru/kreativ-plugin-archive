export default function NotFound() {
  return (
    <main className="browse-page">
      <section className="browse-hero">
        <p className="eyebrow">404 · Record not found</p>
        <h1>This page isn’t in the archive.</h1>
        <p>Check the address or search for the product by name.</p>
        <a className="entry-link" href="/">
          Search the archive →
        </a>
      </section>
    </main>
  );
}
