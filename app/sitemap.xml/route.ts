import { getCategories, getProducts } from '@/lib/archive';

export const dynamic = 'force-dynamic';

const origin = 'https://audioplugin.io';
const xml = (value: string) =>
  value.replace(
    /[<>&'\"]/g,
    (character) =>
      ({
        '<': '&lt;',
        '>': '&gt;',
        '&': '&amp;',
        "'": '&apos;',
        '"': '&quot;',
      })[character] ?? character,
  );

export async function GET() {
  try {
    const [products, categories] = await Promise.all([
      getProducts(),
      getCategories(),
    ]);
    const paths = [
      '',
      '/browse',
      '/developers',
      '/submit',
      '/status/discontinued',
      '/editorial-guidelines',
      '/sources-policy',
      '/privacy',
    ];
    const entries = new Map<string, string | undefined>();
    paths.forEach((path) => entries.set(`${origin}${path}`, undefined));
    categories
      .filter((category) => category.product_categories?.length)
      .forEach((category) =>
        entries.set(`${origin}/category/${category.slug}`, undefined),
      );
    products.forEach((product) => {
      if (!product.developers?.slug) return;
      entries.set(
        `${origin}/plugin/${product.developers.slug}/${product.slug}`,
        product.updated_at,
      );
      entries.set(`${origin}/developer/${product.developers.slug}`, undefined);
      if (product.initial_release_year) {
        entries.set(
          `${origin}/year/${product.initial_release_year}`,
          undefined,
        );
        entries.set(
          `${origin}/decade/${Math.floor(product.initial_release_year / 10) * 10}s`,
          undefined,
        );
      }
    });
    const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[...entries].map(([url, updated]) => `  <url><loc>${xml(url)}</loc>${updated ? `<lastmod>${xml(updated)}</lastmod>` : ''}</url>`).join('\n')}\n</urlset>`;
    return new Response(body, {
      headers: {
        'Content-Type': 'application/xml; charset=utf-8',
        'Cache-Control': 'public, max-age=3600',
      },
    });
  } catch {
    return new Response('Sitemap temporarily unavailable. Please retry.', {
      status: 503,
      headers: { 'Cache-Control': 'no-store', 'Retry-After': '60' },
    });
  }
}
