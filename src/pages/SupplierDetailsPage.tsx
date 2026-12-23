import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useSupplierDetails } from '../hooks/useSuppliers';
import { formatDate, formatMonthLabel, formatPhoneDisplay, formatRWF } from '../lib/format';
import { getErrorMessage } from '../lib/errors';
import { Icon } from '../components/Icon';
import { RecordSupplierPaymentModal } from '../components/RecordSupplierPaymentModal';
import { useToast } from '../components/Toast';

export function SupplierDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const supplierId = id && /^\d+$/.test(id) ? Number(id) : null;
  const { showToast } = useToast();

  const { data, isLoading, isError, error } = useSupplierDetails(supplierId);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);

  useEffect(() => {
    if (isError && error) {
      showToast(getErrorMessage(error, 'Failed to load supplier details.'), 'error');
    }
  }, [isError, error, showToast]);

  if (isLoading) {
    return (
      <div className="flex flex-col gap-gutter-lg animate-pulse">
        <div className="h-10 w-48 bg-light-surface-container rounded-md" />
        <div className="h-44 bg-light-surface-container-lowest border border-light-outline-variant rounded-lg" />
        <div className="h-56 bg-light-surface-container-lowest border border-light-outline-variant rounded-lg" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-xl text-center flex flex-col items-center gap-gutter-md">
        <Icon name="storefront" className="text-[40px] text-light-on-surface-variant" />
        <p className="font-headline text-headline-md text-light-on-surface">
          Supplier not found
        </p>
        <Link
          to="/suppliers"
          className="min-h-11 px-5 py-2.5 rounded-md bg-light-primary text-light-on-primary font-label text-label-md inline-flex items-center"
        >
          Back to suppliers
        </Link>
      </div>
    );
  }

  const { supplier, balance, monthLitres, month, purchases, payments } = data;
  const shortMonth = formatMonthLabel(month, false).slice(0, 3);

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Sub-header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-gutter-sm min-w-0">
          <Link
            to="/suppliers"
            aria-label="Back to suppliers"
            className="w-11 h-11 rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low inline-flex items-center justify-center shrink-0"
          >
            <Icon name="arrow_back" className="text-[22px]" />
          </Link>
          <div className="min-w-0">
            <h2 className="font-headline text-headline-md text-light-on-surface truncate">
              {supplier.full_name}
            </h2>
            <p className="font-mono text-mono-md text-light-on-surface-variant truncate">
              {supplier.phone ? formatPhoneDisplay(supplier.phone) : 'No phone'}
              {supplier.farm_name ? ` · ${supplier.farm_name}` : ''}
            </p>
          </div>
        </div>

        {supplier.phone && (
          <a
            href={`tel:${supplier.phone}`}
            aria-label={`Call ${supplier.full_name}`}
            className="w-11 h-11 rounded-full bg-light-primary-container text-light-on-primary-container inline-flex items-center justify-center shrink-0"
          >
            <Icon name="call" className="text-[20px]" />
          </a>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        {/* Left: Summary */}
        <section className="lg:col-span-5 bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-md">
          <div className="grid grid-cols-2 gap-gutter-sm">
            <div className="bg-light-surface-container-low rounded-md p-gutter-md">
              <span className="font-label text-label-sm text-light-on-surface-variant block">
                Supplied ({shortMonth})
              </span>
              <span className="font-headline text-headline-md text-light-on-surface tabular-nums">
                {monthLitres} L
              </span>
            </div>
            <div className="bg-light-surface-container-low rounded-md p-gutter-md">
              <span className="font-label text-label-sm text-light-on-surface-variant block">
                Amount owed
              </span>
              <span
                className={`font-headline text-headline-md tabular-nums ${
                  balance.amount_owed > 0 ? 'text-on-warning-container' : 'text-success'
                }`}
              >
                {formatRWF(balance.amount_owed)}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between text-body-md text-light-on-surface-variant border-t border-light-outline-variant pt-gutter-sm tabular-nums">
            <span>All-time purchased: {formatRWF(balance.total_purchased)}</span>
            <span>Paid: {formatRWF(balance.total_paid)}</span>
          </div>

          <button
            type="button"
            onClick={() => setPaymentModalOpen(true)}
            className="min-h-12 px-5 py-3 rounded-md bg-light-primary text-light-on-primary font-label text-label-lg inline-flex items-center justify-center gap-2 hover:opacity-95"
          >
            <Icon name="payments" className="text-[20px]" />
            <span>Record payment to supplier</span>
          </button>

          {/* Supplier payment history */}
          <div className="border-t border-light-outline-variant pt-gutter-md flex flex-col gap-gutter-sm">
            <h3 className="font-title text-title-md text-light-on-surface">
              Supplier payments
            </h3>
            {payments.length === 0 ? (
              <p className="font-body text-body-md text-light-on-surface-variant">
                No supplier payments recorded yet.
              </p>
            ) : (
              <div className="divide-y divide-light-outline-variant">
                {payments.map((p) => (
                  <div key={p.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div>
                      <p className="font-label text-label-md text-light-on-surface">
                        {formatDate(p.paid_on)}
                      </p>
                      <p className="font-body text-label-sm text-light-on-surface-variant">
                        {p.method === 'mobile_money' ? 'Mobile Money' : 'Cash'}
                        {p.note ? ` · ${p.note}` : ''}
                      </p>
                    </div>
                    <span className="font-headline text-title-md text-success tabular-nums">
                      {formatRWF(p.amount)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Right: Daily Supply History */}
        <section className="lg:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-sm">
          <div className="flex items-center justify-between">
            <h3 className="font-title text-title-md text-light-on-surface">
              Daily supply history
            </h3>
            <Link
              to={`/suppliers/purchase/new?supplierId=${supplier.id}`}
              className="min-h-11 px-3 inline-flex items-center font-label text-label-md text-light-primary hover:underline"
            >
              + Add purchase
            </Link>
          </div>

          {purchases.length === 0 ? (
            <p className="font-body text-body-md text-light-on-surface-variant py-4">
              No milk purchases recorded for this supplier yet.
            </p>
          ) : (
            <div className="divide-y divide-light-outline-variant">
              {purchases.map((purchase) => (
                <div
                  key={purchase.id}
                  className="py-3 flex items-center justify-between gap-2"
                >
                  <div>
                    <p className="font-title text-title-md text-light-on-surface tabular-nums">
                      {formatDate(purchase.purchase_date)}
                    </p>
                    <p className="font-body text-body-md text-light-on-surface-variant tabular-nums">
                      {purchase.litres} L × {formatRWF(purchase.price_per_litre)}
                    </p>
                  </div>
                  <span className="font-headline text-title-md text-light-on-surface tabular-nums">
                    {formatRWF(purchase.total_cost)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <RecordSupplierPaymentModal
        open={paymentModalOpen}
        onClose={() => setPaymentModalOpen(false)}
        supplierId={supplier.id}
        supplierName={supplier.full_name}
        amountOwed={balance.amount_owed}
      />
    </div>
  );
}
