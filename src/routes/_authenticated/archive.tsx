import { createFileRoute } from '@tanstack/react-router';
import { queryOptions } from '@tanstack/react-query';
import { listPrivateCollections } from '@/lib/private-archive.functions';
import { normalizeArchivePage, privateCollectionsKey } from '@/lib/private-archive';
import { PrivateArchive } from '@/components/private-archive';
export const Route = createFileRoute('/_authenticated/archive')({
 validateSearch: (s: Record<string, unknown>): { page?: number } => ({ page: normalizeArchivePage(s['page']) }),
 loaderDeps: ({ search }) => ({ page: search.page ?? 0 }),
 loader: ({ context, deps }) => context.queryClient.ensureQueryData(queryOptions({ queryKey: privateCollectionsKey(context.user.id, deps.page), queryFn: () => listPrivateCollections({ data: deps }) })),
 head: () => ({ meta: [{ title: 'Private archive — The Eye' }, { name: 'description', content: 'Your private manual fashion research records.' }, { property: 'og:title', content: 'Private archive — The Eye' }, { property: 'og:description', content: 'Private research for VESPRÉ.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' }, { name: 'robots', content: 'noindex, nofollow' }] }),
 errorComponent: ({ reset }) => <div className="empty-state"><h1>Archive unavailable</h1><p>Please try loading your private archive again.</p><button className="secondary-button" onClick={reset}>Try again</button></div>,
 notFoundComponent: () => <div className="empty-state">Archive not found.</div>,
 component: PrivateArchive,
});
