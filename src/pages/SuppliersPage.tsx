import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSuppliersList, type SupplierWithStats } from '../hooks/useSuppliers';
import { formatPhoneDisplay, formatRWF } from '../lib/format';
import { getErrorMessage } from '../lib/errors';
import { Icon } from '../components/Icon';
import { AddSupplierModal } from '../components/AddSupplierModal';
import { RecordSupplierPaymentModal } from '../components/RecordSupplierPaymentModal';
import { useToast } from '../components/Toast';

export function SuppliersPage() {
  const { showToast } = useToast();
  const { data, isLoading, isError, error, refetch } = useSuppliersList();
  const [addOpen, setAddOpen] = useState(false);
  const [payingSupplier, setPayingSupplier] = useState<SupplierWithStats | null>(null);

  useEffect(() => {
    if (isError && error) {
      showToast(getErrorMessage(error, 'Failed to load suppliers.'), 'error');
    }
  }, [isError, error, showToast]);

  const suppliers = data?.suppliers ?? [];
  const totalOwed = data?.totalOwed ?? 0;

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Header & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-sm">
        <div>
          <h2 className="font-headline text-headline-md sm:hidden text-light-on-surface">
            Suppliers
          </h2>
          <p className="font-label text-label-md text-light-on-surface-variant tabular-nums">
            {isLoading
              ? 'Loading suppliers...'
              : `${suppliers.length} ${suppliers.length === 1 ? 'farm' : 'farms'} · ${formatRWF(totalOwed)} total owed`}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-gutter-sm">
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="min-h-12 sm:min-h-11 px-4 py-2 rounded-md bg-light-surface-container-lowest text-light-primary border border-light-outline-variant font-label text-label-lg inline-flex items-center justify-center gap-2 hover:bg-light-surface-container-low"
          >
            <Icon name="add" className="text-[20px]" />
            <span>Add supplier</span>
          </button>
          <Link
            to="/suppliers/purchase/new"
            className="min-h-12 sm:min-h-11 px-5 py-2.5 rounded-md bg-light-primary text-light-on-primary font-label text-label-lg inline-flex items-center justify-center gap-2 hover:opacity-95"
          >
            <Icon name="add_shopping_cart" className="text-[20px]" />
            <span>Record milk purchase</span>
          </Link>
        </div>
      </div>

      {isLoading ? (
        <div className="flex flex-col gap-gutter-sm animate-pulse">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-28 bg-light-surface-container-lowest border border-light-outline-variant rounded-lg"
            />
          ))}
        </div>
      ) : isError ? (
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-xl text-center flex flex-col items-center gap-gutter-sm">
          <Icon name="error" className="text-[32px] text-light-error" />
          <p className="font-body text-body-lg text-light-on-surface">
            Could not load suppliers.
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
      ) : suppliers.length === 0 ? (
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-xl text-center flex flex-col items-center gap-gutter-sm">
          <Icon name="storefront" className="text-[36px] text-light-on-surface-variant" />
          <p className="font-title text-title-md text-light-on-surface">No suppliers yet</p>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Add your farm suppliers to start recording daily milk purchases.
          </p>
        </section>
      ) : (
        <>
          {/* Mobile & Tablet Cards (< 1024px) */}
          <section
            aria-label="Suppliers list"
            className="grid grid-cols-1 md:grid-cols-2 gap-gutter-sm lg:hidden"
          >
            {suppliers.map((sup) => (
              <Link
                key={sup.supplier_id}
                to={`/suppliers/${sup.supplier_id}`}
                className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-sm hover:bg-light-surface-container-low transition-colors duration-state-change"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="font-title text-title-md text-light-on-surface truncate">
                      {sup.full_name}
                    </h3>
                    {sup.farm_name && (
                      <p className="font-body text-body-md text-light-on-surface-variant truncate">
                        {sup.farm_name}
                      </p>
                    )}
                    {sup.phone && (
                      <p className="font-mono text-mono-md text-light-on-surface-variant tabular-nums">
                        {formatPhoneDisplay(sup.phone)}
                      </p>
                    )}
                  </div>
                  <Icon name="chevron_right" className="text-light-on-surface-variant shrink-0" />
                </div>

                <div className="grid grid-cols-2 gap-gutter-sm pt-2 border-t border-light-outline-variant">
                  <div>
                    <span className="font-label text-label-sm text-light-on-surface-variant block">
                      This month
                    </span>
                    <span className="font-headline text-title-md text-light-on-surface tabular-nums">
                      {sup.month_litres} L
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="font-label text-label-sm text-light-on-surface-variant block">
                      Amount owed
                    </span>
                    <span
                      className={`font-headline text-title-md tabular-nums ${
                        sup.amount_owed > 0 ? 'text-warning' : 'text-success'
                      }`}
                    >
                      {formatRWF(sup.amount_owed)}
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </section>

          {/* Desktop Table (1024px+) */}
          <section className="hidden lg:block bg-light-surface-container-lowest border border-light-outline-variant rounded-lg overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-light-surface-container-low border-b border-light-outline-variant font-label text-label-md text-light-on-surface-variant">
                  <th className="py-3 px-4">Supplier</th>
                  <th className="py-3 px-4">Farm</th>
                  <th className="py-3 px-4">Phone</th>
                  <th className="py-3 px-4">This month</th>
                  <th className="py-3 px-4">Amount owed</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant font-body text-body-md">
                {suppliers.map((sup) => (
                  <tr
                    key={sup.supplier_id}
                    className="hover:bg-light-surface-container-low/50 transition-colors duration-state-change"
                  >
                    <td className="py-3.5 px-4 font-title text-title-md text-light-on-surface">
                      <Link
                        to={`/suppliers/${sup.supplier_id}`}
                        className="hover:text-light-primary"
                      >
                        {sup.full_name}
                      </Link>
                    </td>
                    <td className="py-3.5 px-4 text-light-on-surface-variant">
                      {sup.farm_name ?? '—'}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-mono-md text-light-on-surface-variant tabular-nums">
                      {sup.phone ? formatPhoneDisplay(sup.phone) : '—'}
                    </td>
                    <td className="py-3.5 px-4 font-headline text-title-md text-light-on-surface tabular-nums">
                      {sup.month_litres} L
                    </td>
                    <td
                      className={`py-3.5 px-4 font-headline text-title-md tabular-nums ${
                        sup.amount_owed > 0 ? 'text-on-warning-container' : 'text-success'
                      }`}
                    >
                      {formatRWF(sup.amount_owed)}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => setPayingSupplier(sup)}
                          className="font-label text-label-md text-light-primary hover:underline min-h-11 px-2"
                        >
                          Record payment
                        </button>
                        <Link
                          to={`/suppliers/${sup.supplier_id}`}
                          className="font-label text-label-md text-light-on-surface-variant hover:underline min-h-11 inline-flex items-center px-2"
                        >
                          History
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </>
      )}

      <AddSupplierModal open={addOpen} onClose={() => setAddOpen(false)} />

      {payingSupplier && (
        <RecordSupplierPaymentModal
          open={Boolean(payingSupplier)}
          onClose={() => setPayingSupplier(null)}
          supplierId={payingSupplier.supplier_id}
          supplierName={payingSupplier.full_name}
          amountOwed={payingSupplier.amount_owed}
        />
      )}
    </div>
  );
}
