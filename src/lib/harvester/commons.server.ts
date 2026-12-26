import { plainText, reusableLicense, documentedTitleFields, type SourceAdapter, type Candidate } from './contracts';
import { z } from 'zod';
const imageSchema = z.object({ url: z.string(), descriptionurl: z.string(), mime: z.string(), extmetadata: z.record(z.string(), z.object({ value: z.union([z.string(),z.number()]) })).optional() });
const responseSchema = z.object({ error: z.object({ code: z.string(), info: z.string() }).optional(), query: z.object({ pages: z.array(z.object({ pageid: z.number(), title: z.string(), imageinfo: z.array(imageSchema).optional() })) }).optional() });
export const commonsAdapter: SourceAdapter = { async discover(source) {
 const url = new URL('https://commons.wikimedia.org/w/api.php');
 Object.entries({ action:'query',format:'json',formatversion:'2',generator:'categorymembers',gcmtitle:`Category:${source.query.replace(/^Category:/,'')}`,gcmtype:'file',gcmlimit:String(source.rules.max_items),prop:'imageinfo',iiprop:'url|mime|size|extmetadata',maxlag:'5' }).forEach(([k,v])=>url.searchParams.set(k,v));
 const response = await fetch(url, { headers: { 'User-Agent':'TheEyeHarvester/1.0 (https://id-preview--92c221a6-6931-47dd-a47e-a77c25b2b24f.lovable.app; permission-respecting fashion research)' }, signal: AbortSignal.timeout(15000), redirect:'error' });
 if (!response.ok) throw new Error(`Source HTTP ${response.status}; acquisition paused. No access controls will be bypassed.`);
 const data = responseSchema.parse(await response.json());
 if (data.error) throw new Error(`Source unavailable (${data.error.code}); acquisition paused. Retry later.`);
 return (data.query?.pages ?? []).flatMap(page => { const image=page.imageinfo?.[0]; if (!image || !['image/jpeg','image/png','image/webp'].includes(image.mime)) return [];
 const meta=image.extmetadata ?? {}; const text=(key:string)=>plainText(String(meta[key]?.value ?? ''));
 const title=text('ObjectName') || page.title.replace(/^File:/,''); const attribution=text('Attribution') || text('Artist'); const license=text('LicenseShortName'); const license_url=text('LicenseUrl');
 const rights = reusableLicense(license, license_url, attribution, text('Restrictions')) ? 'authorized' : 'unconfirmed';
 const candidate: Candidate = { external_id:String(page.pageid),title,source_url:image.descriptionurl,image_url:image.url,description:text('ImageDescription'),fashion_house:null,collection:null,...documentedTitleFields(title),attribution,license,license_url,rights,raw_metadata:{ ...meta, sequence_note:'Category listing is not collection/look order. Extracted title fields require review.' } }; return [candidate]; });
} };
