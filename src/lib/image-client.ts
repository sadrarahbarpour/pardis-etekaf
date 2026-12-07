/**
 * فشرده‌سازی تصویر رسید واریزی در مرورگر به فرمت JPEG Base64
 * تا هم کیفیت خوانا داشته باشد و هم حجم آن برای ذخیره در پایگاه داده مناسب بماند.
 */
export async function compressReceiptImage(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('فقط فایل تصویری (JPG، PNG یا WebP) قابل بارگذاری است.');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('حجم فایل انتخابی نباید بیشتر از ۱۰ مگابایت باشد.');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('خواندن فایل تصویر ناموفق بود.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('تصویر انتخاب‌شده قابل پردازش نیست.'));
    image.src = dataUrl;
  });

  const maxSide = 1200;
  let { width, height } = img;
  if (width > maxSide || height > maxSide) {
    if (width >= height) {
      height = Math.round((height * maxSide) / width);
      width = maxSide;
    } else {
      width = Math.round((width * maxSide) / height);
      height = maxSide;
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('مرورگر امکان پردازش تصویر را ندارد.');
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  let compressed = canvas.toDataURL('image/jpeg', 0.8);
  if (compressed.length > 2_000_000) {
    compressed = canvas.toDataURL('image/jpeg', 0.6);
  }
  return compressed;
}
