import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  useTodayDeliveries,
  useUpdateDelivery,
  type TodayDeliveryRow,
} from '../hooks/useDeliveriesAndHome';
import { formatDate, formatPhoneDisplay, todayKigali } from '../lib/format';
import { getErrorMessage } from '../lib/errors';
import { Icon } from '../components/Icon';
import { useToast } from '../components/Toast';
import type { DeliveryStatus } from '../types/database';

type FilterTab = 'all' | DeliveryStatus;

function DeliveryStatusBadge({ status }: { status: DeliveryStatus }) {
  if (status === 'delivered') {
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-success-container text-on-success-container font-label text-label-sm">
        Delivered
      </span>
    );
  }
  if (status === 'missed') {
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-light-error-container text-light-on-error-container font-label text-label-sm">
        Missed
      </span>
    );
  }
  return (
    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-warning-container text-on-warning-container font-label text-label-sm">
      Pending
    </span>
  );
}

export function DeliveriesPage() {
  const { showToast } = useToast();
  const { data: deliveries = [], isLoading, isError, error, refetch } = useTodayDeliveries();
  const updateDelivery = useUpdateDelivery();
  const [filter, setFilter] = useState<FilterTab>('all');

  useEffect(() => {
    if (isError && error) {
      showToast(getErrorMessage(error, "Failed to load today's deliveries."), 'error');
    }
  }, [isError, error, showToast]);

  const stats = useMemo(() => {
    let pending = 0;
    let delivered = 0;
    let missed = 0;
    let deliveredLitres = 0;
    for (const row of deliveries) {
      if (row.status === 'pending') pending++;
      else if (row.status === 'delivered') {
        delivered++;
        deliveredLitres += Number(row.litres);
      } else {
        missed++;
      }
    }
    const served = delivered + missed;
    const total = deliveries.length;
    const pct = total > 0 ? Math.round((served / total) * 100) : 0;
    return { pending, delivered, missed, served, total, deliveredLitres, pct };
  }, [deliveries]);

  const filtered = useMemo(() => {
    if (filter === 'all') return deliveries;
    return deliveries.filter((row) => row.status === filter);
  }, [deliveries, filter]);

  const groupedByArea = useMemo(() => {
    const groups = new Map<string, TodayDeliveryRow[]>();
    for (const row of filtered) {
      const zone = row.area?.split('·')[0]?.trim() || 'Other';
      const existing = groups.get(zone) ?? [];
      existing.push(row);
      groups.set(zone, existing);
    }
    return Array.from(groups.entries());
  }, [filtered]);

  const handleToggleStatus = (row: TodayDeliveryRow, targetStatus: 'delivered' | 'missed') => {
    const nextStatus: DeliveryStatus = row.status === targetStatus ? 'pending' : targetStatus;
    updateDelivery.mutate(
      { deliveryId: row.delivery_id, status: nextStatus },
      {
        onError: (err) => {
          showToast(getErrorMessage(err, 'Failed to update delivery status.'), 'error');
        },
      },
    );
  };

  const handleStepLitres = (row: TodayDeliveryRow, delta: number) => {
    const nextLitres = Math.max(0.5, Math.round((Number(row.litres) + delta) * 10) / 10);
    if (nextLitres === Number(row.litres)) return;
    updateDelivery.mutate(
      { deliveryId: row.delivery_id, litres: nextLitres },
      {
        onError: (err) => {
          showToast(getErrorMessage(err, 'Failed to update delivery litres.'), 'error');
        },
      },
    );
  };

  const filterChips: Array<{ value: FilterTab; label: string; count: number }> = [
    { value: 'all', label: 'All', count: stats.total },
    { value: 'pending', label: 'Pending', count: stats.pending },
    { value: 'delivered', label: 'Delivered', count: stats.delivered },
    { value: 'missed', label: 'Missed', count: stats.missed },
  ];

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Sub-header */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="sm:hidden">
          <h2 className="font-headline text-headline-md text-light-on-surface">
            Today&apos;s Deliveries
          </h2>
          <p className="font-body text-label-sm text-light-on-surface-variant">
            {formatDate(todayKigali(), true)}
          </p>
        </div>
        <span className="font-headline text-title-md sm:text-title-lg text-light-primary tabular-nums sm:ml-auto">
          {stats.served} of {stats.total} served · {stats.deliveredLitres} L
        </span>
      </div>

      {/* Progress & Filter Chips */}
      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between gap-2">
          <span className="font-title text-title-md text-light-on-surface">
            Today&apos;s progress
          </span>
          <span className="font-label text-label-md text-light-on-surface-variant tabular-nums">
            {stats.pending} remaining
          </span>
        </div>

        <div
          className="w-full h-3 rounded-full bg-light-surface-container overflow-hidden"
          role="progressbar"
          aria-valuenow={stats.pct}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="h-full bg-success rounded-full transition-all duration-state-change"
            style={{ width: `${stats.pct}%` }}
          />
        </div>

        <div className="flex items-center gap-gutter-sm overflow-x-auto pb-1 sm:pb-0">
          {filterChips.map((chip) => {
            const active = filter === chip.value;
            return (
              <button
                key={chip.value}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter(chip.value)}
                className={`min-h-11 px-4 py-2 rounded-full font-label text-label-md shrink-0 tabular-nums transition-colors duration-state-change ${
                  active
                    ? 'bg-light-primary text-light-on-primary'
                    : 'bg-light-surface-container-lowest text-light-on-surface-variant border border-light-outline-variant hover:bg-light-surface-container-low'
                }`}
              >
                {chip.label} ({chip.count})
              </button>
            );
          })}
        </div>
      </section>

      {/* States */}
      {isLoading ? (
        <section className="flex flex-col gap-gutter-sm" aria-label="Loading deliveries">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-32 bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg animate-pulse"
            />
          ))}
        </section>
      ) : isError ? (
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-xl text-center flex flex-col items-center gap-gutter-sm">
          <Icon name="error" className="text-[32px] text-light-error" />
          <p className="font-body text-body-lg text-light-on-surface">
            Could not load today&apos;s deliveries.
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
      ) : filtered.length === 0 ? (
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-xl text-center flex flex-col items-center gap-gutter-sm">
          <Icon name="local_shipping" className="text-[36px] text-light-on-surface-variant" />
          <p className="font-title text-title-md text-light-on-surface">
            {deliveries.length === 0
              ? 'No active deliveries scheduled for today'
              : `No ${filter} deliveries`}
          </p>
          <p className="font-body text-body-md text-light-on-surface-variant">
            {deliveries.length === 0
              ? 'Add active clients with a start date on or before today.'
              : 'Switch the filter above to see other deliveries.'}
          </p>
        </section>
      ) : (
        <>
          {/* Mobile & Tablet Cards grouped by area (< 1024px) */}
          <div className="flex flex-col gap-gutter-lg lg:hidden">
            {groupedByArea.map(([zone, rows]) => (
              <section key={zone} className="flex flex-col gap-gutter-sm">
                <div className="flex items-center justify-between">
                  <h3 className="font-title text-title-md text-light-on-surface flex items-center gap-1.5">
                    <Icon name="location_on" className="text-[18px] text-light-primary" />
                    <span>{zone}</span>
                  </h3>
                  <span className="font-label text-label-sm text-light-on-surface-variant tabular-nums">
                    {rows.length} {rows.length === 1 ? 'client' : 'clients'}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-sm">
                  {rows.map((row) => {
                    const isDelivered = row.status === 'delivered';
                    const isMissed = row.status === 'missed';

                    return (
                      <article
                        key={row.delivery_id}
                        className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-md"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <Link
                                to={`/clients/${row.client_id}`}
                                className="font-title text-title-md text-light-on-surface hover:underline"
                              >
                                {row.full_name}
                              </Link>
                              <DeliveryStatusBadge status={row.status} />
                            </div>
                            <p className="font-body text-body-md text-light-on-surface-variant">
                              {row.area ?? 'No area'}
                              {row.address_note ? ` · ${row.address_note}` : ''}
                            </p>
                          </div>
                          <a
                            href={`tel:${row.phone}`}
                            aria-label={`Call ${row.full_name}`}
                            className="w-11 h-11 rounded-full bg-light-primary-container text-light-on-primary-container inline-flex items-center justify-center shrink-0"
                          >
                            <Icon name="call" className="text-[20px]" />
                          </a>
                        </div>

                        <div className="flex items-center justify-between bg-light-surface-container-low rounded-md px-3 py-2">
                          <span className="font-label text-label-md text-light-on-surface-variant">
                            Today&apos;s litres
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              aria-label={`Decrease litres for ${row.full_name}`}
                              onClick={() => handleStepLitres(row, -0.5)}
                              disabled={Number(row.litres) <= 0.5}
                              className="w-11 h-11 sm:w-9 sm:h-9 rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-label text-title-md inline-flex items-center justify-center disabled:opacity-40"
                            >
                              −
                            </button>
                            <span className="font-headline text-title-lg text-light-primary tabular-nums min-w-12 text-center">
                              {row.litres} L
                            </span>
                            <button
                              type="button"
                              aria-label={`Increase litres for ${row.full_name}`}
                              onClick={() => handleStepLitres(row, 0.5)}
                              className="w-11 h-11 sm:w-9 sm:h-9 rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-label text-title-md inline-flex items-center justify-center"
                            >
                              +
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-gutter-sm">
                          <button
                            type="button"
                            aria-pressed={isDelivered}
                            onClick={() => handleToggleStatus(row, 'delivered')}
                            className={`min-h-12 rounded-md font-label text-label-lg inline-flex items-center justify-center gap-1.5 transition-colors duration-state-change ${
                              isDelivered || row.status === 'pending'
                                ? 'bg-success text-on-success'
                                : 'bg-success-container text-on-success-container'
                            }`}
                          >
                            <Icon name="check_circle" className="text-[20px]" />
                            <span>Delivered</span>
                          </button>
                          <button
                            type="button"
                            aria-pressed={isMissed}
                            onClick={() => handleToggleStatus(row, 'missed')}
                            className={`min-h-12 rounded-md font-label text-label-lg inline-flex items-center justify-center gap-1.5 transition-colors duration-state-change ${
                              isMissed || row.status === 'pending'
                                ? 'bg-light-error text-light-on-error'
                                : 'bg-light-error-container text-light-on-error-container'
                            }`}
                          >
                            <Icon name="cancel" className="text-[20px]" />
                            <span>Missed</span>
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>

          {/* Desktop Data Table (1024px+) */}
          <section className="hidden lg:block bg-light-surface-container-lowest border border-light-outline-variant rounded-lg overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-light-surface-container-low border-b border-light-outline-variant font-label text-label-md text-light-on-surface-variant">
                  <th className="py-3 px-4">Client</th>
                  <th className="py-3 px-4">Area</th>
                  <th className="py-3 px-4">Litres</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant font-body text-body-md">
                {filtered.map((row) => {
                  const isDelivered = row.status === 'delivered';
                  const isMissed = row.status === 'missed';

                  return (
                    <tr key={row.delivery_id} className="hover:bg-light-surface-container-low/50">
                      <td className="py-3.5 px-4">
                        <Link
                          to={`/clients/${row.client_id}`}
                          className="font-title text-title-md text-light-on-surface hover:text-light-primary"
                        >
                          {row.full_name}
                        </Link>
                        <p className="font-mono text-label-sm text-light-on-surface-variant tabular-nums">
                          {formatPhoneDisplay(row.phone)}
                          {row.address_note ? ` · ${row.address_note}` : ''}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-light-on-surface-variant">
                        {row.area ?? '—'}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="inline-flex items-center gap-2 bg-light-surface-container-low rounded-full px-2 py-1">
                          <button
                            type="button"
                            aria-label={`Decrease litres for ${row.full_name}`}
                            onClick={() => handleStepLitres(row, -0.5)}
                            disabled={Number(row.litres) <= 0.5}
                            className="w-8 h-8 rounded-full bg-light-surface-container-lowest border border-light-outline-variant font-label disabled:opacity-40"
                          >
                            −
                          </button>
                          <span className="font-headline text-title-md text-light-primary tabular-nums min-w-10 text-center">
                            {row.litres} L
                          </span>
                          <button
                            type="button"
                            aria-label={`Increase litres for ${row.full_name}`}
                            onClick={() => handleStepLitres(row, 0.5)}
                            className="w-8 h-8 rounded-full bg-light-surface-container-lowest border border-light-outline-variant font-label"
                          >
                            +
                          </button>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <DeliveryStatusBadge status={row.status} />
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            aria-pressed={isDelivered}
                            onClick={() => handleToggleStatus(row, 'delivered')}
                            className={`min-h-11 px-4 py-2 rounded-md font-label text-label-md inline-flex items-center gap-1 transition-colors duration-state-change ${
                              isDelivered || row.status === 'pending'
                                ? 'bg-success text-on-success'
                                : 'bg-success-container text-on-success-container'
                            }`}
                          >
                            <Icon name="check_circle" className="text-[18px]" />
                            <span>Delivered</span>
                          </button>
                          <button
                            type="button"
                            aria-pressed={isMissed}
                            onClick={() => handleToggleStatus(row, 'missed')}
                            className={`min-h-11 px-4 py-2 rounded-md font-label text-label-md inline-flex items-center gap-1 transition-colors duration-state-change ${
                              isMissed
                                ? 'bg-light-error text-light-on-error'
                                : 'bg-light-error-container text-light-on-error-container'
                            }`}
                          >
                            <Icon name="cancel" className="text-[18px]" />
                            <span>Missed</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>
        </>
      )}
    </div>
  );
}
