import { http } from './http';

// Sends one image to the server and returns the URL to store in the design.
export async function uploadAsset(designId: string, blob: Blob, fileName: string): Promise<string> {
  const form = new FormData();
  form.append('file', blob, fileName);
  // No Content-Type header here: the browser adds it, including the form boundary.
  const { data } = await http.post<{ asset: { id: string; url: string } }>(`/documents/${designId}/assets`, form);
  return data.asset.url;
}