import type { BillPaymentStatus, ClientStatus } from '../types/database';

export function PaymentStatusBadge({ status }: { status: BillPaymentStatus | null }) {
  if (!status) {
    return (
      <span
        role="status"
        className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-light-surface-container text-light-on-surface-variant font-label text-label-sm"
      >
        No bill
      </span>
    );
  }

  if (status === 'paid') {
    return (
      <span
        role="status"
        className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-success-container text-on-success-container font-label text-label-sm"
      >
        Paid
      </span>
    );
  }

  return (
    <span
      role="status"
      className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-warning-container text-on-warning-container font-label text-label-sm"
    >
      {status === 'partial' ? 'Partial' : 'Pending'}
    </span>
  );
}

export function ClientStatusBadge({ status }: { status: ClientStatus }) {
  if (status === 'active') {
    return (
      <span
        role="status"
        className="inline-flex items-center px-2.5 py-1 rounded-full bg-success-container text-on-success-container font-label text-label-sm"
      >
        Active
      </span>
    );
  }

  if (status === 'paused') {
    return (
      <span
        role="status"
        className="inline-flex items-center px-2.5 py-1 rounded-full bg-warning-container text-on-warning-container font-label text-label-sm"
      >
        Paused
      </span>
    );
  }

  return (
    <span
      role="status"
      className="inline-flex items-center px-2.5 py-1 rounded-full bg-light-error-container text-light-on-error-container font-label text-label-sm"
    >
      Stopped
    </span>
  );
}
