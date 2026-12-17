import { randomName } from "@/shared/lib/image";
import { AppError } from "./errors";
import { supabase } from "./supabase";

type Bucket = "product-images" | "custom-references";

const MAX_BYTES: Record<Bucket, number> = {
  "product-images": 2 * 1024 * 1024,
  "custom-references": 3 * 1024 * 1024,
};

/** Looks at the first bytes, because a file's name or declared type can say anything. */
async function imageType(photo: Blob) {
  const b = new Uint8Array(await photo.slice(0, 12).arrayBuffer());
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (String.fromCharCode(...b.slice(8, 12)) === "WEBP") return "image/webp";
  return null;
}

export async function uploadPhoto(bucket: Bucket, photo: Blob, adminToken?: string) {
  const contentType = await imageType(photo);
  if (!contentType) throw new AppError("Please choose a JPG, PNG or WebP photo.");
  if (photo.size > MAX_BYTES[bucket]) throw new AppError("That photo is too large.");
  const path = randomName();
  const { error } = await supabase(adminToken)
    .storage.from(bucket)
    .upload(path, photo, { contentType, cacheControl: "31536000" });
  if (error) throw error;
  return path;
}

export async function uploadProductImage(photo: Blob, adminToken: string) {
  const path = await uploadPhoto("product-images", photo, adminToken);
  return supabase().storage.from("product-images").getPublicUrl(path).data.publicUrl;
}

/** Reference photos are private, so each view uses a link that expires after 5 minutes. */
export async function referencePhotoLink(path: string, adminToken: string) {
  const { data, error } = await supabase(adminToken)
    .storage.from("custom-references")
    .createSignedUrl(path, 5 * 60);
  if (error) throw error;
  return data.signedUrl;
}
