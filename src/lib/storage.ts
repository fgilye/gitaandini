/**
 * Uploads a file buffer to Supabase Storage using the REST API.
 * Returns the public URL, or null when Supabase Storage env vars are not set.
 */
export async function uploadToSupabaseStorage(
  file: File,
  buffer: Buffer,
  filename: string
): Promise<string | null> {
  const supabaseUrl = (
    process.env.SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    ""
  ).replace(/\/+$/, "");
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";

  if (!supabaseUrl || !serviceKey) {
    return null;
  }

  const bucket = process.env.SUPABASE_STORAGE_BUCKET || "uploads";
  const authHeaders = {
    Authorization: `Bearer ${serviceKey}`,
    apikey: serviceKey,
  };

  const putObject = () =>
    fetch(`${supabaseUrl}/storage/v1/object/${bucket}/${filename}`, {
      method: "POST",
      headers: {
        ...authHeaders,
        "Content-Type": file.type || "application/octet-stream",
        "x-upsert": "true",
      },
      body: new Uint8Array(buffer),
    });

  let res = await putObject();

  // Auto-create public bucket once if it does not exist yet
  if (res.status === 404 || res.status === 400) {
    const errText = await res.text();
    if (errText.toLowerCase().includes("bucket") && errText.toLowerCase().includes("not found")) {
      await fetch(`${supabaseUrl}/storage/v1/bucket`, {
        method: "POST",
        headers: {
          ...authHeaders,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ id: bucket, name: bucket, public: true }),
      });
      res = await putObject();
    } else {
      throw new Error(`Supabase Storage gagal (${res.status}): ${errText}`);
    }
  }

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Supabase Storage gagal (${res.status}): ${errText}`);
  }

  return `${supabaseUrl}/storage/v1/object/public/${bucket}/${filename}`;
}
