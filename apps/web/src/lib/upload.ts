'use client';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';

export type UploadedAsset = {
  fileId: string;
  publicUrl: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
};

export async function uploadLocalFile(
  file: File,
  accessToken: string,
  onProgress?: (pct: number) => void,
): Promise<UploadedAsset> {
  const form = new FormData();
  form.append('file', file);

  const result = await new Promise<UploadedAsset>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API_URL}/storage/upload`);
    xhr.setRequestHeader('Authorization', `Bearer ${accessToken}`);
    xhr.upload.onprogress = (event) => {
      if (!event.lengthComputable || !onProgress) return;
      onProgress(Math.round((event.loaded / event.total) * 100));
    };
    xhr.onload = () => {
      try {
        const body = JSON.parse(xhr.responseText) as {
          success: boolean;
          data?: UploadedAsset;
          error?: { message?: string };
        };
        if (xhr.status >= 200 && xhr.status < 300 && body.success && body.data) {
          resolve(body.data);
          return;
        }
        reject(new Error(body.error?.message || `Upload failed (${xhr.status})`));
      } catch {
        reject(new Error(`Upload failed (${xhr.status})`));
      }
    };
    xhr.onerror = () => reject(new Error('Upload failed'));
    xhr.send(form);
  });

  return result;
}

export function isVideoUrl(url: string) {
  return /\.(mp4|webm|mov|m4v)(\?|$)/i.test(url);
}

export function isImageUrl(url: string) {
  return /\.(png|jpe?g|gif|webp|avif|svg)(\?|$)/i.test(url);
}

export function isAudioUrl(url: string) {
  return /\.(mp3|wav|aac|m4a|ogg)(\?|$)/i.test(url);
}

export function isPdfUrl(url: string) {
  return /\.pdf(\?|$)/i.test(url) || /\/pdf(\?|$)/i.test(url);
}
