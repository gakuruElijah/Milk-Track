import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAreas, useClientsList } from '../hooks/useClients';
import { formatMonthLabel, formatPhoneDisplay } from '../lib/format';
import { Icon } from '../components/Icon';
import { PaymentStatusBadge } from '../components/Badges';
import { ClientForm } from '../components/ClientForm';
import { useToast } from '../components/Toast';
import { getErrorMessage } from '../lib/errors';
import type { ClientStatus } from '../types/database';

type StatusFilter = ClientStatus | 'all';

export function ClientsListPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { data, isLoading, isError, error, refetch } = useClientsList();
  const { data: areas = [] } = useAreas();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('active');
  const [areaFilter, setAreaFilter] = useState<string>('all');
  const [addModalOpen, setAddModalOpen] = useState(false);

  useEffect(() => {
    if (isError && error) {
      showToast(getErrorMessage(error, 'Failed to load clients.'), 'error');
    }
  }, [isError, error, showToast]);

  const clients = data?.clients ?? [];
  const latestMonth = data?.latestMonth ?? '';
  const fullMonthName = latestMonth ? formatMonthLabel(latestMonth, false) : '';
  const shortMonthName = fullMonthName ? fullMonthName.slice(0, 3) : 'Bill';

  const counts = useMemo(() => {
    let active = 0;
    let paused = 0;
    let stopped = 0;
    for (const c of clients) {
      if (c.status === 'active') active++;
      else if (c.status === 'paused') paused++;
      else stopped++;
    }
    return { active, paused, stopped, all: clients.length };
  }, [clients]);

  const filteredClients = useMemo(() => {
    const q = search.trim().toLowerCase();
    const digitsQ = q.replace(/\D/g, '');
    return clients.filter((client) => {
      if (statusFilter !== 'all' && client.status !== statusFilter) return false;
      if (areaFilter !== 'all') {
        if (areaFilter === 'none' && client.area_id !== null) return false;
        if (areaFilter !== 'none' && String(client.area_id) !== areaFilter) return false;
      }
      if (!q) return true;
      const haystack = [
        client.full_name,
        client.phone,
        formatPhoneDisplay(client.phone),
        client.area?.name ?? '',
        client.address_note ?? '',
      ]
        .join(' ')
        .toLowerCase();
      if (haystack.includes(q)) return true;
      if (digitsQ && client.phone.replace(/\D/g, '').includes(digitsQ)) return true;
      return false;
    });
  }, [clients, statusFilter, areaFilter, search]);

  const statusChips: Array<{ value: StatusFilter; label: string; count: number }> = [
    { value: 'active', label: 'Active', count: counts.active },
    { value: 'paused', label: 'Paused', count: counts.paused },
    { value: 'stopped', label: 'Stopped', count: counts.stopped },
    { value: 'all', label: 'All', count: counts.all },
  ];

  return (
    <div className="flex flex-col gap-gutter-md lg:gap-gutter-lg">
      {/* Section Header */}
      <div className="flex items-center justify-between gap-gutter-md">
        <div>
          <h2 className="font-headline text-headline-md sm:hidden text-light-on-surface">
            Clients
          </h2>
          <p className="font-label text-label-md text-light-on-surface-variant tabular-nums">
            {isLoading
              ? 'Loading clients...'
              : `${counts.active} active · ${counts.all} total · ${fullMonthName} bill status`}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setAddModalOpen(true)}
          className="hidden sm:inline-flex min-h-11 px-5 py-2.5 rounded-md bg-light-primary text-light-on-primary font-label text-label-lg items-center gap-2 hover:opacity-95 transition-opacity duration-state-change shrink-0"
        >
          <Icon name="person_add" className="text-[20px]" />
          <span>Add client</span>
        </button>
      </div>

      {/* Search, Area Filter & Status Chips */}
      <section className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-gutter-sm lg:gap-gutter-md">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-gutter-sm flex-1">
          <label className="relative flex items-center flex-1 lg:max-w-md">
            <Icon
              name="search"
              className="text-[20px] text-light-on-surface-variant absolute left-3.5 pointer-events-none"
            />
            <input
              type="search"
              placeholder="Search name, phone, or area..."
              aria-label="Search clients"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full min-h-12 sm:min-h-11 pl-11 pr-4 py-2 rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-lg sm:text-body-md placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary"
            />
          </label>

          <select
            aria-label="Filter by area"
            value={areaFilter}
            onChange={(e) => setAreaFilter(e.target.value)}
            className="min-h-12 sm:min-h-11 px-4 py-2 rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-label text-label-md focus:border-light-primary focus:ring-1 focus:ring-light-primary"
          >
            <option value="all">All areas</option>
            {areas.map((area) => (
              <option key={area.id} value={String(area.id)}>
                {area.name}
              </option>
            ))}
          </select>
        </div>

        <div
          className="flex items-center gap-gutter-xs overflow-x-auto pb-1 lg:pb-0"
          role="group"
          aria-label="Client status filter"
        >
          {statusChips.map((chip) => {
            const active = statusFilter === chip.value;
            return (
              <button
                key={chip.value}
                type="button"
                aria-pressed={active}
                onClick={() => setStatusFilter(chip.value)}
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

      {/* Loading Skeleton */}
      {isLoading ? (
        <section className="flex flex-col gap-gutter-sm" aria-label="Loading clients">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-24 bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg animate-pulse flex justify-between items-center"
            >
              <div className="flex flex-col gap-2">
                <div className="h-4 w-44 bg-light-surface-container rounded-sm" />
                <div className="h-3.5 w-32 bg-light-surface-container rounded-sm" />
              </div>
              <div className="h-5 w-16 bg-light-surface-container rounded-sm" />
            </div>
          ))}
        </section>
      ) : isError ? (
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-xl text-center flex flex-col items-center gap-gutter-sm">
          <Icon name="error" className="text-[32px] text-light-error" />
          <p className="font-body text-body-lg text-light-on-surface">
            Could not load clients.
          </p>
          <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
            {getErrorMessage(error, 'Check your Supabase connection and table permissions.')}
          </p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="min-h-11 px-4 py-2 rounded-md bg-light-primary text-light-on-primary font-label text-label-md"
          >
            Try again
          </button>
        </section>
      ) : filteredClients.length === 0 ? (
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-xl text-center flex flex-col items-center gap-gutter-sm">
          <Icon name="group_off" className="text-[36px] text-light-on-surface-variant" />
          <p className="font-title text-title-md text-light-on-surface">No clients found</p>
          <p className="font-body text-body-md text-light-on-surface-variant">
            {clients.length === 0
              ? 'Add your first monthly milk delivery client to get started.'
              : 'Try clearing your search or switching the status or area filter.'}
          </p>
        </section>
      ) : (
        <>
          {/* Mobile & Tablet Cards (< 1024px) */}
          <section
            aria-label="Clients"
            className="grid grid-cols-1 md:grid-cols-2 gap-gutter-sm lg:hidden"
          >
            {filteredClients.map((client) => (
              <Link
                key={client.id}
                to={`/clients/${client.id}`}
                className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg flex items-center justify-between gap-gutter-sm hover:bg-light-surface-container-low transition-colors duration-state-change"
              >
                <div className="flex flex-col gap-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-title text-title-md text-light-on-surface truncate">
                      {client.full_name}
                    </h3>
                    <PaymentStatusBadge
                      status={client.latestBill?.payment_status ?? null}
                    />
                  </div>
                  <p className="font-body text-body-md text-light-on-surface-variant truncate">
                    {client.area?.name ?? 'No area'}
                    {client.status !== 'active'
                      ? ` · ${client.status.charAt(0).toUpperCase() + client.status.slice(1)}`
                      : ''}
                  </p>
                  <p className="font-mono text-mono-md text-light-on-surface-variant tabular-nums">
                    {formatPhoneDisplay(client.phone)}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1 shrink-0">
                  <span className="font-headline text-title-lg text-light-primary tabular-nums">
                    {client.litres_per_day} L/day
                  </span>
                  <Icon name="chevron_right" className="text-light-on-surface-variant" />
                </div>
              </Link>
            ))}
          </section>

          {/* Desktop Data Table (1024px+) */}
          <section className="hidden lg:block bg-light-surface-container-lowest border border-light-outline-variant rounded-lg overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-light-surface-container-low border-b border-light-outline-variant font-label text-label-md text-light-on-surface-variant">
                  <th className="py-3 px-4">Client</th>
                  <th className="py-3 px-4">Phone</th>
                  <th className="py-3 px-4">Area</th>
                  <th className="py-3 px-4">Daily litres</th>
                  <th className="py-3 px-4">{shortMonthName} status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant font-body text-body-md">
                {filteredClients.map((client) => (
                  <tr
                    key={client.id}
                    className="hover:bg-light-surface-container-low/50 transition-colors duration-state-change"
                  >
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2">
                        <Link
                          to={`/clients/${client.id}`}
                          className="font-title text-title-md text-light-on-surface hover:text-light-primary"
                        >
                          {client.full_name}
                        </Link>
                        {client.status !== 'active' && (
                          <span className="px-2 py-0.5 rounded-full bg-light-surface-container text-light-on-surface-variant font-label text-label-sm capitalize">
                            {client.status}
                          </span>
                        )}
                      </div>
                      {client.address_note && (
                        <p className="font-body text-label-sm text-light-on-surface-variant mt-0.5">
                          {client.address_note}
                        </p>
                      )}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-mono-md text-light-on-surface-variant tabular-nums whitespace-nowrap">
                      {formatPhoneDisplay(client.phone)}
                    </td>
                    <td className="py-3.5 px-4 text-light-on-surface-variant">
                      {client.area?.name ?? '—'}
                    </td>
                    <td className="py-3.5 px-4 font-headline text-title-md text-light-primary tabular-nums whitespace-nowrap">
                      {client.litres_per_day} L/day
                    </td>
                    <td className="py-3.5 px-4">
                      <PaymentStatusBadge
                        status={client.latestBill?.payment_status ?? null}
                      />
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <Link
                        to={`/clients/${client.id}`}
                        className="font-label text-label-md text-light-primary hover:underline inline-flex items-center min-h-11 px-2"
                      >
                        View details
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </>
      )}

      {/* Mobile Floating "+" Button */}
      <Link
        to="/clients/new"
        aria-label="Add new client"
        className="sm:hidden fixed bottom-20 right-4 z-30 w-14 h-14 rounded-full bg-light-primary text-light-on-primary shadow-lg inline-flex items-center justify-center transition-transform duration-state-change active:scale-95"
      >
        <Icon name="add" className="text-[28px]" />
      </Link>

      {/* Desktop / Tablet Add Client Modal */}
      {addModalOpen && (
        <div
          className="fixed inset-0 z-40 bg-light-on-surface/50 flex items-center justify-center p-6"
          role="dialog"
          aria-modal="true"
          aria-label="Add client"
        >
          <div className="w-full max-w-lg bg-light-surface-container-lowest rounded-xl p-gutter-xl shadow-xl max-h-[90vh] overflow-y-auto">
            <ClientForm
              showHeader
              onClose={() => setAddModalOpen(false)}
              onCancel={() => setAddModalOpen(false)}
              onSuccess={(saved) => {
                setAddModalOpen(false);
                navigate(`/clients/${saved.id}`);
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
