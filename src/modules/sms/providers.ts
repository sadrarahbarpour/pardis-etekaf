import crypto from 'node:crypto';

export interface SmsSendPayload {
  cycleId?: string | null;
  mosqueId?: string | null;
  recipientMobile: string;
  templateKey: string;
  messageBody: string;
}

export interface SmsSendResult {
  success: boolean;
  providerMessageId?: string;
  error?: string;
}

export interface SmsProvider {
  name: string;
  send(payload: SmsSendPayload): Promise<SmsSendResult>;
}

class SandboxSmsProvider implements SmsProvider {
  name = 'sandbox';

  async send(payload: SmsSendPayload): Promise<SmsSendResult> {
    const id = `sbx_${crypto.randomBytes(6).toString('hex')}`;
    if (process.env.NODE_ENV !== 'test') {
      console.info(`[SMS:${this.name}] -> ${payload.recipientMobile}: ${payload.messageBody}`);
    }
    return { success: true, providerMessageId: id };
  }
}

class KavenegarSmsProvider implements SmsProvider {
  name = 'kavenegar';

  async send(payload: SmsSendPayload): Promise<SmsSendResult> {
    const apiKey = process.env.SMS_API_KEY;
    const sender = process.env.SMS_SENDER_NUMBER;
    if (!apiKey) {
      return { success: false, error: 'کلید اتصال کاوه‌نگار در متغیرهای سرور تنظیم نشده است.' };
    }
    const url = new URL(`https://api.kavenegar.com/v1/${encodeURIComponent(apiKey)}/sms/send.json`);
    url.searchParams.set('receptor', payload.recipientMobile);
    url.searchParams.set('message', payload.messageBody);
    if (sender) url.searchParams.set('sender', sender);

    const res = await fetch(url.toString(), { method: 'POST' });
    if (!res.ok) {
      return { success: false, error: `خطای سرویس کاوه‌نگار (${res.status})` };
    }
    const json = (await res.json()) as { entries?: Array<{ messageid?: number }> };
    return {
      success: true,
      providerMessageId: String(json.entries?.[0]?.messageid ?? ''),
    };
  }
}

class MelipayamakSmsProvider implements SmsProvider {
  name = 'melipayamak';

  async send(payload: SmsSendPayload): Promise<SmsSendResult> {
    const apiKey = process.env.SMS_API_KEY;
    const sender = process.env.SMS_SENDER_NUMBER;
    const endpoint =
      process.env.SMS_PROVIDER_URL || 'https://console.melipayamak.com/api/send/simple';
    if (!apiKey || !sender) {
      return {
        success: false,
        error: 'کلید یا سرشماره ملی‌پیامک در متغیرهای سرور تنظیم نشده است.',
      };
    }

    const res = await fetch(`${endpoint.replace(/\/+$/, '')}/${encodeURIComponent(apiKey)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: sender,
        to: payload.recipientMobile,
        text: payload.messageBody,
      }),
    });
    if (!res.ok) {
      return { success: false, error: `خطای سرویس ملی‌پیامک (${res.status})` };
    }
    const json = (await res.json()) as { recId?: number | string };
    return { success: true, providerMessageId: String(json.recId ?? '') };
  }
}

class GenericHttpSmsProvider implements SmsProvider {
  name = 'generic_http';

  async send(payload: SmsSendPayload): Promise<SmsSendResult> {
    const endpoint = process.env.SMS_PROVIDER_URL;
    const apiKey = process.env.SMS_API_KEY;
    const sender = process.env.SMS_SENDER_NUMBER;
    if (!endpoint || !apiKey) {
      return { success: false, error: 'نشانی یا کلید وب‌سرویس پیامک در سرور تنظیم نشده است.' };
    }

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        sender,
        to: payload.recipientMobile,
        message: payload.messageBody,
      }),
    });
    if (!res.ok) {
      return { success: false, error: `خطای سرویس پیامکی (${res.status})` };
    }
    return { success: true, providerMessageId: `http_${Date.now()}` };
  }
}

export function getSmsProvider(): SmsProvider {
  const mode = (process.env.SMS_PROVIDER || 'sandbox').toLowerCase();
  switch (mode) {
    case 'kavenegar':
      return new KavenegarSmsProvider();
    case 'melipayamak':
      return new MelipayamakSmsProvider();
    case 'generic_http':
      return new GenericHttpSmsProvider();
    default:
      return new SandboxSmsProvider();
  }
}
