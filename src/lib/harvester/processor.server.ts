import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database, Json } from '@/integrations/supabase/types';
import { adapters } from './registry.server';
import { retainImage } from './images.server';
import { downloadImage } from './download-image.server';
import { sourceInput, allowedMediaUrl, allowedVogueMediaUrl, type Candidate } from './contracts';
type Client = SupabaseClient<Database>;
export async function processJob(client:Client, jobId:string) {
 const token=crypto.randomUUID(); const { data: claims,error:claimError }=await client.rpc('claim_harvester_job',{p_job_id:jobId,p_token:token}); if(claimError) throw claimError; const job=claims?.[0]; if(!job) return { done:true, note:'Job is paused, complete or already processing.' };
 let sourceLocked=false;
 async function finish(values:Database['public']['Tables']['harvester_jobs']['Update']) { const { error }=await client.from('harvester_jobs').update({...values,lease_until:null,lease_token:null,updated_at:new Date().toISOString()}).eq('id',jobId).eq('lease_token',token).eq('status','running'); if(error)throw error; }
 try {
  const { data:source,error }=await client.from('harvester_sources').select('*').eq('id',job.source_id).eq('user_id',job.user_id).single(); if(error || !source)throw new Error('Source unavailable.');
  if(!source.enabled){await finish({status:'paused',error:'Source is paused.'});return {done:true};}
  const {data:lock,error:lockError}=await client.rpc('claim_harvester_source',{p_source_id:source.id}); if(lockError)throw lockError;
  if(!lock){await finish({status:'pending'});return {done:false,delay:source.interval_seconds*1000};} sourceLocked=true;
  const config=sourceInput.parse(source);
  if(job.candidates===null) { const candidates=await adapters[config.adapter].discover(config); await finish({candidates:candidates as unknown as Json,status:candidates.length?'pending':'completed',error:candidates.length?null:'No direct photographs found in this category/package.'}); return {done:!candidates.length,delay:source.interval_seconds*1000}; }
  const candidates=job.candidates as unknown as Candidate[]; const item=candidates[job.cursor]; if(!item){await finish({status:'completed'});return {done:true};}
  const {data:existing,error:existingError}=await client.from('harvester_records').select('id').eq('user_id',job.user_id).eq('source_id',job.source_id).eq('external_id',item.external_id).maybeSingle(); if(existingError)throw existingError;
  let duplicate=Boolean(existing); let assetId:string|null=null;
  const imageHost = item.image_url && allowedMediaUrl(item.image_url) ? 'upload.wikimedia.org' :
    item.image_url && allowedVogueMediaUrl(item.image_url, item.source_url) ? 'assets.vogue.com' : null;
  if(!existing && config.retain_images && item.image_url && imageHost) {
   const image=await downloadImage(item.image_url, { allowedHosts: [imageHost] });
   if(!image.ok)throw new Error(image.message + (image.retryAfter ? ' Retry-After: ' + image.retryAfter : ''));
   const retained = await retainImage(client, job.user_id, item.image_url, image);
   assetId = retained.id;
   duplicate = retained.duplicate;
  }
  // Re-read the persisted pause state immediately before committing progress.
  const {data:state,error:stateError}=await client.from('harvester_jobs').select('status,lease_token').eq('id',job.id).single(); if(stateError)throw stateError;
  if(state.status!=='running'||state.lease_token!==token)return {done:true};
  if(!existing){const {error:writeError}=await client.from('harvester_records').upsert({...item,raw_metadata:item.raw_metadata as NonNullable<Json>,user_id:job.user_id,source_id:job.source_id,asset_id:assetId,sequence_kind:item.look_number?'documented':'unknown'},{onConflict:'user_id,source_id,external_id',ignoreDuplicates:true});if(writeError)throw writeError;}
  const cursor=job.cursor+1;await finish({cursor,acquired:job.acquired+(existing?0:1),duplicates:job.duplicates+(duplicate?1:0),skipped:job.skipped+(config.retain_images && !existing && !assetId ? 1 : 0),status:cursor>=candidates.length?'completed':'pending',error:null});return {done:cursor>=candidates.length,delay:source.interval_seconds*1000};
 }catch(error){console.error('Harvester acquisition stopped',error instanceof Error?error.message:'Unknown source failure'); await finish({status:'paused',error:error instanceof Error?error.message:'Acquisition stopped. Check source permissions and retry.'});return {done:true};}
 finally { if(sourceLocked)await client.from('harvester_sources').update({lease_until:null}).eq('id',job.source_id); }
}
