import Home from './home';
import { pageMetadata } from '@/lib/seo';

export const metadata = {
  ...pageMetadata(
    'audioplugin.io — Audio Plugin Archive',
    'A community-maintained historical archive of audio plugins, virtual instruments, effects, and music software.',
    '/',
  ),
  title: { absolute: 'audioplugin.io — Audio Plugin Archive' },
};
export default function HomePage() {
  return <Home />;
}
