import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useCreateMilkPurchase, useSuppliersList } from '../hooks/useSuppliers';
import { supabase } from '../lib/supabase';
import { formatRWF, todayKigali } from '../lib/format';
import { getErrorMessage } from '../lib/errors';
import { Icon } from '../components/Icon';
import { useToast } from '../components/Toast';

export function RecordPurchasePage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const preselectedId = searchParams.get('supplierId') ?? '';
  const { showToast } = useToast();

  const { data, isLoading: suppliersLoading } = useSuppliersList();
  const createPurchase = useCreateMilkPurchase();

  const suppliers = data?.suppliers ?? [];

  const [supplierId, setSupplierId] = useState(preselectedId);
  const [purchaseDate, setPurchaseDate] = useState(todayKigali());
  const [litres, setLitres] = useState('');
  const [pricePerLitre, setPricePerLitre] = useState('400');

  // Default supplierId to first supplier if none in URL
  useEffect(() => {
    if (!supplierId && suppliers.length > 0) {
      setSupplierId(String(suppliers[0].supplier_id));
    }
  }, [supplierId, suppliers]);

  // Default price_per_litre to supplier's last recorded price, otherwise 400
  useEffect(() => {
    const idNum = Number(supplierId);
    if (!supplierId || !Number.isFinite(idNum)) return;
    let active = true;

    supabase
      .from('milk_purchases')
      .select('price_per_litre')
      .eq('supplier_id', idNum)
      .order('purchase_date', { ascending: false })
      .order('id', { ascending: false })
      .limit(1)
      .maybeSingle()
      .then(({ data: lastPurchase }) => {
        if (!active) return;
        setPricePerLitre(String(lastPurchase?.price_per_litre ?? 400));
      });

    return () => {
      active = false;
    };
  }, [supplierId]);

  const numericLitres = Number(litres) || 0;
  const numericPrice = Number(pricePerLitre) || 0;
  const totalCost = Math.max(0, numericLitres * numericPrice);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const idNum = Number(supplierId);
    if (!Number.isFinite(idNum) || idNum <= 0) {
      showToast('Please select a supplier.', 'error');
      return;
    }
    if (!Number.isFinite(numericLitres) || numericLitres <= 0) {
      showToast('Litres received must be greater than 0.', 'error');
      return;
    }
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      showToast('Price per litre must be greater than 0.', 'error');
      return;
    }

    try {
      await createPurchase.mutateAsync({
        supplier_id: idNum,
        purchase_date: purchaseDate,
        litres: numericLitres,
        price_per_litre: numericPrice,
      });
      showToast('Milk purchase recorded.', 'success');
      navigate(`/suppliers/${idNum}`);
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to save purchase.'), 'error');
    }
  };

  return (
    <div className="max-w-lg mx-auto flex flex-col gap-gutter-lg">
      <div className="flex items-center gap-gutter-sm">
        <Link
          to="/suppliers"
          aria-label="Back to suppliers"
          className="w-11 h-11 rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low inline-flex items-center justify-center"
        >
          <Icon name="arrow_back" className="text-[22px]" />
        </Link>
        <h2 className="font-headline text-headline-md text-light-on-surface">
          Record milk purchase
        </h2>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg sm:p-gutter-xl flex flex-col gap-gutter-lg"
      >
        <label className="flex flex-col gap-1.5">
          <span className="font-label text-label-md text-light-on-surface">Supplier</span>
          <select
            required
            disabled={suppliersLoading}
            value={supplierId}
            onChange={(e) => setSupplierId(e.target.value)}
            className="min-h-12 px-4 py-3 rounded-md bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-lg focus:border-light-primary focus:ring-1 focus:ring-light-primary"
          >
            {suppliers.length === 0 ? (
              <option value="">No suppliers available</option>
            ) : (
              suppliers.map((s) => (
                <option key={s.supplier_id} value={String(s.supplier_id)}>
                  {s.full_name}
                  {s.farm_name ? ` (${s.farm_name})` : ''}
                </option>
              ))
            )}
          </select>
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="font-label text-label-md text-light-on-surface">Date</span>
          <input
            type="date"
            required
            value={purchaseDate}
            onChange={(e) => setPurchaseDate(e.target.value)}
            className="min-h-12 px-4 py-3 rounded-md bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-lg focus:border-light-primary focus:ring-1 focus:ring-light-primary"
          />
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface">
              Litres received
            </span>
            <input
              type="number"
              min="0.5"
              step="0.5"
              required
              inputMode="decimal"
              placeholder="e.g. 50"
              value={litres}
              onChange={(e) => setLitres(e.target.value)}
              className="min-h-12 px-4 py-3 rounded-md bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-headline text-title-lg tabular-nums focus:border-light-primary focus:ring-1 focus:ring-light-primary"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface">
              Price / litre (RWF)
            </span>
            <input
              type="number"
              min="1"
              step="1"
              required
              inputMode="numeric"
              value={pricePerLitre}
              onChange={(e) => setPricePerLitre(e.target.value)}
              className="min-h-12 px-4 py-3 rounded-md bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-headline text-title-lg tabular-nums focus:border-light-primary focus:ring-1 focus:ring-light-primary"
            />
          </label>
        </div>

        <div className="bg-light-primary-container text-light-on-primary-container rounded-lg p-gutter-lg flex items-center justify-between gap-2">
          <span className="font-label text-label-lg">Total cost</span>
          <span className="font-headline text-display-lg-mobile tabular-nums">
            {formatRWF(totalCost)}
          </span>
        </div>

        <button
          type="submit"
          disabled={createPurchase.isPending || suppliers.length === 0}
          className="min-h-12 px-5 py-3 rounded-md bg-light-primary text-light-on-primary font-label text-label-lg inline-flex items-center justify-center gap-2 disabled:opacity-60"
        >
          <Icon name="check" className="text-[20px]" />
          <span>{createPurchase.isPending ? 'Saving...' : 'Save purchase'}</span>
        </button>
      </form>
    </div>
  );
}
