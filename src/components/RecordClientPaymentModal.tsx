import { useEffect, useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { formatMonthLabel, formatRWF, todayKigali } from '../lib/format';
import { useToast } from './Toast';
import { Icon } from './Icon';
import { getErrorMessage } from '../lib/errors';
import type { PaymentMethod } from '../types/database';

interface RecordClientPaymentModalProps {
  open: boolean;
  onClose: () => void;
  clientId: number;
  clientName: string;
  billMonth: string;
  suggestedAmount?: number;
}

export function RecordClientPaymentModal({
  open,
  onClose,
  clientId,
  clientName,
  billMonth,
  suggestedAmount = 0,
}: RecordClientPaymentModalProps) {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [amount, setAmount] = useState('');
  const [paidOn, setPaidOn] = useState(todayKigali());
  const [method, setMethod] = useState<PaymentMethod>('mobile_money');
  const [note, setNote] = useState('');

  useEffect(() => {
    if (open) {
      setAmount(suggestedAmount > 0 ? String(Math.round(suggestedAmount)) : '');
      setPaidOn(todayKigali());
      setMethod('mobile_money');
      setNote('');
    }
  }, [open, suggestedAmount]);

  const mutation = useMutation({
    mutationFn: async () => {
      const numericAmount = Number(amount);
      if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
        throw new Error('Enter a valid payment amount greater than 0.');
      }

      const { error } = await supabase.from('client_payments').insert({
        client_id: clientId,
        bill_month: billMonth,
        amount: numericAmount,
        paid_on: paidOn,
        method,
        note: note.trim() || null,
      });

      if (error) throw error;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['client-bills', clientId] });
      void queryClient.invalidateQueries({ queryKey: ['client-payments', clientId] });
      void queryClient.invalidateQueries({ queryKey: ['clients-list'] });
      void queryClient.invalidateQueries({ queryKey: ['payments-bills'] });
      showToast('Payment recorded.', 'success');
      onClose();
    },
    onError: (err) => {
      showToast(getErrorMessage(err, 'Failed to record payment.'), 'error');
    },
  });

  if (!open) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    mutation.mutate();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-light-on-surface/50 flex items-end sm:items-center justify-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="record-payment-title"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full sm:max-w-md bg-light-surface-container-lowest rounded-t-xl sm:rounded-xl p-gutter-xl flex flex-col gap-gutter-md shadow-xl max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 id="record-payment-title" className="font-headline text-headline-md text-light-on-surface">
              Record payment
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant mt-0.5">
              {clientName} · {formatMonthLabel(billMonth)}
              {suggestedAmount > 0 ? ` (${formatRWF(suggestedAmount)} owed)` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-11 h-11 rounded-full hover:bg-light-surface-container-low inline-flex items-center justify-center shrink-0"
          >
            <Icon name="close" className="text-[22px]" />
          </button>
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="font-label text-label-md text-light-on-surface">Amount (RWF)</span>
          <input
            type="number"
            min="1"
            step="1"
            required
            inputMode="numeric"
            placeholder="e.g. 10000"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="min-h-12 px-4 py-3 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-headline text-title-lg tabular-nums focus:border-light-primary focus:ring-1 focus:ring-light-primary"
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="font-label text-label-md text-light-on-surface">Date paid</span>
          <input
            type="date"
            required
            value={paidOn}
            onChange={(e) => setPaidOn(e.target.value)}
            className="min-h-12 px-3 py-3 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary"
          />
        </label>

        <div className="flex flex-col gap-1.5">
          <span className="font-label text-label-md text-light-on-surface">Method</span>
          <div className="grid grid-cols-2 gap-gutter-sm" role="radiogroup" aria-label="Payment method">
            <button
              type="button"
              onClick={() => setMethod('mobile_money')}
              aria-pressed={method === 'mobile_money'}
              className={`min-h-12 rounded-md font-label text-label-md transition-colors duration-state-change ${
                method === 'mobile_money'
                  ? 'bg-light-primary text-light-on-primary'
                  : 'bg-light-surface-container-low text-light-on-surface-variant border border-light-outline-variant'
              }`}
            >
              Mobile Money
            </button>
            <button
              type="button"
              onClick={() => setMethod('cash')}
              aria-pressed={method === 'cash'}
              className={`min-h-12 rounded-md font-label text-label-md transition-colors duration-state-change ${
                method === 'cash'
                  ? 'bg-light-primary text-light-on-primary'
                  : 'bg-light-surface-container-low text-light-on-surface-variant border border-light-outline-variant'
              }`}
            >
              Cash
            </button>
          </div>
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="font-label text-label-md text-light-on-surface">Note (optional)</span>
          <input
            type="text"
            placeholder="e.g. MoMo ref 12345"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="min-h-12 px-4 py-3 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary"
          />
        </label>

        <div className="grid grid-cols-2 gap-gutter-sm pt-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-12 px-4 py-3 rounded-md bg-light-surface-container-lowest text-light-primary border border-light-outline-variant font-label text-label-lg"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={mutation.isPending}
            className="min-h-12 px-4 py-3 rounded-md bg-light-primary text-light-on-primary font-label text-label-lg disabled:opacity-60"
          >
            {mutation.isPending ? 'Saving...' : 'Save payment'}
          </button>
        </div>
      </form>
    </div>
  );
}
