import { useEffect, useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../contexts/AuthContext';
import { useSettings } from '../hooks/useSettings';
import { supabase } from '../lib/supabase';
import { formatPhoneDisplay, normalizeRwandaPhone } from '../lib/format';
import { getErrorMessage } from '../lib/errors';
import { Icon } from '../components/Icon';
import { useToast } from '../components/Toast';

export function SettingsPage() {
  const { signOut } = useAuth();
  const { data: settings, isLoading, isError, error, refetch } = useSettings();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [shopName, setShopName] = useState('');
  const [ownerPhone, setOwnerPhone] = useState('');
  const [pricePerLitre, setPricePerLitre] = useState('500');
  const [reminderTemplate, setReminderTemplate] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (settings) {
      setShopName(settings.shop_name);
      setOwnerPhone(settings.owner_phone ? formatPhoneDisplay(settings.owner_phone) : '');
      setPricePerLitre(String(settings.price_per_litre));
      setReminderTemplate(settings.reminder_template);
    }
  }, [settings]);

  const updateSettings = useMutation({
    mutationFn: async (payload: {
      shop_name: string;
      owner_phone: string | null;
      price_per_litre: number;
      reminder_template: string;
    }) => {
      const { error: updErr } = await supabase
        .from('settings')
        .update({
          ...payload,
          updated_at: new Date().toISOString(),
        })
        .eq('id', 1);

      if (updErr) throw updErr;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['settings'] });
      void queryClient.invalidateQueries({ queryKey: ['home-dashboard'] });
      showToast('Settings saved.', 'success');
    },
    onError: (err) => {
      showToast(getErrorMessage(err, 'Failed to save settings.'), 'error');
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!shopName.trim()) {
      setFormError('Shop name cannot be empty.');
      return;
    }

    let normalizedPhone: string | null = null;
    if (ownerPhone.trim()) {
      normalizedPhone = normalizeRwandaPhone(ownerPhone);
      if (!normalizedPhone) {
        setFormError(
          'Enter a valid Rwandan mobile number (e.g. 0788 104 220 or +250 788 104 220).',
        );
        return;
      }
    }

    const numericPrice = Number(pricePerLitre);
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      setFormError('Price per litre must be greater than 0.');
      return;
    }

    if (!reminderTemplate.trim()) {
      setFormError('Reminder template cannot be empty.');
      return;
    }

    updateSettings.mutate({
      shop_name: shopName.trim(),
      owner_phone: normalizedPhone,
      price_per_litre: numericPrice,
      reminder_template: reminderTemplate.trim(),
    });
  };

  return (
    <div className="max-w-3xl flex flex-col gap-gutter-lg">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-headline text-headline-md sm:hidden text-light-on-surface">
          Settings
        </h2>
        <button
          type="button"
          onClick={() => void signOut()}
          className="ml-auto min-h-11 px-4 py-2 rounded-md bg-light-error-container text-light-on-error-container font-label text-label-md sm:text-label-lg inline-flex items-center gap-2 hover:opacity-90"
        >
          <Icon name="logout" className="text-[20px]" />
          <span>Sign out</span>
        </button>
      </div>

      {isLoading ? (
        <div className="h-80 bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-xl animate-pulse" />
      ) : isError ? (
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-xl text-center flex flex-col items-center gap-gutter-sm">
          <Icon name="error" className="text-[32px] text-light-error" />
          <p className="font-body text-body-lg text-light-on-surface">
            Could not load settings.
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
      ) : (
        <form
          onSubmit={handleSubmit}
          className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg sm:p-gutter-xl flex flex-col gap-gutter-lg"
        >
          {formError && (
            <div
              role="alert"
              className="bg-light-error-container text-light-on-error-container rounded-md px-4 py-3 font-body text-body-md flex items-start gap-2"
            >
              <Icon name="error" className="text-[20px] shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-lg">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">Shop name</span>
              <input
                type="text"
                required
                value={shopName}
                onChange={(e) => setShopName(e.target.value)}
                className="min-h-12 px-4 py-3 rounded-md bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-lg focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">Owner phone</span>
              <input
                type="tel"
                inputMode="tel"
                placeholder="+250 788 104 220"
                value={ownerPhone}
                onChange={(e) => setOwnerPhone(e.target.value)}
                className="min-h-12 px-4 py-3 rounded-md bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-mono text-body-lg focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              />
            </label>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface">
              Client price per litre (RWF)
            </span>
            <input
              type="number"
              min="1"
              step="10"
              required
              inputMode="numeric"
              value={pricePerLitre}
              onChange={(e) => setPricePerLitre(e.target.value)}
              className="sm:max-w-xs min-h-12 px-4 py-3 rounded-md bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-headline text-title-lg tabular-nums focus:border-light-primary focus:ring-1 focus:ring-light-primary"
            />
            <span className="font-body text-body-md text-light-on-surface-variant">
              Changing the price affects only future deliveries. Existing delivery rows keep their recorded price.
            </span>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface">
              Default reminder message template
            </span>
            <textarea
              rows={4}
              required
              value={reminderTemplate}
              onChange={(e) => setReminderTemplate(e.target.value)}
              className="px-4 py-3 rounded-md bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary"
            />
            <span className="font-mono text-mono-md text-light-on-surface-variant">
              Available placeholders: {'{name}'} {'{month}'} {'{amount}'} {'{litres}'}
            </span>
          </label>

          <div className="flex sm:justify-end pt-2">
            <button
              type="submit"
              disabled={updateSettings.isPending}
              className="w-full sm:w-auto min-h-12 px-6 py-3 rounded-md bg-light-primary text-light-on-primary font-label text-label-lg inline-flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <Icon name="save" className="text-[20px]" />
              <span>{updateSettings.isPending ? 'Saving...' : 'Save settings'}</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
