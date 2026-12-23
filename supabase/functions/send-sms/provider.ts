export interface SendSmsPayload {
  to: string;
  message: string;
}

export interface SendSmsProviderResult {
  ok: boolean;
  providerMessageId?: string;
  error?: string;
}

/**
 * Sends a single SMS through Africa's Talking.
 * Swap this module to change SMS providers without touching index.ts.
 */
export async function sendSmsViaProvider(
  payload: SendSmsPayload,
): Promise<SendSmsProviderResult> {
  const username = Deno.env.get('AT_USERNAME')?.trim();
  const apiKey = Deno.env.get('AT_API_KEY')?.trim();
  const senderId = Deno.env.get('AT_SENDER_ID')?.trim();

  if (!username || !apiKey) {
    return {
      ok: false,
      error: 'Missing Africa\'s Talking secrets (AT_USERNAME / AT_API_KEY).',
    };
  }

  const endpoint =
    username === 'sandbox'
      ? 'https://api.sandbox.africastalking.com/version1/messaging'
      : 'https://api.africastalking.com/version1/messaging';

  const body = new URLSearchParams({
    username,
    to: payload.to,
    message: payload.message,
  });
  if (senderId) {
    body.set('from', senderId);
  }

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/x-www-form-urlencoded',
      apiKey,
    },
    body: body.toString(),
  });

  const text = await response.text();
  if (!response.ok) {
    return {
      ok: false,
      error: `Africa's Talking HTTP ${response.status}: ${text}`,
    };
  }

  try {
    const parsed = JSON.parse(text) as {
      SMSMessageData?: {
        Message?: string;
        Recipients?: Array<{
          status?: string;
          statusCode?: number;
          messageId?: string;
        }>;
      };
    };

    const recipient = parsed.SMSMessageData?.Recipients?.[0];
    if (!recipient) {
      return {
        ok: false,
        error: parsed.SMSMessageData?.Message ?? 'No recipient status returned.',
      };
    }

    const accepted =
      recipient.status === 'Success' ||
      recipient.status === 'Sent' ||
      recipient.statusCode === 100 ||
      recipient.statusCode === 101 ||
      recipient.statusCode === 102;

    if (!accepted) {
      return {
        ok: false,
        error: recipient.status ?? 'SMS rejected by provider.',
      };
    }

    return {
      ok: true,
      providerMessageId: recipient.messageId,
    };
  } catch {
    return {
      ok: false,
      error: `Unexpected provider response: ${text.slice(0, 160)}`,
    };
  }
}
