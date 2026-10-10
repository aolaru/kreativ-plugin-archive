import type { Metadata } from 'next';

export function pageMetadata(
  title: string,
  description: string,
  path: string,
): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      title,
      description,
      url: `https://audioplugin.io${path}`,
      siteName: 'audioplugin.io',
      type: 'website',
    },
    twitter: { card: 'summary', title, description },
  };
}

export function indexLabel(slug: string) {
  return slug
    .replaceAll('-', ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}
