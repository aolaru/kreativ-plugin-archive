import type { Metadata } from 'next';
import { ArrowRight, ShieldCheck } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Privacy',
  description:
    'A plain-language explanation of the information audioplugin.io handles and why.',
  alternates: { canonical: '/privacy' },
};

export default function PrivacyPage() {
  return (
    <main className="policy-page">
      <section className="policy-hero">
        <p className="eyebrow">Plain-language privacy</p>
        <h1>
          Only what helps
          <br />
          <em>keep the archive running.</em>
        </h1>
        <p>
          We keep the data needed to maintain archive accounts, review plugin
          submissions, and operate the site. We do not sell personal
          information.
        </p>
      </section>
      <section className="policy-content">
        <article>
          <section>
            <h2>Information you provide</h2>
            <p>
              If you create an editor account, the sign-in service handles your
              email address and password. If you submit a plugin or correction,
              we receive the contact information and product details you choose
              to send so the submission can be reviewed. Your contact email and
              pending corrections are visible only to archive editors, not to
              public visitors.
            </p>
          </section>
          <section>
            <h2>How it is used</h2>
            <p>
              Account information is used to control editorial access.
              Submission information is used to review a proposed listing or
              contact the submitter about the record. It is not used for
              advertising or sold to third parties.
            </p>
          </section>
          <section>
            <h2>Technical services</h2>
            <p>
              audioplugin.io uses hosted services to deliver the site and manage
              accounts and archive data. Those providers may process standard
              technical information required to operate their services. Linked
              source pages and externally hosted screenshots are governed by
              their own sites’ privacy practices. To limit automated
              submissions, we use short-lived request counters and hashed email
              rate-limit records. Older rate-limit records are cleaned up when
              new submissions arrive.
            </p>
          </section>
          <section>
            <h2>Website analytics</h2>
            <p>
              We use Cloudflare Web Analytics to understand page visits and
              site performance. Its browser script sends usage and performance
              measurements to Cloudflare. Cloudflare says it does not use
              cookies or local storage for these measurements, or track people
              across its customers’ websites. Read the{' '}
              <a href="https://developers.cloudflare.com/web-analytics/">
                Cloudflare Web Analytics documentation
              </a>{' '}
              for more information.
            </p>
          </section>
          <section>
            <h2>Your choices</h2>
            <p>
              Do not submit information you do not want us to review. To correct
              a public archive record, use “Suggest an edit” on that product or
              developer page and include the relevant source material.
            </p>
          </section>
        </article>
        <aside>
          <ShieldCheck size={22} />
          <p className="eyebrow">Privacy principle</p>
          <h2>No data brokerage.</h2>
          <p>
            The archive is built for research and preservation, not advertising
            profiles.
          </p>
          <a className="entry-link" href="/submit">
            Contact the archive <ArrowRight size={15} />
          </a>
        </aside>
      </section>
    </main>
  );
}
