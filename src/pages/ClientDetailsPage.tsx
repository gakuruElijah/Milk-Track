import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  useClient,
  useClientBills,
  useClientMonthDeliveries,
  useClientPayments,
} from '../hooks/useClients';
import { supabase } from '../lib/supabase';
import {
  currentMonthKigali,
  formatDate,
  formatMonthLabel,
  formatPhoneDisplay,
  formatRWF,
  lastCompletedMonthKigali,
} from '../lib/format';
import { Icon } from '../components/Icon';
import { ClientStatusBadge, PaymentStatusBadge } from '../components/Badges';
import { ClientForm } from '../components/ClientForm';
import { RecordClientPaymentModal } from '../components/RecordClientPaymentModal';
import { useToast } from '../components/Toast';
import { getErrorMessage } from '../lib/errors';

export function ClientDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const clientId = id && /^\d+$/.test(id) ? Number(id) : null;
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const currentMonth = currentMonthKigali();
  const prevMonth = lastCompletedMonthKigali();
  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [sendingWhatsApp, setSendingWhatsApp] = useState(false);
  const [sendingSms, setSendingSms] = useState(false);

  const clientQuery = useClient(clientId);
  const deliveriesQuery = useClientMonthDeliveries(clientId, selectedMonth);
  const billsQuery = useClientBills(clientId);
  const paymentsQuery = useClientPayments(clientId);

  useEffect(() => {
    if (clientQuery.isError) {
      showToast(
        getErrorMessage(clientQuery.error, 'Failed to load client details.'),
        'error',
      );
    }
  }, [clientQuery.isError, clientQuery.error, showToast]);

  const client = clientQuery.data;
  const deliveries = deliveriesQuery.data ?? [];
  const bills = billsQuery.data ?? [];
  const payments = paymentsQuery.data ?? [];

  const monthOptions = useMemo(() => {
    const set = new Set<string>([currentMonth, prevMonth]);
    for (const bill of bills) {
      set.add(bill.bill_month);
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [bills, currentMonth, prevMonth]);

  const selectedBill = useMemo(
    () => bills.find((b) => b.bill_month === selectedMonth) ?? null,
    [bills, selectedMonth],
  );

  const deliveredDaysCount = useMemo(
    () => deliveries.filter((d) => d.status === 'delivered').length,
    [deliveries],
  );

  const calendarDays = useMemo(() => {
    const [year, month] = selectedMonth.slice(0, 7).split('-').map(Number);
    const totalDays = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const firstWeekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay(); // 0=Sun..6=Sat
    const leadingBlanks = (firstWeekday + 6) % 7; // Monday-first

    const byDate = new Map(deliveries.map((d) => [d.delivery_date, d]));
    const cells: Array<{
      day: number | null;
      dateStr?: string;
      status?: 'delivered' | 'missed' | 'pending';
      litres?: number;
    }> = [];

    for (let i = 0; i < leadingBlanks; i++) {
      cells.push({ day: null });
    }
    for (let d = 1; d <= totalDays; d++) {
      const dateStr = `${selectedMonth.slice(0, 7)}-${String(d).padStart(2, '0')}`;
      const row = byDate.get(dateStr);
      cells.push({
        day: d,
        dateStr,
        status: row?.status,
        litres: row?.litres,
      });
    }
    return cells;
  }, [selectedMonth, deliveries]);

  const handleWhatsAppReminder = async () => {
    if (!client || clientId === null) return;
    const digits = client.phone.replace(/\D/g, '');
    const billForReminder =
      (selectedBill && selectedBill.balance > 0 ? selectedBill : null) ??
      bills.find((b) => b.balance > 0) ??
      null;

    if (!billForReminder) {
      window.open(`https://wa.me/${digits}`, '_blank', 'noopener,noreferrer');
      return;
    }

    setSendingWhatsApp(true);
    try {
      const { data: msg, error: rpcError } = await supabase.rpc('build_reminder_message', {
        p_client_id: clientId,
        p_month: billForReminder.bill_month,
      });
      if (rpcError) throw rpcError;
      if (!msg) throw new Error('Could not build reminder message.');

      window.open(
        `https://wa.me/${digits}?text=${encodeURIComponent(msg)}`,
        '_blank',
        'noopener,noreferrer',
      );

      const { error: logError } = await supabase.from('reminders_log').insert({
        client_id: clientId,
        bill_month: billForReminder.bill_month,
        channel: 'whatsapp',
        message: msg,
      });
      if (logError) throw logError;

      void queryClient.invalidateQueries({ queryKey: ['reminders-log'] });
      showToast('WhatsApp opened and reminder logged.', 'success');
    } catch (err) {
      showToast(
        getErrorMessage(err, 'Failed to prepare WhatsApp reminder.'),
        'error',
      );
    } finally {
      setSendingWhatsApp(false);
    }
  };

  const handleSmsClick = async () => {
    if (!client || clientId === null) return;
    const billForReminder =
      (selectedBill && selectedBill.balance > 0 ? selectedBill : null) ??
      bills.find((b) => b.balance > 0) ??
      null;

    if (!billForReminder) {
      showToast('This client has no unpaid balance to remind.', 'info');
      return;
    }

    setSendingSms(true);
    try {
      const { error: fnErr } = await supabase.functions.invoke('send-sms', {
        body: { client_ids: [clientId], bill_month: billForReminder.bill_month },
      });
      if (fnErr) throw fnErr;
      void queryClient.invalidateQueries({ queryKey: ['payments-bills'] });
      showToast('SMS reminder sent.', 'success');
    } catch (err) {
      showToast(
        getErrorMessage(err, 'SMS service is not configured yet (Phase 7).'),
        'error',
      );
    } finally {
      setSendingSms(false);
    }
  };

  if (clientQuery.isLoading) {
    return (
      <div className="flex flex-col gap-gutter-lg animate-pulse">
        <div className="h-10 w-48 bg-light-surface-container rounded-md" />
        <div className="h-44 bg-light-surface-container-lowest border border-light-outline-variant rounded-lg" />
        <div className="h-64 bg-light-surface-container-lowest border border-light-outline-variant rounded-lg" />
      </div>
    );
  }

  if (clientQuery.isError || !client) {
    return (
      <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-xl text-center flex flex-col items-center gap-gutter-md">
        <Icon name="person_off" className="text-[40px] text-light-on-surface-variant" />
        <p className="font-headline text-headline-md text-light-on-surface">Client not found</p>
        <Link
          to="/clients"
          className="min-h-11 px-5 py-2.5 rounded-md bg-light-primary text-light-on-primary font-label text-label-md inline-flex items-center"
        >
          Back to clients
        </Link>
      </div>
    );
  }

  const billedAmount = selectedBill?.amount_billed ?? 0;
  const paidAmount = selectedBill?.amount_paid ?? 0;
  const balanceAmount = selectedBill?.balance ?? 0;
  const totalLitres = selectedBill?.litres ?? 0;

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Contextual Sub-header */}
      <div className="flex items-center justify-between gap-gutter-sm">
        <div className="flex items-center gap-gutter-sm min-w-0">
          <Link
            to="/clients"
            aria-label="Back to clients"
            className="w-11 h-11 rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low inline-flex items-center justify-center shrink-0"
          >
            <Icon name="arrow_back" className="text-[22px]" />
          </Link>
          <div className="min-w-0">
            <h2 className="font-headline text-headline-md text-light-on-surface truncate">
              {client.full_name}
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Started {formatDate(client.start_date)}
            </p>
          </div>
        </div>

        {/* Phone navigates to /clients/:id/edit, Tablet/Desktop opens Edit Modal */}
        <Link
          to={`/clients/${client.id}/edit`}
          aria-label="Edit client"
          className="sm:hidden min-h-11 px-3 rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-primary inline-flex items-center justify-center gap-1.5 font-label text-label-md"
        >
          <Icon name="edit" className="text-[20px]" />
          <span>Edit</span>
        </Link>
        <button
          type="button"
          onClick={() => setEditModalOpen(true)}
          className="hidden sm:inline-flex min-h-11 px-4 py-2 rounded-md bg-light-surface-container-lowest border border-light-outline-variant text-light-primary font-label text-label-md items-center gap-2 hover:bg-light-surface-container-low"
        >
          <Icon name="edit" className="text-[18px]" />
          <span>Edit client</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        {/* Left Column: Profile + Month Summary + Calendar */}
        <div className="lg:col-span-7 flex flex-col gap-gutter-lg">
          {/* Profile Info Card */}
          <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="font-headline text-headline-md text-light-on-surface">
                  {client.full_name}
                </h3>
                <p className="font-body text-body-md text-light-on-surface-variant mt-0.5">
                  {client.area?.name ?? 'No area'} · {client.litres_per_day} L/day
                </p>
                {client.address_note && (
                  <p className="font-body text-body-md text-light-on-surface-variant mt-0.5">
                    {client.address_note}
                  </p>
                )}
                <p className="font-mono text-mono-md text-light-on-surface-variant mt-1 tabular-nums">
                  {formatPhoneDisplay(client.phone)}
                </p>
              </div>
              <ClientStatusBadge status={client.status} />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-gutter-sm">
              <a
                href={`tel:${client.phone}`}
                className="min-h-12 px-3 py-2.5 rounded-md bg-light-primary-container text-light-on-primary-container font-label text-label-md sm:text-label-lg inline-flex items-center justify-center gap-1.5"
              >
                <Icon name="call" className="text-[20px]" />
                <span>Call</span>
              </a>
              <button
                type="button"
                onClick={() => void handleWhatsAppReminder()}
                disabled={sendingWhatsApp}
                className="min-h-12 px-3 py-2.5 rounded-md bg-success-container text-on-success-container font-label text-label-md sm:text-label-lg inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
              >
                <Icon name="chat" className="text-[20px]" />
                <span>WhatsApp</span>
              </button>
              <button
                type="button"
                onClick={() => void handleSmsClick()}
                disabled={sendingSms}
                className="col-span-2 sm:col-span-1 min-h-12 px-3 py-2.5 rounded-md bg-light-secondary-container text-light-on-secondary-container font-label text-label-md sm:text-label-lg inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
              >
                <Icon name="sms" className="text-[20px]" />
                <span>{sendingSms ? 'Sending...' : 'SMS'}</span>
              </button>
            </div>
          </section>

          {/* Month Summary */}
          <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h3 className="font-title text-title-md text-light-on-surface">
                {formatMonthLabel(selectedMonth)} summary
              </h3>
              <select
                aria-label="Select month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="min-h-11 px-3 py-1.5 rounded-full bg-light-surface-container-lowest border border-light-outline-variant font-label text-label-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              >
                {monthOptions.map((m) => (
                  <option key={m} value={m}>
                    {formatMonthLabel(m)}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-gutter-sm">
              <div className="bg-light-surface-container-low rounded-md p-gutter-md">
                <span className="font-label text-label-sm text-light-on-surface-variant block">
                  Days delivered
                </span>
                <span className="font-headline text-headline-md text-light-on-surface tabular-nums">
                  {deliveredDaysCount} {deliveredDaysCount === 1 ? 'day' : 'days'}
                </span>
              </div>
              <div className="bg-light-surface-container-low rounded-md p-gutter-md">
                <span className="font-label text-label-sm text-light-on-surface-variant block">
                  Total litres
                </span>
                <span className="font-headline text-headline-md text-light-on-surface tabular-nums">
                  {totalLitres} L
                </span>
              </div>
              <div className="bg-light-surface-container-low rounded-md p-gutter-md">
                <span className="font-label text-label-sm text-light-on-surface-variant block">
                  Amount billed
                </span>
                <span className="font-headline text-title-lg text-light-on-surface tabular-nums">
                  {formatRWF(billedAmount)}
                </span>
              </div>
              <div className="bg-light-surface-container-low rounded-md p-gutter-md">
                <span className="font-label text-label-sm text-light-on-surface-variant block">
                  Amount paid
                </span>
                <span className="font-headline text-title-lg text-on-success-container tabular-nums">
                  {formatRWF(paidAmount)}
                </span>
              </div>
            </div>

            <div
              className={`flex items-center justify-between rounded-md px-4 py-3 ${
                balanceAmount > 0
                  ? 'bg-warning-container text-on-warning-container'
                  : 'bg-success-container text-on-success-container'
              }`}
            >
              <span className="font-label text-label-lg">
                {balanceAmount > 0 ? 'Balance owed' : 'Settled'}
              </span>
              <span className="font-headline text-headline-md tabular-nums">
                {formatRWF(Math.max(0, balanceAmount))}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setPaymentModalOpen(true)}
              className="min-h-12 px-5 py-3 rounded-md bg-light-primary text-light-on-primary font-label text-label-lg inline-flex items-center justify-center gap-2 hover:opacity-95 transition-opacity duration-state-change"
            >
              <Icon name="payments" className="text-[20px]" />
              <span>Record payment</span>
            </button>
          </section>

          {/* Delivery Calendar */}
          <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h3 className="font-title text-title-md text-light-on-surface">
                Delivery calendar · {formatMonthLabel(selectedMonth, false).slice(0, 3)}
              </h3>
              <div className="flex items-center gap-3 font-label text-label-sm flex-wrap">
                <span className="inline-flex items-center gap-1 text-on-success-container">
                  <span className="w-2.5 h-2.5 rounded-full bg-success inline-block" /> Delivered
                </span>
                <span className="inline-flex items-center gap-1 text-light-on-error-container">
                  <span className="w-2.5 h-2.5 rounded-full bg-light-error inline-block" /> Missed
                </span>
                <span className="inline-flex items-center gap-1 text-light-primary">
                  <span className="w-2.5 h-2.5 rounded-full bg-light-primary inline-block" /> Pending
                </span>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1.5 text-center font-label text-label-sm text-light-on-surface-variant">
              <span>M</span>
              <span>T</span>
              <span>W</span>
              <span>T</span>
              <span>F</span>
              <span>S</span>
              <span>S</span>
            </div>

            {deliveriesQuery.isLoading ? (
              <div className="h-44 bg-light-surface-container rounded-md animate-pulse" />
            ) : (
              <div className="grid grid-cols-7 gap-1.5 text-center font-label text-label-md tabular-nums">
                {calendarDays.map((cell, idx) => {
                  if (cell.day === null) {
                    return <span key={`blank-${idx}`} className="h-10" />;
                  }
                  const toneClass =
                    cell.status === 'delivered'
                      ? 'bg-success-container text-on-success-container'
                      : cell.status === 'missed'
                        ? 'bg-light-error-container text-light-on-error-container'
                        : cell.status === 'pending'
                          ? 'bg-light-primary text-light-on-primary'
                          : 'bg-light-surface-container-low text-light-on-surface-variant';
                  const label = cell.status
                    ? `${formatDate(cell.dateStr!)}: ${cell.status} (${cell.litres} L)`
                    : `${formatDate(cell.dateStr!)}: no delivery`;

                  return (
                    <span
                      key={cell.dateStr}
                      title={label}
                      aria-label={label}
                      className={`h-10 rounded-sm flex items-center justify-center ${toneClass}`}
                    >
                      {cell.day}
                    </span>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Right Column: Billing History + Payment History */}
        <div className="lg:col-span-5 flex flex-col gap-gutter-lg">
          {/* Billing History */}
          <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-sm">
            <h3 className="font-title text-title-md text-light-on-surface">Billing history</h3>
            {billsQuery.isLoading ? (
              <div className="h-24 bg-light-surface-container rounded-md animate-pulse" />
            ) : bills.length === 0 ? (
              <p className="font-body text-body-md text-light-on-surface-variant py-2">
                No monthly bills yet.
              </p>
            ) : (
              <div className="divide-y divide-light-outline-variant">
                {bills.map((bill) => (
                  <button
                    key={bill.bill_month}
                    type="button"
                    onClick={() => setSelectedMonth(bill.bill_month)}
                    className={`w-full text-left py-3 px-2 rounded-md flex items-center justify-between gap-2 hover:bg-light-surface-container-low transition-colors duration-state-change ${
                      bill.bill_month === selectedMonth ? 'bg-light-surface-container-low' : ''
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-label text-label-md text-light-on-surface">
                          {formatMonthLabel(bill.bill_month)}
                        </span>
                        <PaymentStatusBadge status={bill.payment_status} />
                      </div>
                      <p className="font-body text-label-sm text-light-on-surface-variant tabular-nums mt-0.5">
                        {bill.litres} L · Billed {formatRWF(bill.amount_billed)}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="font-headline text-title-md text-light-on-surface tabular-nums block">
                        {formatRWF(Math.max(0, bill.balance))}
                      </span>
                      <span className="font-body text-label-sm text-light-on-surface-variant">
                        left
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* Payment History */}
          <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-sm">
            <h3 className="font-title text-title-md text-light-on-surface">Payment history</h3>
            {paymentsQuery.isLoading ? (
              <div className="h-24 bg-light-surface-container rounded-md animate-pulse" />
            ) : payments.length === 0 ? (
              <p className="font-body text-body-md text-light-on-surface-variant py-2">
                No payments recorded yet.
              </p>
            ) : (
              <div className="divide-y divide-light-outline-variant">
                {payments.map((payment) => (
                  <div key={payment.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-label text-label-md text-light-on-surface">
                        {formatMonthLabel(payment.bill_month, false)} bill
                      </p>
                      <p className="font-body text-label-sm text-light-on-surface-variant">
                        Paid {formatDate(payment.paid_on)} ·{' '}
                        {payment.method === 'mobile_money' ? 'Mobile Money' : 'Cash'}
                        {payment.note ? ` · ${payment.note}` : ''}
                      </p>
                    </div>
                    <span className="font-headline text-title-md text-success tabular-nums shrink-0">
                      {formatRWF(payment.amount)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Desktop / Tablet Edit Client Modal */}
      {editModalOpen && (
        <div
          className="fixed inset-0 z-40 bg-light-on-surface/50 flex items-center justify-center p-6"
          role="dialog"
          aria-modal="true"
          aria-label="Edit client"
        >
          <div className="w-full max-w-lg bg-light-surface-container-lowest rounded-xl p-gutter-xl shadow-xl max-h-[90vh] overflow-y-auto">
            <ClientForm
              initialClient={client}
              showHeader
              onClose={() => setEditModalOpen(false)}
              onCancel={() => setEditModalOpen(false)}
              onSuccess={() => setEditModalOpen(false)}
            />
          </div>
        </div>
      )}

      {/* Record Client Payment Modal / Bottom Sheet */}
      <RecordClientPaymentModal
        open={paymentModalOpen}
        onClose={() => setPaymentModalOpen(false)}
        clientId={client.id}
        clientName={client.full_name}
        billMonth={selectedMonth}
        suggestedAmount={Math.max(0, balanceAmount)}
      />
    </div>
  );
}
