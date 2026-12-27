import { createFileRoute } from '@tanstack/react-router';
import { ArchiveWorkspace } from '@/components/archive-workspace';
import { enterArchive } from '@/lib/archive-entry';
export const Route = createFileRoute('/collections')({
  ssr: false,
  beforeLoad: () => enterArchive('collections'),
  validateSearch: (search: Record<string, unknown>): { q?: string; category?: string; season?: string } => ({ ...(typeof search['q'] === 'string' ? { q: search['q'] } : {}), ...(typeof search['category'] === 'string' ? { category: search['category'] } : {}), ...(typeof search['season'] === 'string' ? { season: search['season'] } : {}) }),
  head: () => ({ meta: [{ title: 'Collections — The Eye' }, { name: 'description', content: 'Collections in the VESPRÉ fashion research archive.' }, { property: 'og:title', content: 'Collections — The Eye' }, { property: 'og:description', content: 'Private fashion research for VESPRÉ.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' }, { name: 'robots', content: 'noindex, nofollow' }] }),
  component: () => <ArchiveWorkspace section="Collections" />,
});
