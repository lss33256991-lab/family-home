export interface Compressed {
  dataUrl: string;
  blob: Blob;
  w: number;
  h: number;
}

function loadImage(file: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('이미지를 열 수 없어요. JPG나 PNG 사진을 골라 주세요.'));
    };
    img.src = url;
  });
}

function draw(img: HTMLImageElement, maxSide: number) {
  const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.round(img.naturalWidth * scale);
  const h = Math.round(img.naturalHeight * scale);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, w, h);
  return { canvas, w, h };
}

const toBlob = (c: HTMLCanvasElement, q: number) =>
  new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('압축 실패'))), 'image/jpeg', q));

const toDataUrl = (b: Blob) =>
  new Promise<string>((res) => {
    const r = new FileReader();
    r.onload = () => res(r.result as string);
    r.readAsDataURL(b);
  });

/** 사진을 줄여서 JPEG로 변환. maxBytes 이하가 될 때까지 화질을 낮춤 */
export async function compress(file: Blob, maxSide: number, maxBytes: number): Promise<Compressed> {
  const img = await loadImage(file);
  let side = maxSide;
  for (let attempt = 0; attempt < 6; attempt++) {
    const { canvas, w, h } = draw(img, side);
    for (const q of [0.85, 0.75, 0.65, 0.55]) {
      const blob = await toBlob(canvas, q);
      if (blob.size <= maxBytes) {
        URL.revokeObjectURL(img.src);
        return { blob, dataUrl: await toDataUrl(blob), w, h };
      }
    }
    side = Math.round(side * 0.8);
  }
  URL.revokeObjectURL(img.src);
  throw new Error('사진이 너무 커요.');
}
