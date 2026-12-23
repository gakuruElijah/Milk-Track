import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { formatPhoneDisplay, formatRWF } from '../lib/format';
import { getErrorMessage } from '../lib/errors';
import { Icon } from './Icon';
import { useToast } from './Toast';
import type { MonthlyBillWithClient } from '../hooks/usePayments';

interface WhatsAppQueueModalProps {
  open: boolean;
  onClose: () => void;
  clients: MonthlyBillWithClient[];
  billMonth: string;
}

export function WhatsAppQueueModal({
  open,
  onClose,
  clients,
  billMonth,
}: WhatsAppQueueModalProps) {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [index, setIndex] = useState(0);
  const [message, setMessage] = useState('');
  const [loadingMsg, setLoadingMsg] = useState(false);
  const [sentIds, setSentIds] = useState<Set<number>>(new Set());

  const current = clients[index] ?? null;

  useEffect(() => {
    if (open) {
      setIndex(0);
      setSentIds(new Set());
    }
  }, [open]);

  useEffect(() => {
    if (!open || !current) return;
    let active = true;
    setLoadingMsg(true);
    setMessage('');

    supabase
      .rpc('build_reminder_message', {
        p_client_id: current.client_id,
        p_month: billMonth,
      })
      .then(({ data, error }) => {
        if (!active) return;
        setLoadingMsg(false);
        if (error) {
          showToast(getErrorMessage(error, 'Could not build reminder message.'), 'error');
          return;
        }
        setMessage(data ?? '');
      });

    return () => {
      active = false;
    };
  }, [open, current, billMonth, showToast]);

  if (!open || !current) return null;

  const isMarkedToday = current.remindedToday || sentIds.has(current.client_id);
  const isLast = index >= clients.length - 1;

  const handleOpenWhatsApp = async () => {
    if (!message) return;
    const digits = current.phone.replace(/\D/g, '');
    window.open(
      `https://wa.me/${digits}?text=${encodeURIComponent(message)}`,
      '_blank',
      'noopener,noreferrer',
    );

    try {
      const { error } = await supabase.from('reminders_log').insert({
        client_id: current.client_id,
        bill_month: billMonth,
        channel: 'whatsapp',
        message,
      });
      if (error) throw error;

      setSentIds((prev) => new Set(prev).add(current.client_id));
      void queryClient.invalidateQueries({ queryKey: ['payments-bills', billMonth] });
    } catch (err) {
      showToast(getErrorMessage(err, 'WhatsApp opened, but logging reminder failed.'), 'error');
    }
  };

  const handleNext = () => {
    if (isLast) {
      onClose();
    } else {
      setIndex((i) => i + 1);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-light-on-surface/50 flex items-end sm:items-center justify-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wa-queue-title"
    >
      <div className="w-full sm:max-w-lg bg-light-surface-container-lowest rounded-t-xl sm:rounded-xl p-gutter-xl flex flex-col gap-gutter-md shadow-xl">
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="font-label text-label-sm text-light-primary tabular-nums">
              Client {index + 1} of {clients.length}
            </span>
            <h2 id="wa-queue-title" className="font-headline text-headline-md text-light-on-surface">
              {current.full_name}
            </h2>
            <p className="font-mono text-mono-md text-light-on-surface-variant tabular-nums">
              {formatPhoneDisplay(current.phone)} · {formatRWF(current.balance)} owed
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

        {isMarkedToday && (
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-success-container text-on-success-container font-label text-label-sm self-start">
            <Icon name="check_circle" className="text-[16px]" />
            <span>Already reminded today</span>
          </div>
        )}

        <div className="bg-light-surface-container-low rounded-md p-gutter-md flex flex-col gap-1">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            Message
          </span>
          {loadingMsg ? (
            <div className="h-14 bg-light-surface-container rounded-sm animate-pulse" />
          ) : (
            <p className="font-body text-body-md text-light-on-surface">{message}</p>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm pt-2">
          <button
            type="button"
            disabled={loadingMsg || !message}
            onClick={() => void handleOpenWhatsApp()}
            className="min-h-12 px-4 py-3 rounded-md bg-success text-on-success font-label text-label-lg inline-flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <Icon name="chat" className="text-[20px]" />
            <span>Open WhatsApp</span>
          </button>
          <button
            type="button"
            onClick={handleNext}
            className="min-h-12 px-4 py-3 rounded-md bg-light-primary text-light-on-primary font-label text-label-lg inline-flex items-center justify-center gap-2"
          >
            <span>{isLast ? 'Done' : 'Next'}</span>
            <Icon name={isLast ? 'check' : 'arrow_forward'} className="text-[20px]" />
          </button>
        </div>
      </div>
    </div>
  );
}
