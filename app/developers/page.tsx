import { ArrowRight } from 'lucide-react';
import { getDevelopers } from '@/lib/archive';
import { pageMetadata } from '@/lib/seo';
export const dynamic = 'force-dynamic';
export const metadata = pageMetadata(
  'Audio software developers',
  'Explore the developers behind the audio plugins, instruments, and tools documented in the archive.',
  '/developers',
);
export default async function DevelopersPage() {
  const developers = await getDevelopers();
  return (
    <main className="browse-page">
      <section className="browse-hero">
        <p className="eyebrow">The people behind the software</p>
        <h1>Developers.</h1>
        <p>
          {developers.length} developers documented, arranged A–Z. Explore their
          products and release history.
        </p>
      </section>
      <section className="developer-index" aria-label="Developer directory">
        {developers.map((developer) => (
          <a href={`/developer/${developer.slug}`} key={developer.id}>
            <h2>{developer.name}</h2>
            <p>
              {developer.products.length} documented{' '}
              {developer.products.length === 1 ? 'product' : 'products'}
              {developer.country && ` · ${developer.country}`}
            </p>
            <ArrowRight size={19} />
          </a>
        ))}
        {!developers.length && (
          <p>
            No developers documented yet. <a href="/submit">Submit a plugin</a>{' '}
            to help build the archive.
          </p>
        )}
      </section>
    </main>
  );
}
