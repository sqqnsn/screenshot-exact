import { createFileRoute } from '@tanstack/react-router';
import { ArchiveWorkspace } from '@/components/archive-workspace';
import { enterArchive } from '@/lib/archive-entry';
export const Route = createFileRoute('/')({
  ssr: false,
  beforeLoad: () => enterArchive('overview'),
  validateSearch: (search: Record<string, unknown>): { q?: string; category?: string; season?: string } => ({ ...(typeof search['q'] === 'string' ? { q: search['q'] } : {}), ...(typeof search['category'] === 'string' ? { category: search['category'] } : {}), ...(typeof search['season'] === 'string' ? { season: search['season'] } : {}) }),
  head: () => ({ meta: [{ title: 'The Eye — VESPRÉ Research Archive' }, { name: 'description', content: 'A private visual fashion research archive for VESPRÉ. Collections, garments, provenance and observations.' }, { property: 'og:title', content: 'The Eye — VESPRÉ' }, { property: 'og:description', content: 'A private visual fashion research archive.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' }, { name: 'robots', content: 'noindex, nofollow' }] }),
  component: () => <ArchiveWorkspace section="Overview" />,
});
