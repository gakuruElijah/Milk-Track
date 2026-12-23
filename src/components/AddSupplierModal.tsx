import { useEffect, useState, type FormEvent } from 'react';
import { useCreateSupplier } from '../hooks/useSuppliers';
import { normalizeRwandaPhone } from '../lib/format';
import { getErrorMessage } from '../lib/errors';
import { useToast } from './Toast';
import { Icon } from './Icon';

interface AddSupplierModalProps {
  open: boolean;
  onClose: () => void;
}

export function AddSupplierModal({ open, onClose }: AddSupplierModalProps) {
  const { showToast } = useToast();
  const createSupplier = useCreateSupplier();

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [farmName, setFarmName] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setFullName('');
      setPhone('');
      setFarmName('');
      setErrorMsg(null);
    }
  }, [open]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!fullName.trim()) {
      setErrorMsg('Supplier name is required.');
      return;
    }

    let normalizedPhone: string | null = null;
    if (phone.trim()) {
      normalizedPhone = normalizeRwandaPhone(phone);
      if (!normalizedPhone) {
        setErrorMsg(
          'Enter a valid Rwandan mobile number (e.g. 0788 123 456 or +250 788 123 456).',
        );
        return;
      }
    }

    try {
      await createSupplier.mutateAsync({
        full_name: fullName,
        phone: normalizedPhone,
        farm_name: farmName,
      });
      showToast('Supplier added.', 'success');
      onClose();
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to add supplier.'), 'error');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-light-on-surface/50 flex items-end sm:items-center justify-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-sup-title"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full sm:max-w-md bg-light-surface-container-lowest rounded-t-xl sm:rounded-xl p-gutter-xl flex flex-col gap-gutter-md shadow-xl"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 id="add-sup-title" className="font-headline text-headline-md text-light-on-surface">
            Add supplier
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-11 h-11 rounded-full hover:bg-light-surface-container-low inline-flex items-center justify-center"
          >
            <Icon name="close" className="text-[22px]" />
          </button>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="bg-light-error-container text-light-on-error-container rounded-md px-4 py-3 font-body text-body-md flex items-start gap-2"
          >
            <Icon name="error" className="text-[20px] shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        <label className="flex flex-col gap-1.5">
          <span className="font-label text-label-md text-light-on-surface">Supplier name</span>
          <input
            type="text"
            required
            placeholder="e.g. Niyonkuru Emmanuel"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="min-h-12 px-4 py-3 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-lg focus:border-light-primary focus:ring-1 focus:ring-light-primary"
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="font-label text-label-md text-light-on-surface">Phone number</span>
          <input
            type="tel"
            inputMode="tel"
            placeholder="+250 788 000 000"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="min-h-12 px-4 py-3 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-mono text-body-lg focus:border-light-primary focus:ring-1 focus:ring-light-primary"
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="font-label text-label-md text-light-on-surface">Farm name</span>
          <input
            type="text"
            placeholder="e.g. Rwamagana Farm"
            value={farmName}
            onChange={(e) => setFarmName(e.target.value)}
            className="min-h-12 px-4 py-3 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-lg focus:border-light-primary focus:ring-1 focus:ring-light-primary"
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
            disabled={createSupplier.isPending}
            className="min-h-12 px-4 py-3 rounded-md bg-light-primary text-light-on-primary font-label text-label-lg disabled:opacity-60"
          >
            {createSupplier.isPending ? 'Saving...' : 'Save supplier'}
          </button>
        </div>
      </form>
    </div>
  );
}
