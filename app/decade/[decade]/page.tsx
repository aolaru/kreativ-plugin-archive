import { CatalogBrowser } from '@/app/components/catalog-browser';
import { getProducts } from '@/lib/archive';
import { notFound } from 'next/navigation';
import { pageMetadata } from '@/lib/seo';
import { readCatalogState, type CatalogQuery } from '@/lib/catalog-ui';
export const dynamic = 'force-dynamic';
export function generateMetadata({ params }: { params: { decade: string } }) {
  return pageMetadata(
    `Audio software of the ${params.decade}`,
    `Explore audio software first released during the ${params.decade}.`,
    `/decade/${params.decade}`,
  );
}
export default async function DecadePage({
  params,
  searchParams,
}: {
  params: { decade: string };
  searchParams?: CatalogQuery | Promise<CatalogQuery>;
}) {
  const start = Number(params.decade.replace(/s$/, ''));
  if (!/^\d{3}0s$/.test(params.decade) || start < 1950 || start > 2100)
    notFound();
  const entries = (await getProducts()).filter(
    (record) =>
      record.initial_release_year !== null &&
      record.initial_release_year >= start &&
      record.initial_release_year < start + 10,
  );
  return (
    <main className="browse-page">
      <section className="browse-hero">
        <p className="eyebrow">Decade index</p>
        <h1>{params.decade}</h1>
        <p>
          Software first released in the {params.decade}. Active and
          discontinued records can be filtered without leaving this decade.
        </p>
      </section>
      <CatalogBrowser
        entries={entries}
        initialState={readCatalogState((await searchParams) ?? {})}
      />
    </main>
  );
}
