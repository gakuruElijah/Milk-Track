import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';
import { sendSmsViaProvider } from './provider.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

interface RequestBody {
  client_ids?: unknown;
  bill_month?: unknown;
}

interface ClientSmsResult {
  client_id: number;
  ok: boolean;
  status: 'sent' | 'skipped' | 'failed';
  error?: string;
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json',
    },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  const authHeader = req.headers.get('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return jsonResponse({ error: 'Missing Authorization header' }, 401);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY');
  if (!supabaseUrl || !supabaseAnonKey) {
    return jsonResponse({ error: 'Supabase environment not configured' }, 500);
  }

  // Caller-scoped client: enforces RLS and verifies the owner's JWT.
  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    global: {
      headers: { Authorization: authHeader },
    },
  });

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return jsonResponse({ error: 'Unauthorized' }, 401);
  }

  let body: RequestBody;
  try {
    body = (await req.json()) as RequestBody;
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body' }, 400);
  }

  if (!Array.isArray(body.client_ids) || typeof body.bill_month !== 'string') {
    return jsonResponse(
      { error: 'Expected { client_ids: number[], bill_month: string }' },
      400,
    );
  }

  const clientIds = Array.from(
    new Set(
      body.client_ids.filter(
        (id): id is number => typeof id === 'number' && Number.isInteger(id) && id > 0,
      ),
    ),
  );

  if (clientIds.length === 0) {
    return jsonResponse({ error: 'client_ids must contain at least one valid ID' }, 400);
  }

  const billMonth = body.bill_month.slice(0, 10);
  if (!/^\d{4}-\d{2}-01$/.test(billMonth)) {
    return jsonResponse(
      { error: 'bill_month must be formatted as YYYY-MM-01' },
      400,
    );
  }

  const results: ClientSmsResult[] = [];

  for (const clientId of clientIds) {
    const [clientRes, billRes] = await Promise.all([
      supabase.from('clients').select('id, phone').eq('id', clientId).maybeSingle(),
      supabase
        .from('v_client_monthly_bills')
        .select('balance')
        .eq('client_id', clientId)
        .eq('bill_month', billMonth)
        .maybeSingle(),
    ]);

    if (clientRes.error || !clientRes.data) {
      results.push({
        client_id: clientId,
        ok: false,
        status: 'failed',
        error: clientRes.error?.message ?? 'Client not found',
      });
      continue;
    }

    if (billRes.error) {
      results.push({
        client_id: clientId,
        ok: false,
        status: 'failed',
        error: billRes.error.message,
      });
      continue;
    }

    const balance = Number(billRes.data?.balance ?? 0);
    if (balance <= 0) {
      results.push({
        client_id: clientId,
        ok: false,
        status: 'skipped',
        error: 'Client has zero balance for this month',
      });
      continue;
    }

    const { data: message, error: msgError } = await supabase.rpc(
      'build_reminder_message',
      {
        p_client_id: clientId,
        p_month: billMonth,
      },
    );

    if (msgError || !message) {
      results.push({
        client_id: clientId,
        ok: false,
        status: 'failed',
        error: msgError?.message ?? 'Failed to build reminder message',
      });
      continue;
    }

    const sendRes = await sendSmsViaProvider({
      to: clientRes.data.phone,
      message,
    });

    if (!sendRes.ok) {
      results.push({
        client_id: clientId,
        ok: false,
        status: 'failed',
        error: sendRes.error ?? 'SMS sending failed',
      });
      continue;
    }

    const { error: logError } = await supabase.from('reminders_log').insert({
      client_id: clientId,
      bill_month: billMonth,
      channel: 'sms',
      message,
    });

    if (logError) {
      results.push({
        client_id: clientId,
        ok: true,
        status: 'sent',
        error: `SMS sent, but failed to log: ${logError.message}`,
      });
      continue;
    }

    results.push({
      client_id: clientId,
      ok: true,
      status: 'sent',
    });
  }

  return jsonResponse({ results });
});
