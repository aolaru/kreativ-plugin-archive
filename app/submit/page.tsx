import { ContributorForm } from '@/app/components/contributor-form';
export default function SubmitPage() {
  return (
    <main className="submit-page">
      <section className="submit-hero">
        <p className="eyebrow">Developer submissions</p>
        <h1>
          Put your plugin
          <br />
          <em>on the record.</em>
        </h1>
        <p>
          Start with the product page and core facts. Every submission is
          reviewed before appearing in audioplugin.io.
        </p>
      </section>
      <section className="submit-layout">
        <div>
          <div className="form-heading">
            <h2>Tell us about your plugin</h2>
          </div>
          <ContributorForm kind="plugin" />
        </div>
        <aside className="submission-notes">
          <p className="eyebrow">What happens next</p>
          <ol>
            <li>We check the product page and source material.</li>
            <li>We may contact you if a key fact needs clarification.</li>
            <li>Approved entries are added to the public archive.</li>
          </ol>
          <p>
            Listings are editorial, not paid placements. Optional details can be
            added now or documented later.
          </p>
        </aside>
      </section>
    </main>
  );
}
