import { useQuery } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { isoToKigaliDate, todayKigali } from '../lib/format';
import type { Database } from '../types/database';

export type ClientBillRow = Database['public']['Views']['v_client_monthly_bills']['Row'];
export type ReminderLogRow = Database['public']['Tables']['reminders_log']['Row'];

export interface MonthlyBillWithClient extends ClientBillRow {
  full_name: string;
  phone: string;
  lastReminder: ReminderLogRow | null;
  remindedToday: boolean;
}

export function useMonthlyBills(billMonth: string) {
  const { user } = useAuth();
  const today = todayKigali();

  return useQuery({
    queryKey: ['payments-bills', billMonth],
    enabled: Boolean(user),
    queryFn: async () => {
      const [billsRes, clientsRes, remindersRes] = await Promise.all([
        supabase
          .from('v_client_monthly_bills')
          .select('*')
          .eq('bill_month', billMonth),
        supabase.from('clients').select('id, full_name, phone'),
        supabase
          .from('reminders_log')
          .select('*')
          .eq('bill_month', billMonth)
          .order('sent_at', { ascending: false }),
      ]);

      if (billsRes.error) throw billsRes.error;
      if (clientsRes.error) throw clientsRes.error;
      if (remindersRes.error) throw remindersRes.error;

      const clientMap = new Map(clientsRes.data.map((c) => [c.id, c]));
      const latestReminderMap = new Map<number, ReminderLogRow>();
      const remindedTodaySet = new Set<number>();

      for (const r of remindersRes.data) {
        if (!latestReminderMap.has(r.client_id)) {
          latestReminderMap.set(r.client_id, r);
        }
        if (isoToKigaliDate(r.sent_at) === today) {
          remindedTodaySet.add(r.client_id);
        }
      }

      const bills: MonthlyBillWithClient[] = billsRes.data
        .map((bill) => {
          const client = clientMap.get(bill.client_id);
          return {
            ...bill,
            full_name: client?.full_name ?? `Client #${bill.client_id}`,
            phone: client?.phone ?? '',
            lastReminder: latestReminderMap.get(bill.client_id) ?? null,
            remindedToday: remindedTodaySet.has(bill.client_id),
          };
        })
        .sort((a, b) => a.full_name.localeCompare(b.full_name));

      const totalBilled = bills.reduce((sum, b) => sum + Number(b.amount_billed), 0);
      const totalCollected = bills.reduce((sum, b) => sum + Number(b.amount_paid), 0);
      const totalPending = bills.reduce(
        (sum, b) => sum + Math.max(0, Number(b.balance)),
        0,
      );

      const reminders = remindersRes.data.map((r) => ({
        ...r,
        clientName: clientMap.get(r.client_id)?.full_name ?? `Client #${r.client_id}`,
      }));

      return {
        bills,
        reminders,
        totals: { totalBilled, totalCollected, totalPending },
      };
    },
  });
}
