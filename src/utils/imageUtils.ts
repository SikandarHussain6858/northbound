/**
 * Utility to process, resize and compress client-side uploaded images into base64 Data URLs
 * to optimize localStorage storage and lightning-fast rendering.
 */
export async function fileToOptimizedDataUrl(file: File, maxDimension = 1200, quality = 0.8): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (readerEvent) => {
      const rawDataUrl = readerEvent.target?.result as string;
      if (!rawDataUrl) {
        return reject(new Error('Failed to read image file.'));
      }

      // If svg or gif, return as-is
      if (file.type === 'image/svg+xml' || file.type === 'image/gif') {
        return resolve(rawDataUrl);
      }

      const img = new Image();
      img.onload = () => {
        let width = img.width;
        let height = img.height;
        const longestEdge = Math.max(width, height);

        if (longestEdge > maxDimension) {
          const scale = maxDimension / longestEdge;
          width = Math.round(width * scale);
          height = Math.round(height * scale);
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          return resolve(rawDataUrl);
        }

        ctx.drawImage(img, 0, 0, width, height);
        const compressedDataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve(compressedDataUrl);
      };

      img.onerror = () => resolve(rawDataUrl);
      img.src = rawDataUrl;
    };

    reader.onerror = (error) => reject(error);
    reader.readAsDataURL(file);
  });
}
