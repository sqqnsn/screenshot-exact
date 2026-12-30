import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { newSourceInput } from './harvester/contracts';
import type { Json } from '@/integrations/supabase/types';

export const deleteHarvesterItem = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z.strictObject({
      kind: z.enum(['reference', 'job', 'source']),
      id: z.uuid(),
    }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { deleteItem } = await import('./harvester/delete.server');
    return deleteItem(context.supabase, context.userId, data.kind, data.id);
  });

export const getHarvester = createServerFn({method:'GET'}).middleware([requireSupabaseAuth])
 .inputValidator(v=>z.object({page:z.number().int().min(0).max(100000)}).parse(v))
 .handler(async({context,data})=>{
 const sources=await context.supabase.from('harvester_sources').select('*').eq('user_id',context.userId).order('created_at',{ascending:false}).limit(50);
 const jobs=await context.supabase.from('harvester_jobs').select('id,source_id,status,cursor,acquired,duplicates,skipped,error,created_at').eq('user_id',context.userId).order('created_at',{ascending:false}).limit(30);
 const records=await context.supabase.from('harvester_records').select('*,harvester_assets(storage_path)',{count:'exact'}).eq('user_id',context.userId).order('created_at',{ascending:false}).order('id',{ascending:false}).range(data.page*50,data.page*50+49);
 if(sources.error||jobs.error||records.error)throw new Error('The Harvester could not be loaded.');
 const rows=await Promise.all((records.data??[]).map(async row=>{const path=row.harvester_assets?.storage_path;const result=path?await context.supabase.storage.from('archive-images').createSignedUrl(path,300):null;return {...row,preview_url:result?.data?.signedUrl??null};}));
 return {sources:sources.data??[],jobs:jobs.data??[],records:rows,recordCount:records.count??0};
});
export const saveHarvesterSource=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(v=>z.object({id:z.uuid().optional(),source:newSourceInput}).parse(v)).handler(async({data,context})=>{
 const values={...data.source,rules:data.source.rules as NonNullable<Json>,next_run_at:data.source.schedule==='manual'?null:new Date(Date.now()+(data.source.schedule==='daily'?86400000:604800000)).toISOString()};
 const query=data.id?context.supabase.from('harvester_sources').update(values).eq('id',data.id).eq('user_id',context.userId):context.supabase.from('harvester_sources').insert({...values,user_id:context.userId});const {data:row,error}=await query.select('id').single();if(error)throw new Error('Source rules could not be saved.');return row;
});
export const startHarvesterJob=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(v=>z.object({source_id:z.uuid()}).parse(v)).handler(async({data,context})=>{
 const {data:source,error:sourceError}=await context.supabase.from('harvester_sources').select('id').eq('id',data.source_id).eq('user_id',context.userId).eq('enabled',true).single();if(sourceError||!source)throw new Error('Enable this source before starting a job.');
 const {data:active,error:activeError}=await context.supabase.from('harvester_jobs').select('id').eq('source_id',data.source_id).in('status',['pending','running','paused']).maybeSingle();if(activeError)throw new Error('Job state unavailable.');if(active)return active;
 const {data:row,error}=await context.supabase.from('harvester_jobs').insert({source_id:data.source_id,user_id:context.userId}).select('id').single();if(error)throw new Error('An active job already exists or the job could not be started.');return row;
});
export const runHarvesterStep=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(v=>z.object({id:z.uuid()}).parse(v)).handler(async({data,context})=>{const {processJob}=await import('./harvester/processor.server');return processJob(context.supabase,data.id);});
export const controlHarvesterJob=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(v=>z.object({id:z.uuid(),action:z.enum(['pause','retry','cancel'])}).parse(v)).handler(async({data,context})=>{
 const status=data.action==='pause'?'paused':data.action==='cancel'?'canceled':'pending';
 // Do not clear an in-flight lease on retry: prevents overlapping processors.
 const {data:row,error}=await context.supabase.from('harvester_jobs').update({status,error:null,updated_at:new Date().toISOString()}).eq('id',data.id).eq('user_id',context.userId).in('status',data.action==='retry'?['paused','failed']:['pending','running','paused']).select('id').maybeSingle();if(error||!row)throw new Error('Job state could not be changed.');return {ok:true};
});
