import { asc, eq } from 'drizzle-orm';
import { getDb, schema } from '@/db';
import { AppError } from '@/lib/http';

export type CapacityMode = 'RESERVED_ON_SUBMIT' | 'APPROVED_ONLY';

export interface SystemSettingsView {
  systemTitle: string;
  publicBaseUrl: string;
  capacityMode: CapacityMode;
  enableApplicantPhoto: boolean;
  certificateRequireAttendance: boolean;
  certificateOfficialText: string;
}

export const DEFAULT_CERTIFICATE_TEXT =
  'بدین‌وسیله گواهی می‌شود دانش‌آموز / معتکف گرامی در مراسم معنوی اعتکاف ایام‌البیض این مسجد حضور فعال داشته است. این گواهی جهت ارائه به مدیریت محترم مدرسه و ثبت موجه بودن غیبت صادر می‌گردد.';

function resolveDefaultBaseUrl(): string {
  return (
    process.env.APP_BASE_URL ||
    process.env.RENDER_EXTERNAL_URL ||
    'http://localhost:3000'
  ).replace(/\/+$/, '');
}

const DEFAULT_SETTINGS: SystemSettingsView = {
  systemTitle: 'سامانه جامع اعتکاف شهرستان پردیس',
  publicBaseUrl: resolveDefaultBaseUrl(),
  capacityMode: 'RESERVED_ON_SUBMIT',
  enableApplicantPhoto: false,
  certificateRequireAttendance: false,
  certificateOfficialText: DEFAULT_CERTIFICATE_TEXT,
};

export async function getSystemSettings(): Promise<SystemSettingsView> {
  const db = getDb();
  const rows = await db.select().from(schema.systemSettings);
  const map = new Map(rows.map((r) => [r.key, r.value]));
  const envUrl = resolveDefaultBaseUrl();
  const storedUrl = typeof map.get('publicBaseUrl') === 'string' ? (map.get('publicBaseUrl') as string) : '';

  return {
    systemTitle:
      typeof map.get('systemTitle') === 'string'
        ? (map.get('systemTitle') as string)
        : DEFAULT_SETTINGS.systemTitle,
    publicBaseUrl:
      storedUrl && !(storedUrl.includes('localhost') && !envUrl.includes('localhost'))
        ? storedUrl
        : envUrl,
    capacityMode:
      map.get('capacityMode') === 'APPROVED_ONLY' ? 'APPROVED_ONLY' : 'RESERVED_ON_SUBMIT',
    enableApplicantPhoto:
      typeof map.get('enableApplicantPhoto') === 'boolean'
        ? (map.get('enableApplicantPhoto') as boolean)
        : DEFAULT_SETTINGS.enableApplicantPhoto,
    certificateRequireAttendance:
      typeof map.get('certificateRequireAttendance') === 'boolean'
        ? (map.get('certificateRequireAttendance') as boolean)
        : DEFAULT_SETTINGS.certificateRequireAttendance,
    certificateOfficialText:
      typeof map.get('certificateOfficialText') === 'string'
        ? (map.get('certificateOfficialText') as string)
        : DEFAULT_SETTINGS.certificateOfficialText,
  };
}

export async function updateSystemSettings(
  input: Partial<SystemSettingsView>,
  updatedBy: string
): Promise<SystemSettingsView> {
  const db = getDb();
  const entries: Array<{ key: keyof SystemSettingsView; value: unknown; desc: string }> = [];

  if (input.systemTitle !== undefined) {
    entries.push({ key: 'systemTitle', value: input.systemTitle.trim(), desc: 'عنوان رسمی سامانه' });
  }
  if (input.publicBaseUrl !== undefined) {
    entries.push({
      key: 'publicBaseUrl',
      value: input.publicBaseUrl.trim().replace(/\/+$/, ''),
      desc: 'نشانی پایه عمومی سامانه برای تولید QR Code',
    });
  }
  if (input.capacityMode !== undefined) {
    entries.push({
      key: 'capacityMode',
      value: input.capacityMode,
      desc: 'نحوه محاسبه ظرفیت باقی‌مانده مساجد',
    });
  }
  if (input.enableApplicantPhoto !== undefined) {
    entries.push({
      key: 'enableApplicantPhoto',
      value: input.enableApplicantPhoto,
      desc: 'فعال بودن بارگذاری عکس برای معتکفین',
    });
  }
  if (input.certificateRequireAttendance !== undefined) {
    entries.push({
      key: 'certificateRequireAttendance',
      value: input.certificateRequireAttendance,
      desc: 'نیاز به تأیید حضور واقعی برای صدور گواهی مدرسه',
    });
  }
  if (input.certificateOfficialText !== undefined) {
    entries.push({
      key: 'certificateOfficialText',
      value: input.certificateOfficialText.trim(),
      desc: 'متن رسمی گواهی حضور مدارس',
    });
  }

  for (const item of entries) {
    await db
      .insert(schema.systemSettings)
      .values({
        key: item.key,
        value: item.value,
        description: item.desc,
        updatedBy,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: schema.systemSettings.key,
        set: {
          value: item.value,
          updatedBy,
          updatedAt: new Date(),
        },
      });
  }

  return getSystemSettings();
}

export async function listPardisPhases(onlyActive = false) {
  const db = getDb();
  const rows = await db
    .select()
    .from(schema.pardisPhases)
    .orderBy(asc(schema.pardisPhases.sortOrder), asc(schema.pardisPhases.name));

  return onlyActive ? rows.filter((r) => r.isActive) : rows;
}

export async function createPardisPhase(input: { name: string; sortOrder?: number }) {
  const db = getDb();
  const name = input.name.trim();
  if (!name) throw new AppError('عنوان فاز نمی‌تواند خالی باشد.');

  const [created] = await db
    .insert(schema.pardisPhases)
    .values({
      name,
      sortOrder: input.sortOrder ?? 100,
      isActive: true,
    })
    .returning();
  return created;
}

export async function updatePardisPhase(
  id: string,
  input: { name?: string; sortOrder?: number; isActive?: boolean }
) {
  const db = getDb();
  const [updated] = await db
    .update(schema.pardisPhases)
    .set({
      ...(input.name !== undefined ? { name: input.name.trim() } : {}),
      ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
    })
    .where(eq(schema.pardisPhases.id, id))
    .returning();

  if (!updated) throw new AppError('فاز مورد نظر یافت نشد.', 404, 'NOT_FOUND');
  return updated;
}
