export type ClientStatus = 'active' | 'paused' | 'stopped';
export type DeliveryStatus = 'pending' | 'delivered' | 'missed';
export type PaymentMethod = 'cash' | 'mobile_money';
export type ReminderChannel = 'whatsapp' | 'sms';
export type BillPaymentStatus = 'paid' | 'partial' | 'pending';

export interface Database {
  public: {
    Tables: {
      settings: {
        Row: {
          id: number;
          shop_name: string;
          owner_phone: string | null;
          price_per_litre: number;
          reminder_template: string;
          updated_at: string;
        };
        Insert: {
          id?: number;
          shop_name?: string;
          owner_phone?: string | null;
          price_per_litre?: number;
          reminder_template?: string;
          updated_at?: string;
        };
        Update: {
          id?: number;
          shop_name?: string;
          owner_phone?: string | null;
          price_per_litre?: number;
          reminder_template?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      areas: {
        Row: {
          id: number;
          name: string;
        };
        Insert: {
          id?: never;
          name: string;
        };
        Update: {
          id?: never;
          name?: string;
        };
        Relationships: [];
      };
      clients: {
        Row: {
          id: number;
          full_name: string;
          phone: string;
          area_id: number | null;
          address_note: string | null;
          litres_per_day: number;
          start_date: string;
          status: ClientStatus;
          created_at: string;
        };
        Insert: {
          id?: never;
          full_name: string;
          phone: string;
          area_id?: number | null;
          address_note?: string | null;
          litres_per_day: number;
          start_date?: string;
          status?: ClientStatus;
          created_at?: string;
        };
        Update: {
          id?: never;
          full_name?: string;
          phone?: string;
          area_id?: number | null;
          address_note?: string | null;
          litres_per_day?: number;
          start_date?: string;
          status?: ClientStatus;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'clients_area_id_fkey';
            columns: ['area_id'];
            isOneToOne: false;
            referencedRelation: 'areas';
            referencedColumns: ['id'];
          },
        ];
      };
      deliveries: {
        Row: {
          id: number;
          client_id: number;
          delivery_date: string;
          litres: number;
          status: DeliveryStatus;
          price_per_litre: number;
        };
        Insert: {
          id?: never;
          client_id: number;
          delivery_date: string;
          litres: number;
          status?: DeliveryStatus;
          price_per_litre?: number;
        };
        Update: {
          id?: never;
          client_id?: number;
          delivery_date?: string;
          litres?: number;
          status?: DeliveryStatus;
          price_per_litre?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'deliveries_client_id_fkey';
            columns: ['client_id'];
            isOneToOne: false;
            referencedRelation: 'clients';
            referencedColumns: ['id'];
          },
        ];
      };
      suppliers: {
        Row: {
          id: number;
          full_name: string;
          phone: string | null;
          farm_name: string | null;
          active: boolean;
          created_at: string;
        };
        Insert: {
          id?: never;
          full_name: string;
          phone?: string | null;
          farm_name?: string | null;
          active?: boolean;
          created_at?: string;
        };
        Update: {
          id?: never;
          full_name?: string;
          phone?: string | null;
          farm_name?: string | null;
          active?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
      milk_purchases: {
        Row: {
          id: number;
          supplier_id: number;
          purchase_date: string;
          litres: number;
          price_per_litre: number;
          total_cost: number;
        };
        Insert: {
          id?: never;
          supplier_id: number;
          purchase_date?: string;
          litres: number;
          price_per_litre: number;
        };
        Update: {
          id?: never;
          supplier_id?: number;
          purchase_date?: string;
          litres?: number;
          price_per_litre?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'milk_purchases_supplier_id_fkey';
            columns: ['supplier_id'];
            isOneToOne: false;
            referencedRelation: 'suppliers';
            referencedColumns: ['id'];
          },
        ];
      };
      client_payments: {
        Row: {
          id: number;
          client_id: number;
          bill_month: string;
          amount: number;
          paid_on: string;
          method: PaymentMethod;
          note: string | null;
        };
        Insert: {
          id?: never;
          client_id: number;
          bill_month: string;
          amount: number;
          paid_on?: string;
          method?: PaymentMethod;
          note?: string | null;
        };
        Update: {
          id?: never;
          client_id?: number;
          bill_month?: string;
          amount?: number;
          paid_on?: string;
          method?: PaymentMethod;
          note?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'client_payments_client_id_fkey';
            columns: ['client_id'];
            isOneToOne: false;
            referencedRelation: 'clients';
            referencedColumns: ['id'];
          },
        ];
      };
      supplier_payments: {
        Row: {
          id: number;
          supplier_id: number;
          amount: number;
          paid_on: string;
          method: PaymentMethod;
          note: string | null;
        };
        Insert: {
          id?: never;
          supplier_id: number;
          amount: number;
          paid_on?: string;
          method?: PaymentMethod;
          note?: string | null;
        };
        Update: {
          id?: never;
          supplier_id?: number;
          amount?: number;
          paid_on?: string;
          method?: PaymentMethod;
          note?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'supplier_payments_supplier_id_fkey';
            columns: ['supplier_id'];
            isOneToOne: false;
            referencedRelation: 'suppliers';
            referencedColumns: ['id'];
          },
        ];
      };
      reminders_log: {
        Row: {
          id: number;
          client_id: number;
          bill_month: string;
          channel: ReminderChannel;
          message: string;
          sent_at: string;
        };
        Insert: {
          id?: never;
          client_id: number;
          bill_month: string;
          channel: ReminderChannel;
          message: string;
          sent_at?: string;
        };
        Update: {
          id?: never;
          client_id?: number;
          bill_month?: string;
          channel?: ReminderChannel;
          message?: string;
          sent_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'reminders_log_client_id_fkey';
            columns: ['client_id'];
            isOneToOne: false;
            referencedRelation: 'clients';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: {
      v_client_monthly_bills: {
        Row: {
          client_id: number;
          bill_month: string;
          litres: number;
          amount_billed: number;
          amount_paid: number;
          balance: number;
          payment_status: BillPaymentStatus;
        };
        Relationships: [];
      };
      v_supplier_balances: {
        Row: {
          supplier_id: number;
          full_name: string;
          total_litres: number;
          total_purchased: number;
          total_paid: number;
          amount_owed: number;
        };
        Relationships: [];
      };
      v_supplier_monthly: {
        Row: {
          supplier_id: number;
          month: string;
          litres: number;
          cost: number;
        };
        Relationships: [];
      };
      v_daily_milk_balance: {
        Row: {
          day: string;
          litres_bought: number;
          purchase_cost: number;
          litres_delivered: number;
          sales: number;
          litres_leftover: number;
        };
        Relationships: [];
      };
      v_monthly_profit: {
        Row: {
          month: string;
          total_sales: number;
          supplier_cost: number;
          net_profit: number;
          litres_bought: number;
          litres_delivered: number;
          litres_leftover: number;
        };
        Relationships: [];
      };
      v_today_deliveries: {
        Row: {
          delivery_id: number;
          client_id: number;
          full_name: string;
          phone: string;
          area: string | null;
          address_note: string | null;
          litres: number;
          status: DeliveryStatus;
          price_per_litre: number;
        };
        Relationships: [];
      };
    };
    Functions: {
      generate_daily_deliveries: {
        Args: { p_date?: string };
        Returns: number;
      };
      build_reminder_message: {
        Args: { p_client_id: number; p_month: string };
        Returns: string;
      };
    };
    Enums: {
      client_status: ClientStatus;
      delivery_status: DeliveryStatus;
      payment_method: PaymentMethod;
      reminder_channel: ReminderChannel;
    };
    CompositeTypes: Record<string, never>;
  };
}
