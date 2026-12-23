import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { lastCompletedMonthKigali, todayKigali } from '../lib/format';
import type { Database, DeliveryStatus } from '../types/database';

export type TodayDeliveryRow = Database['public']['Views']['v_today_deliveries']['Row'];

export function useTodayDeliveries() {
  const { user } = useAuth();
  const today = todayKigali();

  return useQuery({
    queryKey: ['today-deliveries', today],
    enabled: Boolean(user),
    queryFn: async () => {
      const { data: initial, error: firstErr } = await supabase
        .from('v_today_deliveries')
        .select('*')
        .order('area', { ascending: true, nullsFirst: false })
        .order('full_name', { ascending: true });

      if (firstErr) throw firstErr;

      if (initial.length === 0) {
        const { error: rpcErr } = await supabase.rpc('generate_daily_deliveries');
        if (rpcErr) throw rpcErr;

        const { data: generated, error: secondErr } = await supabase
          .from('v_today_deliveries')
          .select('*')
          .order('area', { ascending: true, nullsFirst: false })
          .order('full_name', { ascending: true });

        if (secondErr) throw secondErr;
        return generated;
      }

      return initial;
    },
  });
}

export function useUpdateDelivery() {
  const queryClient = useQueryClient();
  const today = todayKigali();
  const queryKey = ['today-deliveries', today];

  return useMutation({
    mutationFn: async (params: {
      deliveryId: number;
      status?: DeliveryStatus;
      litres?: number;
    }) => {
      const patch: { status?: DeliveryStatus; litres?: number } = {};
      if (params.status !== undefined) patch.status = params.status;
      if (params.litres !== undefined) patch.litres = params.litres;

      const { error } = await supabase
        .from('deliveries')
        .update(patch)
        .eq('id', params.deliveryId);

      if (error) throw error;
    },
    onMutate: async (params) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<TodayDeliveryRow[]>(queryKey);

      if (previous) {
        queryClient.setQueryData<TodayDeliveryRow[]>(
          queryKey,
          previous.map((row) =>
            row.delivery_id === params.deliveryId
              ? {
                  ...row,
                  ...(params.status !== undefined ? { status: params.status } : {}),
                  ...(params.litres !== undefined ? { litres: params.litres } : {}),
                }
              : row,
          ),
        );
      }

      return { previous };
    },
    onError: (_err, _params, context) => {
      if (context?.previous) {
        queryClient.setQueryData(queryKey, context.previous);
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey });
      void queryClient.invalidateQueries({ queryKey: ['home-dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['client-deliveries'] });
      void queryClient.invalidateQueries({ queryKey: ['client-bills'] });
    },
  });
}

export function useHomeDashboard() {
  const { user } = useAuth();
  const today = todayKigali();
  const lastMonth = lastCompletedMonthKigali();

  return useQuery({
    queryKey: ['home-dashboard', today, lastMonth],
    enabled: Boolean(user),
    queryFn: async () => {
      const [
        deliveriesRes,
        dailyBalanceRes,
        activeClientsRes,
        billsRes,
        suppliersRes,
      ] = await Promise.all([
        supabase.from('v_today_deliveries').select('*'),
        supabase
          .from('v_daily_milk_balance')
          .select('*')
          .eq('day', today)
          .maybeSingle(),
        supabase
          .from('clients')
          .select('id, litres_per_day')
          .eq('status', 'active'),
        supabase
          .from('v_client_monthly_bills')
          .select('client_id, balance, payment_status')
          .eq('bill_month', lastMonth),
        supabase.from('v_supplier_balances').select('supplier_id, amount_owed'),
      ]);

      if (deliveriesRes.error) throw deliveriesRes.error;
      if (dailyBalanceRes.error) throw dailyBalanceRes.error;
      if (activeClientsRes.error) throw activeClientsRes.error;
      if (billsRes.error) throw billsRes.error;
      if (suppliersRes.error) throw suppliersRes.error;

      const deliveries = deliveriesRes.data;
      const servedCount = deliveries.filter(
        (d) => d.status === 'delivered' || d.status === 'missed',
      ).length;
      const deliveredLitresToday =
        dailyBalanceRes.data?.litres_delivered ??
        deliveries
          .filter((d) => d.status === 'delivered')
          .reduce((sum, d) => sum + Number(d.litres), 0);
      const boughtToday = dailyBalanceRes.data?.litres_bought ?? 0;
      const leftoverToday =
        dailyBalanceRes.data?.litres_leftover ?? boughtToday - deliveredLitresToday;

      const activeClientsCount = activeClientsRes.data.length;
      const litresForTomorrow = activeClientsRes.data.reduce(
        (sum, c) => sum + Number(c.litres_per_day),
        0,
      );

      const unpaidBills = billsRes.data.filter((b) => Number(b.balance) > 0);
      const unpaidBalance = unpaidBills.reduce((sum, b) => sum + Number(b.balance), 0);

      const suppliersCount = suppliersRes.data.length;
      const suppliersOwed = suppliersRes.data.reduce(
        (sum, s) => sum + Number(s.amount_owed),
        0,
      );

      return {
        today,
        lastMonth,
        totalDeliveries: deliveries.length,
        servedCount,
        activeClientsCount,
        litresForTomorrow,
        boughtToday,
        deliveredLitresToday,
        leftoverToday,
        unpaidBalance,
        unpaidCount: unpaidBills.length,
        suppliersOwed,
        suppliersCount,
      };
    },
  });
}
