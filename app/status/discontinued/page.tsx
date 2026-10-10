import { CatalogBrowser } from '@/app/components/catalog-browser';
import { getProducts } from '@/lib/archive';
import { pageMetadata } from '@/lib/seo';
import { readCatalogState, type CatalogQuery } from '@/lib/catalog-ui';
export const metadata = pageMetadata(
  'Discontinued audio software archive',
  'Explore discontinued plugins, virtual instruments, and music software preserved with their release history.',
  '/status/discontinued',
);
export const dynamic = 'force-dynamic';
export default async function DiscontinuedPage({
  searchParams,
}: {
  searchParams?: CatalogQuery | Promise<CatalogQuery>;
}) {
  const entries = await getProducts({ status: 'discontinued' });
  return (
    <main className="browse-page">
      <section className="browse-hero">
        <p className="eyebrow">Historical software index</p>
        <h1>
          Discontinued,
          <br />
          <em>not forgotten.</em>
        </h1>
        <p>
          Software no longer sold or supported by its original developer,
          preserved as part of the musical record. Decade filters below search
          only this collection.
        </p>
      </section>
      <CatalogBrowser
        entries={entries}
        initialState={readCatalogState((await searchParams) ?? {})}
      />
    </main>
  );
}
