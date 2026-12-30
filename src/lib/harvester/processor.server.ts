import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database, Json } from '@/integrations/supabase/types';
import { adapters } from './registry.server';
import { candidateForStep } from './package.server';
import { retainImage } from './images.server';
import { downloadImage } from './download-image.server';
import { sourceInput, allowedMediaUrl, allowedVogueMediaUrl, type Candidate } from './contracts';
type Client = SupabaseClient<Database>;
const duplicateWarning = 'An existing reference had different show details. Its values were kept. Review the saved source and reference.';
export async function processJob(client:Client, jobId:string) {
 const token=crypto.randomUUID(); const { data: claims,error:claimError }=await client.rpc('claim_harvester_job',{p_job_id:jobId,p_token:token}); if(claimError) throw claimError; const job=claims?.[0]; if(!job) return { done:true, note:'Job is paused, complete or already processing.' };
 let sourceLocked=false;
 let phase="opening the source";
 async function finish(values:Database['public']['Tables']['harvester_jobs']['Update']) { const { error }=await client.from('harvester_jobs').update({...values,lease_until:null,lease_token:null,updated_at:new Date().toISOString()}).eq('id',jobId).eq('lease_token',token).eq('status','running'); if(error)throw error; }
 try {
  const { data:source,error }=await client.from('harvester_sources').select('*').eq('id',job.source_id).eq('user_id',job.user_id).single(); if(error || !source)throw new Error('Source unavailable.');
  if(!source.enabled){await finish({status:'paused',error:'Source is paused.'});return {done:true};}
  const {data:lock,error:lockError}=await client.rpc('claim_harvester_source',{p_source_id:source.id}); if(lockError)throw lockError;
  if(!lock){await finish({status:'pending'});return {done:false,delay:source.interval_seconds*1000};} sourceLocked=true;
  const config=sourceInput.parse(source);
  if(job.candidates===null) { const candidates=await adapters[config.adapter].discover(config); await finish({candidates:candidates as unknown as Json,status:candidates.length?'pending':'completed',error:candidates.length?null:'No direct photographs found in this category/package.'}); return {done:!candidates.length,delay:source.interval_seconds*1000}; }
  phase='checking the queued reference';
  const candidates=job.candidates as unknown as Candidate[];
  const item=candidateForStep(config,candidates,job.cursor);
  if(!item){await finish({status:'completed'});return {done:true};}
  const findExisting = () => client.from('harvester_records').select('id,fashion_house,designer,collection,season')
    .eq('user_id',job.user_id).eq('source_id',job.source_id).eq('external_id',item.external_id).maybeSingle();
  let {data:existing,error:existingError}=await findExisting(); if(existingError)throw existingError;
  let duplicate=Boolean(existing); let assetId:string|null=null;
  let imageIssue: { code: string; message: string } | null = null;
  const imageHost = item.image_url && allowedMediaUrl(item.image_url) ? 'upload.wikimedia.org' :
    item.image_url && allowedVogueMediaUrl(item.image_url, item.source_url) ? 'assets.vogue.com' : null;
  if(!existing && config.retain_images) {
   if(!item.image_url || !imageHost) {
    imageIssue={code:'UNSUPPORTED_IMAGE_URL',message:'The image URL is missing or its host is unsupported.'};
   } else {
    phase='downloading the image';
    const image=await downloadImage(item.image_url, { allowedHosts: [imageHost] });
    if(!image.ok) {
     // Keep a link for an individual unusable image. Stop on access, rate or network errors.
     const linkOnly=['NOT_FOUND','UNSUPPORTED_MEDIA_TYPE','SIGNATURE_MISMATCH','EMPTY_RESPONSE','IMAGE_TOO_LARGE','REDIRECT_NOT_FOLLOWED'];
     if(!linkOnly.includes(image.code)) throw new Error(image.message + (image.retryAfter ? ' Retry-After: ' + image.retryAfter : ''));
     imageIssue={code:image.code,message:image.message};
    } else {
     phase='saving the image to private storage';
     try {
      const retained=await retainImage(client,job.user_id,item.image_url,image);
      assetId=retained.id; duplicate=retained.duplicate;
     } catch(error) {
      const detail=error && typeof error==='object' ? error as {status?:unknown;statusCode?:unknown;message?:unknown} : {};
      const status=String(detail.status ?? detail.statusCode ?? '');
      if(['401','403','429'].includes(status) || (typeof detail.message==='string' && detail.message.includes('Could not confirm image storage'))) {
       throw new Error('Private storage could not confirm this image. Check storage access before retrying.');
      }
      imageIssue={code:'STORAGE_FAILED',message:'Private storage could not save this image. The source link was kept.'};
     }
    }
   }
  }
  const metadata = imageIssue ? {...item.raw_metadata,image_import:{status:'link_only',...imageIssue}} : item.raw_metadata;
  phase='saving the reference';
  // Re-read the persisted pause state immediately before committing progress.
  const {data:state,error:stateError}=await client.from('harvester_jobs').select('status,lease_token').eq('id',job.id).single(); if(stateError)throw stateError;
  if(state.status!=='running'||state.lease_token!==token)return {done:true};
  if(!existing){
   const {data:inserted,error:writeError}=await client.from('harvester_records').upsert({
    ...item,raw_metadata:metadata as NonNullable<Json>,user_id:job.user_id,source_id:job.source_id,asset_id:assetId,
    sequence_kind:item.look_number?'documented':'unknown',
   },{onConflict:'user_id,source_id,external_id',ignoreDuplicates:true}).select('id');
   if(writeError)throw writeError;
   // Another write can win between the lookup and ON CONFLICT DO NOTHING.
   if(!inserted?.length){
    const winner=await findExisting();
    if(winner.error || !winner.data)throw new Error('Could not confirm the saved reference. Retry this job.');
    existing=winner.data;
    duplicate=true;
   }
  }
  const mismatch=config.rules.manual_html?.show_review && existing &&
    (existing.fashion_house!==item.fashion_house || existing.designer!==item.designer ||
     existing.collection!==item.collection || existing.season!==item.season);
  const warning=mismatch || job.error===duplicateWarning ? duplicateWarning : null;
  const cursor=job.cursor+1, skipped=job.skipped+(imageIssue ? 1 : 0);
  const done=cursor>=candidates.length;
  await finish({cursor,acquired:job.acquired+(existing?0:1),duplicates:job.duplicates+(duplicate?1:0),skipped,status:done?'completed':'pending',error:warning});
  return {done,delay:source.interval_seconds*1000,...(done && skipped ? {note:`Import finished with ${skipped} images kept as links. View references for details.`} : {})};
 }catch(error){
  const detail=error && typeof error==='object' && 'message' in error ? String(error.message) : '';
  const message=detail && detail!=='<none>' ? detail : 'The service returned no error details.';
  console.error('Harvester acquisition stopped',phase,message);
  await finish({status:'paused',error:`Paused while ${phase} (reference ${job.cursor+1}): ${message}`});
  return {done:true,note:'Import paused. Open the job queue for details.'};
 }
 finally { if(sourceLocked)await client.from('harvester_sources').update({lease_until:null}).eq('id',job.source_id); }
}
