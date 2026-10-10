import { pageMetadata } from '@/lib/seo';
export const metadata = pageMetadata(
  'Submit a plugin',
  'Submit an audio plugin or software product for sourced editorial review.',
  '/submit',
);
export default function SubmitLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
