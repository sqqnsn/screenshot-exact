export function documentedLook(record: { sequence_kind: string; look_number: number | null }) {
  return record.sequence_kind === 'documented' ? record.look_number : null;
}
export function retainedPreview(record: { rights: string; asset_id: string | null; preview_url: string | null }) {
  return record.rights === 'authorized' && record.asset_id ? record.preview_url : null;
}