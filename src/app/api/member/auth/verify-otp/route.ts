import { z } from 'zod';
import { AppError, jsonError, jsonOk } from '@/lib/http';
import { getRequestMeta } from '@/modules/auth/session';
import { setMemberSessionCookie, verifyMemberOtp } from '@/modules/members/service';

const verifySchema = z.object({
  mobile: z.string().min(10, 'شماره همراه معتبر نیست.'),
  code: z.string().min(6, 'کد تأیید باید ۶ رقم باشد.'),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = verifySchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(parsed.error.issues[0]?.message || 'اطلاعات ورود کامل نیست.');
    }
    const meta = await getRequestMeta();
    const result = await verifyMemberOtp(parsed.data.mobile, parsed.data.code, meta);
    await setMemberSessionCookie(result.rawToken, result.expiresAt);
    return jsonOk({
      member: {
        id: result.member.id,
        mobile: result.member.mobile,
        fullName: result.member.fullName,
        firstName: result.member.firstName,
        lastName: result.member.lastName,
        profileCompleted: result.member.profileCompleted,
      },
    });
  } catch (err) {
    return jsonError(err);
  }
}
