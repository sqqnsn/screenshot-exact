import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database, Json } from '@/integrations/supabase/types';
import { adapters } from './registry.server';
import { sourceInput, allowedMediaUrl, type Candidate } from './contracts';
type Client = SupabaseClient<Database>;
async function boundedImage(url: string) {
 if (!allowedMediaUrl(url)) throw new Error('Image host is not verified for automated retention. Record remains link-only.');
 const response=await fetch(url,{ redirect:'error',signal:AbortSignal.timeout(15000),headers:{'User-Agent':'TheEyeHarvester/1.0 (permission-respecting fashion research)'} });
 if (!response.ok) throw new Error(`Image HTTP ${response.status}; acquisition paused.`);
 const mime=response.headers.get('content-type')?.split(';')[0] ?? ''; if (!['image/jpeg','image/png','image/webp'].includes(mime)) throw new Error('Unsupported image type.');
 const reader=response.body?.getReader(); if (!reader) throw new Error('Empty image response.'); const chunks:Uint8Array[]=[]; let size=0;
 while(true) { const { done,value }=await reader.read(); if(done)break; size+=value.byteLength; if(size>20*1024*1024) { await reader.cancel(); throw new Error('Original image exceeds the 20 MB limit.'); } chunks.push(value); }
 const bytes=new Uint8Array(size); let offset=0; for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');
 return { bytes,mime,hash,size };
}
export async function processJob(client:Client, jobId:string) {
 const token=crypto.randomUUID(); const { data: claims,error:claimError }=await client.rpc('claim_harvester_job',{p_job_id:jobId,p_token:token}); if(claimError) throw claimError; const job=claims?.[0]; if(!job) return { done:true, note:'Job is paused, complete or already processing.' };
 let sourceLocked=false;
 async function finish(values:Database['public']['Tables']['harvester_jobs']['Update']) { const { error }=await client.from('harvester_jobs').update({...values,lease_until:null,lease_token:null,updated_at:new Date().toISOString()}).eq('id',job.id).eq('lease_token',token).eq('status','running'); if(error)throw error; }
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
  if(!existing && item.rights==='authorized' && config.retain_images && item.image_url && allowedMediaUrl(item.image_url)) {
   const image=await boundedImage(item.image_url);
   const {data:asset,error:assetError}=await client.from('harvester_assets').select('id').eq('user_id',job.user_id).eq('sha256',image.hash).maybeSingle(); if(assetError)throw assetError;
   if(asset){assetId=asset.id;duplicate=true;} else {
    const path=`${job.user_id}/${image.hash}.${image.mime==='image/png'?'png':image.mime==='image/webp'?'webp':'jpg'}`;
    const {error:uploadError}=await client.storage.from('archive-images').upload(path,image.bytes,{contentType:image.mime,upsert:true}); if(uploadError)throw uploadError;
    const {data:newAsset,error:insertError}=await client.from('harvester_assets').upsert({user_id:job.user_id,sha256:image.hash,storage_path:path,mime_type:image.mime,byte_size:image.size,original_url:item.image_url},{onConflict:'user_id,sha256'}).select('id').single(); if(insertError)throw insertError;assetId=newAsset.id;
   }
  }
  // Re-read the persisted pause state immediately before committing progress.
  const {data:state,error:stateError}=await client.from('harvester_jobs').select('status,lease_token').eq('id',job.id).single(); if(stateError)throw stateError;
  if(state.status!=='running'||state.lease_token!==token)return {done:true};
  if(!existing){const {error:writeError}=await client.from('harvester_records').upsert({...item,raw_metadata:item.raw_metadata as Json,user_id:job.user_id,source_id:job.source_id,asset_id:assetId,sequence_kind:item.look_number?'documented':'unknown'},{onConflict:'user_id,source_id,external_id',ignoreDuplicates:true});if(writeError)throw writeError;}
  const cursor=job.cursor+1;await finish({cursor,acquired:job.acquired+(existing?0:1),duplicates:job.duplicates+(duplicate?1:0),skipped:job.skipped+(item.rights==='authorized'?0:1),status:cursor>=candidates.length?'completed':'pending',error:null});return {done:cursor>=candidates.length,delay:source.interval_seconds*1000};
 }catch(error){console.error('Harvester acquisition stopped',error instanceof Error?error.message:'Unknown source failure'); await finish({status:'paused',error:error instanceof Error?error.message:'Acquisition stopped. Check source permissions and retry.'});return {done:true};}
 finally { if(sourceLocked)await client.from('harvester_sources').update({lease_until:null}).eq('id',job.source_id); }
}
