import { createFileRoute } from '@tanstack/react-router';
import { queryOptions } from '@tanstack/react-query';
import { listPrivateCollections } from '@/lib/private-archive.functions';
import { normalizeArchivePage, normalizePrivateSection, privateCollectionsKey, type PrivateArchiveSection } from '@/lib/private-archive';
import { plateFor } from '@/lib/footwear-plates';
import { chapterTerms, isChapterKey, isLessonKey, type ChapterKey, type LessonKey } from '@/lib/footwear-learning';
import { PrivateArchive } from '@/components/private-archive';
export const Route = createFileRoute('/_authenticated/archive')({
 validateSearch: (s: Record<string, unknown>): {
   page?: number; section?: PrivateArchiveSection; plate?: string; chapter?: ChapterKey; lesson?: LessonKey; term?: string
 } => ({
   page: normalizeArchivePage(s['page']), section: normalizePrivateSection(s['section']),
   ...(s['section'] === 'dresses' && typeof s['plate'] === 'string' && /^D[0-9]{2}(?:[.][0-9]{2})?$/.test(s['plate'])
     ? { plate: s['plate'] } : {}),
   ...(s['section'] === 'footwear' && isLessonKey(s['lesson']) ? { lesson: s['lesson'] } : {}),
   ...(s['section'] === 'footwear' && !isLessonKey(s['lesson']) && isChapterKey(s['chapter'])
     ? { chapter: s['chapter'], ...(typeof s['term'] === 'string' && chapterTerms(s['chapter']).includes(s['term'])
       ? { term: s['term'] } : {}) } : {}),
   ...(s['section'] === 'footwear' && !isLessonKey(s['lesson']) && !isChapterKey(s['chapter']) &&
     typeof s['plate'] === 'string' && plateFor(s['plate']) ? { plate: s['plate'] } : {}),
 }),
  loaderDeps: ({ search }) => ({
    page: search.section === "overview" ? 0 : (search.page ?? 0),
    section: search.section ?? "collections",
  }),
  loader: ({ context, deps }) =>
    deps.section === "collections" || deps.section === "overview"
      ? context.queryClient.ensureQueryData(
          queryOptions({
            queryKey: privateCollectionsKey(context.user.id, deps.page),
            queryFn: () => listPrivateCollections({ data: { page: deps.page } }),
          }),
        )
      : undefined,
 head: () => ({ meta: [{ title: 'Private archive — The Eye' }, { name: 'description', content: 'Your private fashion research and Harvester references.' }, { property: 'og:title', content: 'Private archive — The Eye' }, { property: 'og:description', content: 'Private research for VESPRÉ.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' }, { name: 'robots', content: 'noindex, nofollow' }] }),
 errorComponent: ({ reset }) => <div className="empty-state"><h1>Archive unavailable</h1><p>Please try loading your private archive again.</p><button className="secondary-button" onClick={reset}>Try again</button></div>,
 notFoundComponent: () => <div className="empty-state">Archive not found.</div>,
 component: PrivateArchive,
});
