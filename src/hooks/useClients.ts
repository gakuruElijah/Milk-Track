import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { lastCompletedMonthKigali } from '../lib/format';
import type { ClientStatus, Database } from '../types/database';

export type ClientRow = Database['public']['Tables']['clients']['Row'];
export type AreaRow = Database['public']['Tables']['areas']['Row'];
export type ClientBillRow = Database['public']['Views']['v_client_monthly_bills']['Row'];

export interface ClientWithDetails extends ClientRow {
  area: AreaRow | null;
  latestBill: ClientBillRow | null;
}

export function useAreas() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['areas'],
    enabled: Boolean(user),
    queryFn: async () => {
      const { data, error } = await supabase.from('areas').select('*').order('name');
      if (error) throw error;
      return data;
    },
  });
}

export function useCreateArea() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (name: string) => {
      const trimmed = name.trim();
      if (!trimmed) throw new Error('Area name cannot be empty.');
      const { data, error } = await supabase
        .from('areas')
        .insert({ name: trimmed })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['areas'] });
    },
  });
}

export function useClientsList() {
  const { user } = useAuth();
  const latestMonth = lastCompletedMonthKigali();

  return useQuery({
    queryKey: ['clients-list', latestMonth],
    enabled: Boolean(user),
    queryFn: async () => {
      const [clientsRes, areasRes, billsRes] = await Promise.all([
        supabase.from('clients').select('*').order('full_name'),
        supabase.from('areas').select('*'),
        supabase
          .from('v_client_monthly_bills')
          .select('*')
          .eq('bill_month', latestMonth),
      ]);

      if (clientsRes.error) throw clientsRes.error;
      if (areasRes.error) throw areasRes.error;
      if (billsRes.error) throw billsRes.error;

      const areaMap = new Map<number, AreaRow>(
        areasRes.data.map((area) => [area.id, area]),
      );
      const billMap = new Map<number, ClientBillRow>(
        billsRes.data.map((bill) => [bill.client_id, bill]),
      );

      const clients: ClientWithDetails[] = clientsRes.data.map((client) => ({
        ...client,
        area: client.area_id ? (areaMap.get(client.area_id) ?? null) : null,
        latestBill: billMap.get(client.id) ?? null,
      }));

      return { clients, latestMonth };
    },
  });
}

export function useClient(clientId: number | null) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['client', clientId],
    enabled: Boolean(user) && clientId !== null && Number.isFinite(clientId),
    queryFn: async () => {
      if (clientId === null) throw new Error('Invalid client ID');
      const [clientRes, areasRes] = await Promise.all([
        supabase.from('clients').select('*').eq('id', clientId).single(),
        supabase.from('areas').select('*'),
      ]);
      if (clientRes.error) throw clientRes.error;
      if (areasRes.error) throw areasRes.error;
      const area =
        clientRes.data.area_id !== null
          ? (areasRes.data.find((a) => a.id === clientRes.data.area_id) ?? null)
          : null;
      return { ...clientRes.data, area };
    },
  });
}

export function useClientMonthDeliveries(clientId: number | null, monthStart: string) {
  const { user } = useAuth();
  const [year, month] = monthStart.slice(0, 7).split('-').map(Number);
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const monthEnd = `${monthStart.slice(0, 7)}-${String(lastDay).padStart(2, '0')}`;

  return useQuery({
    queryKey: ['client-deliveries', clientId, monthStart],
    enabled: Boolean(user) && clientId !== null && Number.isFinite(clientId),
    queryFn: async () => {
      if (clientId === null) return [];
      const { data, error } = await supabase
        .from('deliveries')
        .select('*')
        .eq('client_id', clientId)
        .gte('delivery_date', monthStart)
        .lte('delivery_date', monthEnd)
        .order('delivery_date', { ascending: true });
      if (error) throw error;
      return data;
    },
  });
}

export function useClientBills(clientId: number | null) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['client-bills', clientId],
    enabled: Boolean(user) && clientId !== null && Number.isFinite(clientId),
    queryFn: async () => {
      if (clientId === null) return [];
      const { data, error } = await supabase
        .from('v_client_monthly_bills')
        .select('*')
        .eq('client_id', clientId)
        .order('bill_month', { ascending: false });
      if (error) throw error;
      return data;
    },
  });
}

export function useClientPayments(clientId: number | null) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['client-payments', clientId],
    enabled: Boolean(user) && clientId !== null && Number.isFinite(clientId),
    queryFn: async () => {
      if (clientId === null) return [];
      const { data, error } = await supabase
        .from('client_payments')
        .select('*')
        .eq('client_id', clientId)
        .order('paid_on', { ascending: false })
        .order('id', { ascending: false });
      if (error) throw error;
      return data;
    },
  });
}

export interface UpsertClientInput {
  id?: number;
  full_name: string;
  phone: string;
  area_id: number | null;
  address_note: string | null;
  litres_per_day: number;
  start_date: string;
  status: ClientStatus;
}

export function useUpsertClient() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: UpsertClientInput) => {
      const payload = {
        full_name: input.full_name.trim(),
        phone: input.phone,
        area_id: input.area_id,
        address_note: input.address_note?.trim() || null,
        litres_per_day: input.litres_per_day,
        start_date: input.start_date,
        status: input.status,
      };

      if (input.id !== undefined) {
        const { data, error } = await supabase
          .from('clients')
          .update(payload)
          .eq('id', input.id)
          .select()
          .single();
        if (error) throw error;
        return data;
      }

      const { data, error } = await supabase
        .from('clients')
        .insert(payload)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      void queryClient.invalidateQueries({ queryKey: ['clients-list'] });
      void queryClient.invalidateQueries({ queryKey: ['client', data.id] });
    },
  });
}
