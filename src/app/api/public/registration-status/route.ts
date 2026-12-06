import { jsonError, jsonOk } from '@/lib/http';
import { getRegistrationWindowStatus } from '@/modules/registrations/service';
import { getSystemSettings, listPardisPhases } from '@/modules/settings/service';

export async function GET() {
  try {
    const [windowStatus, phases, settings] = await Promise.all([
      getRegistrationWindowStatus(),
      listPardisPhases(true),
      getSystemSettings(),
    ]);
    return jsonOk({
      windowStatus: windowStatus.status,
      message: windowStatus.message,
      cycle: windowStatus.cycle,
      phases,
      settings: {
        systemTitle: settings.systemTitle,
        enableApplicantPhoto: settings.enableApplicantPhoto,
      },
    });
  } catch (err) {
    return jsonError(err);
  }
}
