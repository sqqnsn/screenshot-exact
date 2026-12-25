import { createFileRoute } from '@tanstack/react-router';
import { ArchiveWorkspace } from '@/components/archive-workspace';
export const Route = createFileRoute('/sources')({
  validateSearch: (search: Record<string, unknown>): { q?: string; category?: string; season?: string } => ({ ...(typeof search['q'] === 'string' ? { q: search['q'] } : {}), ...(typeof search['category'] === 'string' ? { category: search['category'] } : {}), ...(typeof search['season'] === 'string' ? { season: search['season'] } : {}) }),
  head: () => ({ meta: [{ title: 'Sources & imports — The Eye' }, { name: 'description', content: 'Sources & imports in the VESPRÉ fashion research archive.' }, { property: 'og:title', content: 'Sources & imports — The Eye' }, { property: 'og:description', content: 'Private fashion research for VESPRÉ.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' }, { name: 'robots', content: 'noindex, nofollow' }] }),
  component: () => <ArchiveWorkspace section="Sources & imports" />,
});
