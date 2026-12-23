import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { currentMonthKigali } from '../lib/format';
import type { Database, PaymentMethod } from '../types/database';

export type SupplierRow = Database['public']['Tables']['suppliers']['Row'];
export type SupplierBalanceRow = Database['public']['Views']['v_supplier_balances']['Row'];

export interface SupplierWithStats extends SupplierBalanceRow {
  phone: string | null;
  farm_name: string | null;
  active: boolean;
  month_litres: number;
}

export function useSuppliersList() {
  const { user } = useAuth();
  const month = currentMonthKigali();

  return useQuery({
    queryKey: ['suppliers-list', month],
    enabled: Boolean(user),
    queryFn: async () => {
      const [balancesRes, suppliersRes, monthlyRes] = await Promise.all([
        supabase.from('v_supplier_balances').select('*').order('full_name'),
        supabase.from('suppliers').select('*'),
        supabase.from('v_supplier_monthly').select('*').eq('month', month),
      ]);

      if (balancesRes.error) throw balancesRes.error;
      if (suppliersRes.error) throw suppliersRes.error;
      if (monthlyRes.error) throw monthlyRes.error;

      const supMap = new Map(suppliersRes.data.map((s) => [s.id, s]));
      const monthMap = new Map(monthlyRes.data.map((m) => [m.supplier_id, Number(m.litres)]));

      const suppliers: SupplierWithStats[] = balancesRes.data.map((b) => {
        const meta = supMap.get(b.supplier_id);
        return {
          ...b,
          phone: meta?.phone ?? null,
          farm_name: meta?.farm_name ?? null,
          active: meta?.active ?? true,
          month_litres: monthMap.get(b.supplier_id) ?? 0,
        };
      });

      const totalOwed = suppliers.reduce((sum, s) => sum + Number(s.amount_owed), 0);
      return { suppliers, totalOwed, month };
    },
  });
}

export function useSupplierDetails(supplierId: number | null) {
  const { user } = useAuth();
  const month = currentMonthKigali();

  return useQuery({
    queryKey: ['supplier-details', supplierId, month],
    enabled: Boolean(user) && supplierId !== null && Number.isFinite(supplierId),
    queryFn: async () => {
      if (supplierId === null) throw new Error('Invalid supplier ID');

      const [supplierRes, balanceRes, monthlyRes, purchasesRes, paymentsRes] =
        await Promise.all([
          supabase.from('suppliers').select('*').eq('id', supplierId).single(),
          supabase
            .from('v_supplier_balances')
            .select('*')
            .eq('supplier_id', supplierId)
            .single(),
          supabase
            .from('v_supplier_monthly')
            .select('*')
            .eq('supplier_id', supplierId)
            .eq('month', month)
            .maybeSingle(),
          supabase
            .from('milk_purchases')
            .select('*')
            .eq('supplier_id', supplierId)
            .order('purchase_date', { ascending: false })
            .order('id', { ascending: false }),
          supabase
            .from('supplier_payments')
            .select('*')
            .eq('supplier_id', supplierId)
            .order('paid_on', { ascending: false })
            .order('id', { ascending: false }),
        ]);

      if (supplierRes.error) throw supplierRes.error;
      if (balanceRes.error) throw balanceRes.error;
      if (monthlyRes.error) throw monthlyRes.error;
      if (purchasesRes.error) throw purchasesRes.error;
      if (paymentsRes.error) throw paymentsRes.error;

      return {
        supplier: supplierRes.data,
        balance: balanceRes.data,
        monthLitres: Number(monthlyRes.data?.litres ?? 0),
        month,
        purchases: purchasesRes.data,
        payments: paymentsRes.data,
      };
    },
  });
}

export function useCreateSupplier() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: {
      full_name: string;
      phone: string | null;
      farm_name: string | null;
    }) => {
      const { data, error } = await supabase
        .from('suppliers')
        .insert({
          full_name: input.full_name.trim(),
          phone: input.phone,
          farm_name: input.farm_name?.trim() || null,
        })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['suppliers-list'] });
      void queryClient.invalidateQueries({ queryKey: ['home-dashboard'] });
    },
  });
}

export function useCreateSupplierPayment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: {
      supplier_id: number;
      amount: number;
      paid_on: string;
      method: PaymentMethod;
      note: string | null;
    }) => {
      const { error } = await supabase.from('supplier_payments').insert(input);
      if (error) throw error;
    },
    onSuccess: (_data, vars) => {
      void queryClient.invalidateQueries({ queryKey: ['suppliers-list'] });
      void queryClient.invalidateQueries({
        queryKey: ['supplier-details', vars.supplier_id],
      });
      void queryClient.invalidateQueries({ queryKey: ['home-dashboard'] });
    },
  });
}

export function useCreateMilkPurchase() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: {
      supplier_id: number;
      purchase_date: string;
      litres: number;
      price_per_litre: number;
    }) => {
      const { data, error } = await supabase
        .from('milk_purchases')
        .insert(input)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      void queryClient.invalidateQueries({ queryKey: ['suppliers-list'] });
      void queryClient.invalidateQueries({
        queryKey: ['supplier-details', data.supplier_id],
      });
      void queryClient.invalidateQueries({ queryKey: ['home-dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['reports'] });
    },
  });
}
