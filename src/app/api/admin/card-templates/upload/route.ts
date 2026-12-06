import { AppError, jsonError, jsonOk } from '@/lib/http';
import { saveUploadedImage } from '@/lib/storage';
import { requireAuth, requireSuperAdmin } from '@/modules/auth/guards';

export async function POST(req: Request) {
  try {
    const session = await requireAuth();
    requireSuperAdmin(session);
    const formData = await req.formData();
    const file = formData.get('file');
    const kind = formData.get('kind');

    if (!(file instanceof File)) {
      throw new AppError('فایل تصویر انتخاب نشده است.');
    }
    const folder = kind === 'background' ? 'backgrounds' : 'logos';
    const relativePath = await saveUploadedImage(file, folder);
    return jsonOk({ path: relativePath, url: `/api/uploads/${relativePath}` });
  } catch (err) {
    return jsonError(err);
  }
}
