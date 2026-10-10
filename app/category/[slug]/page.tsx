import { CatalogBrowser } from '@/app/components/catalog-browser';
import { getCategories, getProducts } from '@/lib/archive';
import { notFound } from 'next/navigation';
import { indexLabel, pageMetadata } from '@/lib/seo';
import { readCatalogState, type CatalogQuery } from '@/lib/catalog-ui';
export const dynamic = 'force-dynamic';
const additionalCategories = [
  'drum-machine',
  'compressor',
  'audio-editor',
  'plugin-host',
];
export function generateMetadata({ params }: { params: { slug: string } }) {
  return pageMetadata(
    `${indexLabel(params.slug)} archive`,
    `Explore documented ${indexLabel(params.slug).toLowerCase()} products, developers, and release history.`,
    `/category/${params.slug}`,
  );
}
export default async function CategoryPage({
  params,
  searchParams,
}: {
  params: { slug: string };
  searchParams?: CatalogQuery | Promise<CatalogQuery>;
}) {
  const categories = await getCategories();
  if (
    !categories.some((category) => category.slug === params.slug) &&
    !additionalCategories.includes(params.slug)
  )
    notFound();
  const label =
    categories.find((category) => category.slug === params.slug)?.name ??
    indexLabel(params.slug);
  const entries = await getProducts({ category: params.slug });
  return (
    <main className="browse-page">
      <section className="browse-hero">
        <p className="eyebrow">Category index</p>
        <h1>{label}</h1>
        <p>
          Explore documented {label.toLowerCase()} products. Search, status
          filters, and sorting stay within this category.
        </p>
      </section>
      <CatalogBrowser
        entries={entries}
        initialState={readCatalogState((await searchParams) ?? {})}
      />
    </main>
  );
}
