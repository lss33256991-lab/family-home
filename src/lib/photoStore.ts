import type { Backend } from '../data/backend';
import type { PhotoRef } from '../data/types';
import { compress } from './image';
import { firebaseConfig } from './backend';

/**
 * 사진 저장 방식
 *  - firestore (기본, 무료): 사진을 줄여 Firestore 문서(photoBlobs)에 저장
 *  - storage: Firebase Storage에 원본에 가까운 화질로 저장 (Blaze 요금제 필요)
 */
const MODE = (import.meta.env.VITE_PHOTO_BACKEND as string) === 'storage' ? 'storage' : 'firestore';

const fullCache = new Map<string, string>();

export async function savePhoto(backend: Backend, file: File): Promise<PhotoRef & { takenAt?: number }> {
  const thumb = await compress(file, 480, 60_000);
  const takenAt = file.lastModified || undefined;
  if (MODE === 'storage' && backend.mode === 'firebase') {
    const full = await compress(file, 2400, 2_500_000);
    const { getStorage, ref, uploadBytes, getDownloadURL } = await import('firebase/storage');
    const { getApp } = await import('firebase/app');
    const storage = getStorage(getApp(), firebaseConfig.storageBucket ? `gs://${firebaseConfig.storageBucket}` : undefined);
    const r = ref(storage, `photos/${Date.now()}-${Math.random().toString(36).slice(2)}.jpg`);
    await uploadBytes(r, full.blob, { contentType: 'image/jpeg' });
    return { thumb: thumb.dataUrl, fullUrl: await getDownloadURL(r), w: full.w, h: full.h, takenAt };
  }
  // Firestore 문서 한도(1MB) 안에 들어가도록 약 700KB 이하로
  const full = await compress(file, 1800, 700_000);
  const fullId = await backend.add('photoBlobs', { data: full.dataUrl, at: Date.now() });
  fullCache.set(fullId, full.dataUrl);
  return { thumb: thumb.dataUrl, fullId, w: full.w, h: full.h, takenAt };
}

export async function loadFull(backend: Backend, p: PhotoRef): Promise<string> {
  if (p.fullUrl) return p.fullUrl;
  if (!p.fullId) return p.thumb;
  const hit = fullCache.get(p.fullId);
  if (hit) return hit;
  const d = await backend.getDoc<{ data: string }>(`photoBlobs/${p.fullId}`);
  const url = d?.data ?? p.thumb;
  fullCache.set(p.fullId, url);
  return url;
}

export async function deletePhotoData(backend: Backend, p: PhotoRef) {
  if (p.fullId) await backend.remove(`photoBlobs/${p.fullId}`).catch(() => {});
}
