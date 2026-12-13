// apps/platform/src/lib/resizeImage.ts (new)
const JPEG_QUALITY = 0.85;

/** Shrinks a photo in the browser so uploads stay small and fast. */
export function resizeAvatar(file: File): Promise<File> {
  return resizeImage(file, 512);
}

/** Update cover images are wider, so they keep more detail. */
export function resizeCover(file: File): Promise<File> {
  return resizeImage(file, 1280);
}

/** Property photos keep enough detail for students to judge the room. */
export function resizeListingPhoto(file: File): Promise<File> {
  return resizeImage(file, 1600);
}

async function resizeImage(file: File, MAX_SIDE: number): Promise<File> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const context = canvas.getContext('2d');
  if (!context) {
    bitmap.close();
    throw new Error('Your photo could not be prepared. Please try a different image.');
  }

  // White behind the photo so transparent PNGs don't turn black when saved as JPEG.
  context.fillStyle = '#FFFFFF';
  context.fillRect(0, 0, width, height);
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY),
  );

  if (!blob) {
    throw new Error('Your photo could not be prepared. Please try a different image.');
  }

  const name = file.name.replace(/\.[^.]+$/, '') + '.jpg';
  return new File([blob], name, { type: 'image/jpeg' });
}