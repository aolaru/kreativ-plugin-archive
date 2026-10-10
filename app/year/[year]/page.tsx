import { CatalogBrowser } from '@/app/components/catalog-browser';
import { getProducts } from '@/lib/archive';
import { notFound } from 'next/navigation';
import { pageMetadata } from '@/lib/seo';
import { readCatalogState, type CatalogQuery } from '@/lib/catalog-ui';
export const dynamic = 'force-dynamic';
export function generateMetadata({ params }: { params: { year: string } }) {
  return pageMetadata(
    `Audio software first released in ${params.year}`,
    `Browse documented audio software first released in ${params.year}.`,
    `/year/${params.year}`,
  );
}
export default async function YearPage({
  params,
  searchParams,
}: {
  params: { year: string };
  searchParams?: CatalogQuery | Promise<CatalogQuery>;
}) {
  const year = Number(params.year);
  if (!/^\d{4}$/.test(params.year) || year < 1950 || year > 2100) notFound();
  const entries = await getProducts({ year });
  return (
    <main className="browse-page">
      <section className="browse-hero">
        <p className="eyebrow">Release year index</p>
        <h1>{year}</h1>
        <p>
          Software first released in {year}. Filter the documented collection or
          explore an adjacent year.
        </p>
      </section>
      <CatalogBrowser
        entries={entries}
        initialState={readCatalogState((await searchParams) ?? {})}
        navigation={
          <>
            {year > 1950 && <a href={`/year/${year - 1}`}>← Previous year</a>}
            <a href="/browse">All records</a>
            {year < 2100 && <a href={`/year/${year + 1}`}>Next year →</a>}
          </>
        }
      />
    </main>
  );
}
