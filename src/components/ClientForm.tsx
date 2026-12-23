import { useEffect, useState, type FormEvent } from 'react';
import {
  useAreas,
  useCreateArea,
  useUpsertClient,
  type ClientRow,
} from '../hooks/useClients';
import { useSettings } from '../hooks/useSettings';
import { useToast } from './Toast';
import { Icon } from './Icon';
import {
  formatPhoneDisplay,
  formatRWF,
  normalizeRwandaPhone,
  todayKigali,
} from '../lib/format';
import { getErrorMessage } from '../lib/errors';
import type { ClientStatus } from '../types/database';

interface ClientFormProps {
  initialClient?: ClientRow | null;
  onSuccess: (savedClient: ClientRow) => void;
  onCancel: () => void;
  showHeader?: boolean;
  onClose?: () => void;
}

const STATUS_OPTIONS: Array<{ value: ClientStatus; label: string }> = [
  { value: 'active', label: 'Active' },
  { value: 'paused', label: 'Paused' },
  { value: 'stopped', label: 'Stopped' },
];

export function ClientForm({
  initialClient,
  onSuccess,
  onCancel,
  showHeader = false,
  onClose,
}: ClientFormProps) {
  const isEditing = Boolean(initialClient);
  const { data: areas = [], isLoading: areasLoading } = useAreas();
  const { data: settings } = useSettings();
  const createArea = useCreateArea();
  const upsertClient = useUpsertClient();
  const { showToast } = useToast();

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [areaId, setAreaId] = useState('');
  const [addressNote, setAddressNote] = useState('');
  const [litresPerDay, setLitresPerDay] = useState('2');
  const [startDate, setStartDate] = useState(todayKigali());
  const [status, setStatus] = useState<ClientStatus>('active');

  const [addingArea, setAddingArea] = useState(false);
  const [newAreaName, setNewAreaName] = useState('');
  const [confirmStopOpen, setConfirmStopOpen] = useState(false);
  const [fieldError, setFieldError] = useState<string | null>(null);

  useEffect(() => {
    if (initialClient) {
      setFullName(initialClient.full_name);
      setPhone(formatPhoneDisplay(initialClient.phone));
      setAreaId(initialClient.area_id !== null ? String(initialClient.area_id) : '');
      setAddressNote(initialClient.address_note ?? '');
      setLitresPerDay(String(initialClient.litres_per_day));
      setStartDate(initialClient.start_date);
      setStatus(initialClient.status);
    } else {
      setFullName('');
      setPhone('');
      setAreaId('');
      setAddressNote('');
      setLitresPerDay('2');
      setStartDate(todayKigali());
      setStatus('active');
    }
    setAddingArea(false);
    setNewAreaName('');
    setFieldError(null);
    setConfirmStopOpen(false);
  }, [initialClient]);

  const handleAreaSelectChange = (value: string) => {
    if (value === '__new__') {
      setAddingArea(true);
      setNewAreaName('');
      return;
    }
    setAddingArea(false);
    setAreaId(value);
  };

  const handleCreateArea = async () => {
    const trimmed = newAreaName.trim();
    if (!trimmed) {
      showToast('Enter an area name first.', 'error');
      return;
    }
    const existing = areas.find(
      (a) => a.name.toLowerCase() === trimmed.toLowerCase(),
    );
    if (existing) {
      setAreaId(String(existing.id));
      setAddingArea(false);
      setNewAreaName('');
      return;
    }

    try {
      const created = await createArea.mutateAsync(trimmed);
      setAreaId(String(created.id));
      setAddingArea(false);
      setNewAreaName('');
      showToast(`Area "${created.name}" added.`, 'success');
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to create area.'), 'error');
    }
  };

  const handleStatusClick = (nextStatus: ClientStatus) => {
    if (nextStatus === 'stopped' && status !== 'stopped') {
      setConfirmStopOpen(true);
      return;
    }
    setStatus(nextStatus);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFieldError(null);

    if (!fullName.trim()) {
      setFieldError('Please enter the client full name.');
      return;
    }

    const normalizedPhone = normalizeRwandaPhone(phone);
    if (!normalizedPhone) {
      setFieldError(
        'Enter a valid Rwandan mobile number (e.g. 0788 123 456 or +250 788 123 456).',
      );
      return;
    }

    const numericLitres = Number(litresPerDay);
    if (!Number.isFinite(numericLitres) || numericLitres <= 0) {
      setFieldError('Litres per day must be greater than 0.');
      return;
    }

    try {
      const saved = await upsertClient.mutateAsync({
        id: initialClient?.id,
        full_name: fullName,
        phone: normalizedPhone,
        area_id: areaId ? Number(areaId) : null,
        address_note: addressNote,
        litres_per_day: numericLitres,
        start_date: startDate,
        status,
      });
      showToast(isEditing ? 'Client updated.' : 'Client added.', 'success');
      onSuccess(saved);
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to save client.'), 'error');
    }
  };

  const pricePerLitre = settings?.price_per_litre ?? 500;

  return (
    <>
      <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-lg">
        {showHeader && (
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-headline text-headline-md text-light-on-surface">
              {isEditing ? 'Edit client' : 'Add client'}
            </h2>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="w-11 h-11 rounded-full hover:bg-light-surface-container-low inline-flex items-center justify-center"
              >
                <Icon name="close" className="text-[22px]" />
              </button>
            )}
          </div>
        )}

        {fieldError && (
          <div
            role="alert"
            className="bg-light-error-container text-light-on-error-container rounded-md px-4 py-3 font-body text-body-md flex items-start gap-2"
          >
            <Icon name="error" className="text-[20px] shrink-0 mt-0.5" />
            <span>{fieldError}</span>
          </div>
        )}

        <label className="flex flex-col gap-1.5">
          <span className="font-label text-label-md text-light-on-surface">Full name</span>
          <input
            type="text"
            required
            placeholder="e.g. Mukamana Claudine"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="min-h-12 px-4 py-3 rounded-md bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-lg focus:border-light-primary focus:ring-1 focus:ring-light-primary"
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="font-label text-label-md text-light-on-surface">
            Phone (WhatsApp number)
          </span>
          <input
            type="tel"
            inputMode="tel"
            required
            placeholder="+250 788 000 000"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="min-h-12 px-4 py-3 rounded-md bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-mono text-body-lg focus:border-light-primary focus:ring-1 focus:ring-light-primary"
          />
        </label>

        <div className="flex flex-col gap-1.5">
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface">
              Location / area
            </span>
            <select
              value={addingArea ? '__new__' : areaId}
              onChange={(e) => handleAreaSelectChange(e.target.value)}
              disabled={areasLoading}
              className="min-h-12 px-4 py-3 rounded-md bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-lg focus:border-light-primary focus:ring-1 focus:ring-light-primary"
            >
              <option value="">No area selected</option>
              {areas.map((area) => (
                <option key={area.id} value={String(area.id)}>
                  {area.name}
                </option>
              ))}
              <option value="__new__">+ Add new area...</option>
            </select>
          </label>

          {addingArea && (
            <div className="mt-1 p-gutter-md rounded-md bg-light-surface-container-low border border-light-outline-variant flex flex-col sm:flex-row gap-gutter-sm">
              <input
                type="text"
                placeholder="e.g. Kicukiro · Niboye"
                value={newAreaName}
                onChange={(e) => setNewAreaName(e.target.value)}
                aria-label="New area name"
                className="flex-1 min-h-11 px-3 py-2 rounded-md bg-light-surface-container-lowest border border-light-outline-variant text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              />
              <div className="flex gap-gutter-xs shrink-0">
                <button
                  type="button"
                  onClick={() => void handleCreateArea()}
                  disabled={createArea.isPending}
                  className="min-h-11 px-4 py-2 rounded-md bg-light-primary text-light-on-primary font-label text-label-md disabled:opacity-60"
                >
                  {createArea.isPending ? 'Adding...' : 'Add'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAddingArea(false);
                    setNewAreaName('');
                  }}
                  className="min-h-11 px-3 py-2 rounded-md bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface-variant font-label text-label-md"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="font-label text-label-md text-light-on-surface">
            House / landmark description
          </span>
          <input
            type="text"
            placeholder="e.g. Blue gate near Niboye market"
            value={addressNote}
            onChange={(e) => setAddressNote(e.target.value)}
            className="min-h-12 px-4 py-3 rounded-md bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary"
          />
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface">Litres per day</span>
            <input
              type="number"
              step="0.5"
              min="0.5"
              required
              inputMode="decimal"
              value={litresPerDay}
              onChange={(e) => setLitresPerDay(e.target.value)}
              className="min-h-12 px-4 py-3 rounded-md bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-headline text-title-lg tabular-nums focus:border-light-primary focus:ring-1 focus:ring-light-primary"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface">Start date</span>
            <input
              type="date"
              required
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="min-h-12 px-3 py-3 rounded-md bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary"
            />
          </label>
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="font-label text-label-md text-light-on-surface">Status</span>
          <div className="grid grid-cols-3 gap-gutter-sm" role="radiogroup" aria-label="Client status">
            {STATUS_OPTIONS.map((opt) => {
              const selected = status === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => handleStatusClick(opt.value)}
                  className={`min-h-12 rounded-md font-label text-label-md transition-colors duration-state-change ${
                    selected
                      ? opt.value === 'stopped'
                        ? 'bg-light-error text-light-on-error'
                        : 'bg-light-primary text-light-on-primary'
                      : 'bg-light-surface-container-low text-light-on-surface-variant border border-light-outline-variant'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <p className="font-body text-body-md text-light-on-surface-variant bg-light-surface-container-low rounded-md px-3 py-2">
          Standard shop rate applies automatically ({formatRWF(pricePerLitre)}/L).
        </p>

        <div className="grid grid-cols-2 gap-gutter-sm pt-2">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-12 px-4 py-3 rounded-md bg-light-surface-container-lowest text-light-primary border border-light-outline-variant font-label text-label-lg inline-flex items-center justify-center"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={upsertClient.isPending}
            className="min-h-12 px-4 py-3 rounded-md bg-light-primary text-light-on-primary font-label text-label-lg inline-flex items-center justify-center disabled:opacity-60"
          >
            {upsertClient.isPending ? 'Saving...' : 'Save client'}
          </button>
        </div>
      </form>

      {/* Confirm stopping client dialog */}
      {confirmStopOpen && (
        <div
          className="fixed inset-0 z-50 bg-light-on-surface/50 flex items-center justify-center p-4"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="confirm-stop-title"
        >
          <div className="w-full max-w-sm bg-light-surface-container-lowest rounded-xl p-gutter-xl shadow-xl flex flex-col gap-gutter-md">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-light-error-container text-light-on-error-container flex items-center justify-center shrink-0">
                <Icon name="warning" className="text-[20px]" />
              </div>
              <div>
                <h3 id="confirm-stop-title" className="font-headline text-title-lg text-light-on-surface">
                  Stop deliveries for {fullName.trim() || 'this client'}?
                </h3>
                <p className="font-body text-body-md text-light-on-surface-variant mt-1">
                  Stopped clients will not be included in future daily deliveries. Past bills and payments remain preserved.
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-gutter-sm pt-2">
              <button
                type="button"
                onClick={() => setConfirmStopOpen(false)}
                className="min-h-11 px-4 py-2 rounded-md bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-label text-label-md"
              >
                Keep {status}
              </button>
              <button
                type="button"
                onClick={() => {
                  setStatus('stopped');
                  setConfirmStopOpen(false);
                }}
                className="min-h-11 px-4 py-2 rounded-md bg-light-error text-light-on-error font-label text-label-md"
              >
                Yes, stop client
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
