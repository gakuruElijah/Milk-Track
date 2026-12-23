import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useMonthlyBills, type MonthlyBillWithClient } from '../hooks/usePayments';
import { supabase } from '../lib/supabase';
import {
  formatDate,
  formatMonthLabel,
  formatRWF,
  isoToKigaliDate,
  lastCompletedMonthKigali,
  shiftMonth,
} from '../lib/format';
import { getErrorMessage } from '../lib/errors';
import { Icon } from '../components/Icon';
import { PaymentStatusBadge } from '../components/Badges';
import { RecordClientPaymentModal } from '../components/RecordClientPaymentModal';
import { WhatsAppQueueModal } from '../components/WhatsAppQueueModal';
import { useToast } from '../components/Toast';
import type { BillPaymentStatus } from '../types/database';

type TabKey = 'all' | BillPaymentStatus;

export function PaymentsPage() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [billMonth, setBillMonth] = useState(lastCompletedMonthKigali());
  const [activeTab, setActiveTab] = useState<TabKey>('pending');
  const [payingBill, setPayingBill] = useState<MonthlyBillWithClient | null>(null);
  const [bulkConfirmOpen, setBulkConfirmOpen] = useState(false);
  const [bulkPreviewMsg, setBulkPreviewMsg] = useState<string>('');
  const [waQueueOpen, setWaQueueOpen] = useState(false);
  const [sendingSms, setSendingSms] = useState(false);

  const { data, isLoading, isError, error, refetch } = useMonthlyBills(billMonth);

  useEffect(() => {
    if (isError && error) {
      showToast(getErrorMessage(error, 'Failed to load monthly bills.'), 'error');
    }
  }, [isError, error, showToast]);

  const bills = data?.bills ?? [];
  const reminders = data?.reminders ?? [];
  const totals = data?.totals ?? { totalBilled: 0, totalCollected: 0, totalPending: 0 };

  const counts = useMemo(() => {
    let pending = 0;
    let partial = 0;
    let paid = 0;
    for (const b of bills) {
      if (b.payment_status === 'pending') pending++;
      else if (b.payment_status === 'partial') partial++;
      else paid++;
    }
    return { all: bills.length, pending, partial, paid };
  }, [bills]);

  const unpaidBills = useMemo(
    () => bills.filter((b) => Number(b.balance) > 0),
    [bills],
  );

  const filteredBills = useMemo(() => {
    if (activeTab === 'all') return bills;
    return bills.filter((b) => b.payment_status === activeTab);
  }, [bills, activeTab]);

  // Fetch preview message for the first unpaid client when bulk modal opens
  useEffect(() => {
    if (!bulkConfirmOpen || unpaidBills.length === 0) {
      setBulkPreviewMsg('');
      return;
    }
    let active = true;
    supabase
      .rpc('build_reminder_message', {
        p_client_id: unpaidBills[0].client_id,
        p_month: billMonth,
      })
      .then(({ data: msg }) => {
        if (active) setBulkPreviewMsg(msg ?? '');
      });
    return () => {
      active = false;
    };
  }, [bulkConfirmOpen, unpaidBills, billMonth]);

  const handleSingleWhatsApp = async (bill: MonthlyBillWithClient) => {
    if (Number(bill.balance) <= 0) return;
    try {
      const { data: msg, error: rpcErr } = await supabase.rpc('build_reminder_message', {
        p_client_id: bill.client_id,
        p_month: billMonth,
      });
      if (rpcErr) throw rpcErr;
      if (!msg) throw new Error('Could not build reminder message.');

      const digits = bill.phone.replace(/\D/g, '');
      window.open(
        `https://wa.me/${digits}?text=${encodeURIComponent(msg)}`,
        '_blank',
        'noopener,noreferrer',
      );

      const { error: logErr } = await supabase.from('reminders_log').insert({
        client_id: bill.client_id,
        bill_month: billMonth,
        channel: 'whatsapp',
        message: msg,
      });
      if (logErr) throw logErr;

      void queryClient.invalidateQueries({ queryKey: ['payments-bills', billMonth] });
      showToast(`WhatsApp opened for ${bill.full_name}.`, 'success');
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to send WhatsApp reminder.'), 'error');
    }
  };

  const handleSendSms = async (clientIds: number[]) => {
    if (clientIds.length === 0) return;
    setSendingSms(true);
    try {
      const { data: res, error: fnErr } = await supabase.functions.invoke('send-sms', {
        body: { client_ids: clientIds, bill_month: billMonth },
      });
      if (fnErr) throw fnErr;

      const results = (res as { results?: Array<{ ok: boolean; error?: string }> } | null)
        ?.results;
      const sentCount = results ? results.filter((r) => r.ok).length : clientIds.length;
      const failedCount = results ? results.filter((r) => !r.ok).length : 0;

      void queryClient.invalidateQueries({ queryKey: ['payments-bills', billMonth] });
      if (failedCount > 0) {
        showToast(`Sent ${sentCount} SMS; ${failedCount} failed.`, 'info');
      } else {
        showToast(`Sent ${sentCount} SMS reminder${sentCount === 1 ? '' : 's'}.`, 'success');
      }
      setBulkConfirmOpen(false);
    } catch (err) {
      showToast(
        getErrorMessage(err, 'SMS service is not configured yet (Phase 7).'),
        'error',
      );
    } finally {
      setSendingSms(false);
    }
  };

  const tabs: Array<{ key: TabKey; label: string; count: number }> = [
    { key: 'all', label: 'All', count: counts.all },
    { key: 'pending', label: 'Pending', count: counts.pending },
    { key: 'partial', label: 'Partial', count: counts.partial },
    { key: 'paid', label: 'Paid', count: counts.paid },
  ];

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Month Selector & Bulk CTA */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-md">
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg sm:rounded-full px-2 py-1 flex items-center justify-between sm:justify-start gap-1">
          <button
            type="button"
            aria-label="Previous month"
            onClick={() => setBillMonth((m) => shiftMonth(m, -1))}
            className="w-11 h-11 rounded-full hover:bg-light-surface-container-low inline-flex items-center justify-center"
          >
            <Icon name="chevron_left" className="text-[22px]" />
          </button>
          <span className="font-headline sm:font-label text-title-md sm:text-label-lg text-light-on-surface px-3">
            {formatMonthLabel(billMonth)}
          </span>
          <button
            type="button"
            aria-label="Next month"
            onClick={() => setBillMonth((m) => shiftMonth(m, 1))}
            className="w-11 h-11 rounded-full hover:bg-light-surface-container-low inline-flex items-center justify-center"
          >
            <Icon name="chevron_right" className="text-[22px]" />
          </button>
        </div>

        <button
          type="button"
          disabled={unpaidBills.length === 0}
          onClick={() => setBulkConfirmOpen(true)}
          className="min-h-12 sm:min-h-11 px-5 py-2.5 rounded-md bg-light-primary text-light-on-primary font-label text-label-lg inline-flex items-center justify-center gap-2 disabled:opacity-50"
        >
          <Icon name="send" className="text-[20px]" />
          <span>Send reminders to unpaid clients</span>
        </button>
      </div>

      {/* 3 Summary Cards */}
      <section aria-label="Monthly billing summary" className="grid grid-cols-3 gap-gutter-sm lg:gap-gutter-lg">
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-md lg:p-gutter-lg">
          <span className="font-label text-label-sm lg:text-label-md text-light-on-surface-variant block">
            Total billed
          </span>
          <span className="font-headline text-title-md lg:text-display-lg-mobile text-light-on-surface tabular-nums mt-1 block">
            {formatRWF(totals.totalBilled)}
          </span>
        </div>
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-md lg:p-gutter-lg">
          <span className="font-label text-label-sm lg:text-label-md text-light-on-surface-variant block">
            Collected
          </span>
          <span className="font-headline text-title-md lg:text-display-lg-mobile text-success tabular-nums mt-1 block">
            {formatRWF(totals.totalCollected)}
          </span>
        </div>
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-md lg:p-gutter-lg">
          <span className="font-label text-label-sm lg:text-label-md text-light-on-surface-variant block">
            Pending
          </span>
          <span className="font-headline text-title-md lg:text-display-lg-mobile text-warning tabular-nums mt-1 block">
            {formatRWF(totals.totalPending)}
          </span>
        </div>
      </section>

      {/* Status Tabs */}
      <div
        className="flex items-center gap-gutter-xs overflow-x-auto pb-1 sm:pb-0"
        role="tablist"
        aria-label="Filter bills by payment status"
      >
        {tabs.map((tab) => {
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.key)}
              className={`min-h-11 px-4 py-2 rounded-full font-label text-label-md shrink-0 tabular-nums transition-colors duration-state-change ${
                active
                  ? 'bg-light-primary text-light-on-primary'
                  : 'bg-light-surface-container-lowest text-light-on-surface-variant border border-light-outline-variant hover:bg-light-surface-container-low'
              }`}
            >
              {tab.label} ({tab.count})
            </button>
          );
        })}
      </div>

      {/* Bills List */}
      {isLoading ? (
        <div className="flex flex-col gap-gutter-sm animate-pulse">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-24 bg-light-surface-container-lowest border border-light-outline-variant rounded-lg"
            />
          ))}
        </div>
      ) : isError ? (
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-xl text-center flex flex-col items-center gap-gutter-sm">
          <Icon name="error" className="text-[32px] text-light-error" />
          <p className="font-body text-body-lg text-light-on-surface">
            Could not load bills for {formatMonthLabel(billMonth)}.
          </p>
          <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
            {getErrorMessage(error, 'Check your Supabase connection and permissions.')}
          </p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="min-h-11 px-4 py-2 rounded-md bg-light-primary text-light-on-primary font-label text-label-md"
          >
            Try again
          </button>
        </section>
      ) : filteredBills.length === 0 ? (
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-xl text-center flex flex-col items-center gap-gutter-sm">
          <Icon name="receipt_long" className="text-[36px] text-light-on-surface-variant" />
          <p className="font-title text-title-md text-light-on-surface">
            No {activeTab === 'all' ? '' : `${activeTab} `}bills for {formatMonthLabel(billMonth)}
          </p>
        </section>
      ) : (
        <>
          {/* Mobile & Tablet Cards (< 1024px) */}
          <section className="grid grid-cols-1 md:grid-cols-2 gap-gutter-sm lg:hidden">
            {filteredBills.map((bill) => (
              <article
                key={bill.client_id}
                className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Link
                      to={`/clients/${bill.client_id}`}
                      className="font-title text-title-md text-light-on-surface hover:underline block truncate"
                    >
                      {bill.full_name}
                    </Link>
                    <p className="font-body text-body-md text-light-on-surface-variant tabular-nums">
                      {bill.litres} L · Billed {formatRWF(bill.amount_billed)}
                    </p>
                    {bill.lastReminder && (
                      <p className="font-body text-label-sm text-light-on-surface-variant mt-0.5">
                        Last reminded: {formatDate(isoToKigaliDate(bill.lastReminder.sent_at))} via{' '}
                        {bill.lastReminder.channel === 'whatsapp' ? 'WhatsApp' : 'SMS'}
                      </p>
                    )}
                  </div>
                  <div className="text-right shrink-0 flex flex-col items-end gap-1">
                    <span
                      className={`font-headline text-title-md tabular-nums ${
                        bill.balance > 0 ? 'text-warning' : 'text-success'
                      }`}
                    >
                      {formatRWF(Math.max(0, bill.balance))}
                    </span>
                    <PaymentStatusBadge status={bill.payment_status} />
                  </div>
                </div>

                {Number(bill.balance) > 0 && (
                  <div className="grid grid-cols-3 gap-gutter-xs pt-2 border-t border-light-outline-variant">
                    <button
                      type="button"
                      onClick={() => setPayingBill(bill)}
                      className="min-h-11 px-2 py-2 rounded-md bg-light-primary-container text-light-on-primary-container font-label text-label-sm"
                    >
                      Record pay
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleSingleWhatsApp(bill)}
                      className="min-h-11 px-2 py-2 rounded-md bg-success-container text-on-success-container font-label text-label-sm"
                    >
                      WhatsApp
                    </button>
                    <button
                      type="button"
                      disabled={sendingSms}
                      onClick={() => void handleSendSms([bill.client_id])}
                      className="min-h-11 px-2 py-2 rounded-md bg-light-surface-container-low text-light-on-surface font-label text-label-sm disabled:opacity-60"
                    >
                      SMS
                    </button>
                  </div>
                )}
              </article>
            ))}
          </section>

          {/* Desktop Table (1024px+) */}
          <section className="hidden lg:block bg-light-surface-container-lowest border border-light-outline-variant rounded-lg overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-light-surface-container-low border-b border-light-outline-variant font-label text-label-md text-light-on-surface-variant">
                  <th className="py-3 px-4">Client</th>
                  <th className="py-3 px-4">Litres</th>
                  <th className="py-3 px-4">Billed</th>
                  <th className="py-3 px-4">Balance</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant font-body text-body-md">
                {filteredBills.map((bill) => (
                  <tr key={bill.client_id} className="hover:bg-light-surface-container-low/50">
                    <td className="py-3.5 px-4">
                      <Link
                        to={`/clients/${bill.client_id}`}
                        className="font-title text-title-md text-light-on-surface hover:text-light-primary"
                      >
                        {bill.full_name}
                      </Link>
                      {bill.lastReminder ? (
                        <p className="font-body text-label-sm text-light-on-surface-variant">
                          Last reminded:{' '}
                          {formatDate(isoToKigaliDate(bill.lastReminder.sent_at))} via{' '}
                          {bill.lastReminder.channel === 'whatsapp' ? 'WhatsApp' : 'SMS'}
                        </p>
                      ) : bill.amount_paid > 0 ? (
                        <p className="font-body text-label-sm text-light-on-surface-variant tabular-nums">
                          Paid {formatRWF(bill.amount_paid)}
                        </p>
                      ) : null}
                    </td>
                    <td className="py-3.5 px-4 tabular-nums">{bill.litres} L</td>
                    <td className="py-3.5 px-4 tabular-nums">{formatRWF(bill.amount_billed)}</td>
                    <td
                      className={`py-3.5 px-4 font-headline text-title-md tabular-nums ${
                        bill.balance > 0 ? 'text-on-warning-container' : 'text-success'
                      }`}
                    >
                      {formatRWF(Math.max(0, bill.balance))}
                    </td>
                    <td className="py-3.5 px-4">
                      <PaymentStatusBadge status={bill.payment_status} />
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      {Number(bill.balance) > 0 ? (
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setPayingBill(bill)}
                            className="min-h-10 px-3 py-1.5 rounded-md bg-light-primary-container text-light-on-primary-container font-label text-label-sm"
                          >
                            Record payment
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleSingleWhatsApp(bill)}
                            className="min-h-10 px-3 py-1.5 rounded-md bg-success-container text-on-success-container font-label text-label-sm"
                          >
                            WhatsApp
                          </button>
                          <button
                            type="button"
                            disabled={sendingSms}
                            onClick={() => void handleSendSms([bill.client_id])}
                            className="min-h-10 px-3 py-1.5 rounded-md bg-light-surface-container-low text-light-on-surface font-label text-label-sm disabled:opacity-60"
                          >
                            SMS
                          </button>
                        </div>
                      ) : (
                        <Link
                          to={`/clients/${bill.client_id}`}
                          className="font-label text-label-md text-light-primary hover:underline"
                        >
                          View details
                        </Link>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </>
      )}

      {/* Reminder History */}
      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-sm">
        <h2 className="font-title text-title-md text-light-on-surface">
          Reminder message history
        </h2>
        {reminders.length === 0 ? (
          <p className="font-body text-body-md text-light-on-surface-variant py-2">
            No reminders sent for {formatMonthLabel(billMonth)} yet.
          </p>
        ) : (
          <div className="divide-y divide-light-outline-variant">
            {reminders.slice(0, 15).map((r) => (
              <div key={r.id} className="py-2.5 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-label text-label-md text-light-on-surface">
                    {r.clientName} · {r.channel === 'whatsapp' ? 'WhatsApp' : 'SMS'}
                  </p>
                  <p className="font-body text-label-sm text-light-on-surface-variant truncate">
                    {r.message}
                  </p>
                </div>
                <span className="font-label text-label-sm text-light-on-surface-variant shrink-0">
                  {formatDate(isoToKigaliDate(r.sent_at))}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Bulk Confirmation Modal */}
      {bulkConfirmOpen && (
        <div
          className="fixed inset-0 z-50 bg-light-on-surface/50 flex items-end sm:items-center justify-center sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="bulk-rem-title"
        >
          <div className="w-full sm:max-w-lg bg-light-surface-container-lowest rounded-t-xl sm:rounded-xl p-gutter-xl flex flex-col gap-gutter-md shadow-xl">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 id="bulk-rem-title" className="font-headline text-headline-md text-light-on-surface">
                  Send reminders to {unpaidBills.length} unpaid{' '}
                  {unpaidBills.length === 1 ? 'client' : 'clients'}
                </h2>
                <p className="font-body text-body-md text-light-on-surface-variant mt-0.5">
                  {counts.paid} paid {counts.paid === 1 ? 'client is' : 'clients are'} automatically excluded.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBulkConfirmOpen(false)}
                aria-label="Close"
                className="w-11 h-11 rounded-full hover:bg-light-surface-container-low inline-flex items-center justify-center"
              >
                <Icon name="close" className="text-[22px]" />
              </button>
            </div>

            {unpaidBills[0] && (
              <div className="bg-light-surface-container-low rounded-md p-gutter-md flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Preview (1 of {unpaidBills.length} · {unpaidBills[0].full_name})
                </span>
                <p className="font-body text-body-md text-light-on-surface">
                  {bulkPreviewMsg || 'Loading preview...'}
                </p>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
              <button
                type="button"
                onClick={() => {
                  setBulkConfirmOpen(false);
                  setWaQueueOpen(true);
                }}
                className="min-h-12 px-4 py-3 rounded-md bg-success text-on-success font-label text-label-lg inline-flex items-center justify-center gap-2"
              >
                <Icon name="chat" className="text-[20px]" />
                <span>WhatsApp (1 by 1)</span>
              </button>
              <button
                type="button"
                disabled={sendingSms}
                onClick={() => void handleSendSms(unpaidBills.map((b) => b.client_id))}
                className="min-h-12 px-4 py-3 rounded-md bg-light-primary text-light-on-primary font-label text-label-lg inline-flex items-center justify-center gap-2 disabled:opacity-60"
              >
                <Icon name="sms" className="text-[20px]" />
                <span>{sendingSms ? 'Sending...' : 'Send all via SMS'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <WhatsAppQueueModal
        open={waQueueOpen}
        onClose={() => setWaQueueOpen(false)}
        clients={unpaidBills}
        billMonth={billMonth}
      />

      {payingBill && (
        <RecordClientPaymentModal
          open={Boolean(payingBill)}
          onClose={() => setPayingBill(null)}
          clientId={payingBill.client_id}
          clientName={payingBill.full_name}
          billMonth={billMonth}
          suggestedAmount={Math.max(0, payingBill.balance)}
        />
      )}
    </div>
  );
}
