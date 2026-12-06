import { z } from 'zod';
import { AppError, jsonError, jsonOk } from '@/lib/http';
import { getRequestMeta } from '@/modules/auth/session';
import { requestMemberOtp } from '@/modules/members/service';

const reqSchema = z.object({
  mobile: z.string().min(10, 'شماره همراه معتبر نیست.'),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = reqSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(parsed.error.issues[0]?.message || 'شماره همراه الزامی است.');
    }
    const meta = await getRequestMeta();
    const result = await requestMemberOtp(parsed.data.mobile, { ipAddress: meta.ipAddress });
    return jsonOk(result);
  } catch (err) {
    return jsonError(err);
  }
}
