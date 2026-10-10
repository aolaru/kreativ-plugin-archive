export function GET() {
  return new Response(
    'User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\nSitemap: https://audioplugin.io/sitemap.xml\n',
    { headers: { 'Content-Type': 'text/plain; charset=utf-8' } },
  );
}
