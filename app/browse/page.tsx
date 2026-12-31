import { CatalogBrowser } from '@/app/components/catalog-browser';
import { getProducts } from '@/lib/archive';
import { readCatalogState, type CatalogQuery } from '@/lib/catalog-ui';
import { pageMetadata } from '@/lib/seo';
export const dynamic = 'force-dynamic';
export const metadata = pageMetadata(
  'Browse the audio software archive',
  'Search and filter documented audio software by category, developer, type, format, status, and release decade.',
  '/browse',
);
export default async function BrowsePage({
  searchParams,
}: {
  searchParams?: CatalogQuery | Promise<CatalogQuery>;
}) {
  const entries = await getProducts();
  return (
    <main className="browse-page">
      <section className="browse-hero">
        <p className="eyebrow">The full catalog</p>
        <h1>Browse the archive.</h1>
        <p>
          Find a product, follow a developer, or explore a decade. Search and
          filters work together, and your filtered view can be shared using its
          URL.
        </p>
      </section>
      <CatalogBrowser
        entries={entries}
        initialState={readCatalogState((await searchParams) ?? {})}
      />
    </main>
  );
}
