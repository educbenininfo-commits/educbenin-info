// Gathers phone photos into one PDF, on the phone itself: nothing is uploaded
// before the final send.
const A4 = { short: 210, long: 297 };
const FIRST_SIDE = 1800;
const LEVELS = [
  { side: 1800, quality: 0.75 },
  { side: 1600, quality: 0.62 },
  { side: 1400, quality: 0.52 },
  { side: 1200, quality: 0.45 },
];
type Level = (typeof LEVELS)[number];

export function scaleTo(w: number, h: number, side: number): { w: number; h: number } {
  const k = Math.min(1, side / Math.max(w, h));
  return { w: Math.round(w * k), h: Math.round(h * k) };
}

export function fitOnPage(w: number, h: number) {
  const orientation = w > h ? ('landscape' as const) : ('portrait' as const);
  const pageW = w > h ? A4.long : A4.short;
  const pageH = w > h ? A4.short : A4.long;
  const k = Math.min(pageW / w, pageH / h);
  return {
    orientation,
    w: w * k,
    h: h * k,
    x: (pageW - w * k) / 2,
    y: (pageH - h * k) / 2,
  };
}

/** First version that fits, from the sharpest to the lightest; null if none does. */
export async function pdfUnder(
  maxBytes: number,
  make: (level: Level) => Promise<Blob>,
): Promise<Blob | null> {
  for (const level of LEVELS) {
    const blob = await make(level);
    if (blob.size <= maxBytes) return blob;
  }
  return null;
}

export function moveItem<T>(items: T[], index: number, by: number): T[] {
  const to = index + by;
  if (to < 0 || to >= items.length) return items;
  const next = [...items];
  next.splice(to, 0, ...next.splice(index, 1));
  return next;
}

async function redraw(photo: Blob, { side, quality }: Level) {
  const bitmap = await createImageBitmap(photo, { imageOrientation: 'from-image' });
  const { w, h } = scaleTo(bitmap.width, bitmap.height, side);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas');
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('jpeg'))), 'image/jpeg', quality),
  );
  // Frees the memory at once: a dozen photos can crash a small phone.
  canvas.width = 0;
  return { blob, w, h };
}

/** Lighter copy of a photo, kept in the draft. Throws if the phone cannot read it. */
export async function preparePhoto(photo: Blob): Promise<Blob> {
  return (await redraw(photo, { side: FIRST_SIDE, quality: 0.8 })).blob;
}

export async function photosToPdf(photos: Blob[], maxBytes: number): Promise<File | null> {
  const { jsPDF } = await import('jspdf');
  const blob = await pdfUnder(maxBytes, async (level) => {
    let doc: InstanceType<typeof jsPDF> | null = null;
    for (const photo of photos) {
      const img = await redraw(photo, level);
      const p = fitOnPage(img.w, img.h);
      if (doc) doc.addPage('a4', p.orientation);
      else doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: p.orientation });
      doc.addImage(new Uint8Array(await img.blob.arrayBuffer()), 'JPEG', p.x, p.y, p.w, p.h);
    }
    if (!doc) throw new Error('no photo');
    return doc.output('blob');
  });
  return blob && new File([blob], 'mes-pieces.pdf', { type: 'application/pdf' });
}
