import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Tables } from "@/integrations/supabase/types";

type Client = SupabaseClient<Database>;
type Image = { hash: string; mime: string; size: number; bytes: Uint8Array };
type Asset = Pick<Tables<"harvester_assets">, "id" | "sha256" | "mime_type" | "storage_path">;

function extension(mime: string) {
  return mime === "image/png" ? "png" : mime === "image/webp" ? "webp" : "jpg";
}

export async function removeArchiveImage(client: Client, userId: string, asset: Asset) {
  // Rows can be edited by their owner. Accept only Harvester names in this user's folder.
  if (!/^[a-f0-9]{64}$/.test(asset.sha256)) return false;
  const prefix = `${userId}/${asset.sha256}`;
  const suffix = extension(asset.mime_type);
  const path = asset.storage_path;
  if (path !== `${prefix}.${suffix}` && path !== `${prefix}-${asset.id}.${suffix}`) return false;

  const { data: other, error: lookupError } = await client
    .from("harvester_assets")
    .select("id")
    .eq("user_id", userId)
    .eq("storage_path", path)
    .limit(1);
  if (lookupError || !other || other.length) return false;

  const { data, error } = await client.storage.from("archive-images").remove([path]);
  return !error && data?.length === 1;
}

export async function releaseUnreferencedImage(client: Client, userId: string, assetId: string) {
  // The foreign key prevents deleting an asset that any reference still uses.
  const { data: asset, error } = await client.from('harvester_assets').delete()
    .eq('user_id', userId).eq('id', assetId).select('id,sha256,mime_type,storage_path').maybeSingle();
  if (error?.code === '23503') return { status: 'in-use' as const };
  if (error || !asset) return { status: 'unconfirmed' as const };
  const removed = await removeArchiveImage(client, userId, asset);
  return removed ? { status: 'removed' as const } : { status: 'unconfirmed' as const, hash: asset.sha256 };
}

export async function retainImage(client: Client, userId: string, url: string, image: Image) {
  async function findAsset() {
    const { data, error } = await client
      .from("harvester_assets")
      .select("id")
      .eq("user_id", userId)
      .eq("sha256", image.hash)
      .maybeSingle();
    if (error) throw error;
    return data;
  }

  const existing = await findAsset();
  if (existing) return { id: existing.id, duplicate: true };

  // Dedupe by hash, but never reuse an old object's name. A delayed delete must
  // not remove a fresh import of the same bytes.
  const id = crypto.randomUUID();
  const path = `${userId}/${image.hash}-${id}.${extension(image.mime)}`;
  const bucket = client.storage.from("archive-images");
  const { error: uploadError } = await bucket.upload(path, image.bytes, {
    contentType: image.mime,
    upsert: false,
  });
  if (uploadError) throw uploadError;

  const asset = {
    id,
    user_id: userId,
    sha256: image.hash,
    storage_path: path,
    mime_type: image.mime,
    byte_size: image.size,
    original_url: url,
  };
  const { error } = await client.from("harvester_assets").insert(asset);
  if (!error) return { id, duplicate: false };

  // An insert can fail after upload. Check for a committed row before cleaning up.
  if (!(await removeArchiveImage(client, userId, asset))) {
    throw new Error("Could not confirm image storage. Check the archive before retrying.");
  }
  if (error.code !== "23505") throw error;

  // Another source won the unique (user_id, sha256) insert.
  const winner = await findAsset();
  if (!winner) throw new Error("Image was deleted during import. Retry the job.");
  return { id: winner.id, duplicate: true };
}
