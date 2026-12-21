// The only place that knows where files live. To move images to R2 later, change this file.
export const BUCKET = 'media';
export const mediaUrl = (path: string) =>
  `${import.meta.env.PUBLIC_SUPABASE_URL}/storage/v1/object/public/${BUCKET}/${path}`;
