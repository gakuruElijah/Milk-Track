import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import {
  formatDate,
  formatMonthLabel,
  formatRWF,
  lastCompletedMonthKigali,
  shiftMonth,
} from '../lib/format';
import { getErrorMessage } from '../lib/errors';
import { Icon } from '../components/Icon';
import { useToast } from '../components/Toast';

function shortWeekday(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'Africa/Kigali',
    weekday: 'short',
  }).format(dt);
}

export function ReportsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [month, setMonth] = useState(lastCompletedMonthKigali());

  const [yearNum, monthNum] = month.slice(0, 7).split('-').map(Number);
  const lastDay = new Date(Date.UTC(yearNum, monthNum, 0)).getUTCDate();
  const monthEnd = `${month.slice(0, 7)}-${String(lastDay).padStart(2, '0')}`;

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['reports', month],
    enabled: Boolean(user),
    queryFn: async () => {
      const [profitRes, dailyRes] = await Promise.all([
        supabase
          .from('v_monthly_profit')
          .select('*')
          .eq('month', month)
          .maybeSingle(),
        supabase
          .from('v_daily_milk_balance')
          .select('*')
          .gte('day', month)
          .lte('day', monthEnd)
          .order('day', { ascending: true }),
      ]);

      if (profitRes.error) throw profitRes.error;
      if (dailyRes.error) throw dailyRes.error;

      return {
        profit: profitRes.data,
        daily: dailyRes.data,
      };
    },
  });

  useEffect(() => {
    if (isError && error) {
      showToast(getErrorMessage(error, 'Failed to load report data.'), 'error');
    }
  }, [isError, error, showToast]);

  const profit = data?.profit ?? null;
  const dailyRows = data?.daily ?? [];
  const chartDays = useMemo(() => dailyRows.slice(-7), [dailyRows]);

  const maxBarValue = useMemo(() => {
    const max = chartDays.reduce(
      (acc, d) => Math.max(acc, Number(d.litres_bought), Number(d.litres_delivered)),
      0,
    );
    return max > 0 ? max : 1;
  }, [chartDays]);

  const weeklyAvg = useMemo(() => {
    if (chartDays.length === 0) return { bought: 0, delivered: 0 };
    const totalBought = chartDays.reduce((s, d) => s + Number(d.litres_bought), 0);
    const totalDel = chartDays.reduce((s, d) => s + Number(d.litres_delivered), 0);
    return {
      bought: Math.round((totalBought / chartDays.length) * 10) / 10,
      delivered: Math.round((totalDel / chartDays.length) * 10) / 10,
    };
  }, [chartDays]);

  const handleExportCsv = () => {
    if (dailyRows.length === 0 && !profit) {
      showToast('No report data to export for this month.', 'info');
      return;
    }

    const lines = [
      'Date,Litres Bought,Purchase Cost (RWF),Litres Delivered,Sales (RWF),Leftover Litres',
      ...dailyRows.map((r) =>
        [
          r.day,
          r.litres_bought,
          r.purchase_cost,
          r.litres_delivered,
          r.sales,
          r.litres_leftover,
        ].join(','),
      ),
      [
        'TOTAL',
        profit?.litres_bought ?? 0,
        profit?.supplier_cost ?? 0,
        profit?.litres_delivered ?? 0,
        profit?.total_sales ?? 0,
        profit?.litres_leftover ?? 0,
      ].join(','),
    ];

    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `milktrack-report-${month.slice(0, 7)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('Monthly report CSV downloaded.', 'success');
  };

  const netProfit = profit?.net_profit ?? 0;
  const totalSales = profit?.total_sales ?? 0;
  const supplierCost = profit?.supplier_cost ?? 0;
  const litresBought = profit?.litres_bought ?? 0;
  const litresDelivered = profit?.litres_delivered ?? 0;
  const litresLeftover = profit?.litres_leftover ?? 0;

  return (
    <div className="flex flex-col gap-gutter-lg lg:gap-gutter-xl">
      {/* Month Selector + Export CTA */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-md">
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg sm:rounded-full px-2 py-1 flex items-center justify-between sm:justify-start gap-1">
          <button
            type="button"
            aria-label="Previous month"
            onClick={() => setMonth((m) => shiftMonth(m, -1))}
            className="w-11 h-11 rounded-full hover:bg-light-surface-container-low inline-flex items-center justify-center"
          >
            <Icon name="chevron_left" className="text-[22px]" />
          </button>
          <span className="font-headline sm:font-label text-title-md sm:text-label-lg text-light-on-surface px-3">
            {formatMonthLabel(month)}
          </span>
          <button
            type="button"
            aria-label="Next month"
            onClick={() => setMonth((m) => shiftMonth(m, 1))}
            className="w-11 h-11 rounded-full hover:bg-light-surface-container-low inline-flex items-center justify-center"
          >
            <Icon name="chevron_right" className="text-[22px]" />
          </button>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          disabled={isLoading || dailyRows.length === 0}
          className="hidden sm:inline-flex min-h-11 px-5 py-2.5 rounded-md bg-light-primary text-light-on-primary font-label text-label-lg items-center gap-2 disabled:opacity-50"
        >
          <Icon name="download" className="text-[20px]" />
          <span>Export monthly report (CSV)</span>
        </button>
      </div>

      {isLoading ? (
        <div className="flex flex-col gap-gutter-lg animate-pulse">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-md">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-28 bg-light-surface-container-lowest border border-light-outline-variant rounded-lg"
              />
            ))}
          </div>
          <div className="h-64 bg-light-surface-container-lowest border border-light-outline-variant rounded-lg" />
        </div>
      ) : isError ? (
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-xl text-center flex flex-col items-center gap-gutter-sm">
          <Icon name="error" className="text-[32px] text-light-error" />
          <p className="font-body text-body-lg text-light-on-surface">
            Could not load report for {formatMonthLabel(month)}.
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
        <>
          {/* Profit Overview Cards */}
          <section
            aria-label="Monthly profit overview"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md lg:gap-gutter-lg"
          >
            <div
              className={`rounded-lg p-gutter-lg flex items-center justify-between sm:block ${
                netProfit >= 0
                  ? 'bg-success-container text-on-success-container'
                  : 'bg-light-error-container text-light-on-error-container'
              }`}
            >
              <div>
                <span className="font-label text-label-md block">Net profit</span>
                <p className="font-headline text-display-lg-mobile tabular-nums mt-1">
                  {formatRWF(netProfit)}
                </p>
              </div>
              <Icon
                name={netProfit >= 0 ? 'trending_up' : 'trending_down'}
                className="text-[32px] sm:hidden"
              />
            </div>

            <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg">
              <span className="font-label text-label-md text-light-on-surface-variant block">
                Total sales
              </span>
              <p className="font-headline text-display-lg-mobile text-light-on-surface tabular-nums mt-1">
                {formatRWF(totalSales)}
              </p>
            </div>

            <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg">
              <span className="font-label text-label-md text-light-on-surface-variant block">
                Supplier cost
              </span>
              <p className="font-headline text-display-lg-mobile text-light-on-surface tabular-nums mt-1">
                {formatRWF(supplierCost)}
              </p>
            </div>

            <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg">
              <span className="font-label text-label-md text-light-on-surface-variant block">
                Leftover milk
              </span>
              <p className="font-headline text-display-lg-mobile text-light-primary tabular-nums mt-1">
                {litresLeftover} L
              </p>
              <p className="font-body text-label-sm text-light-on-surface-variant tabular-nums mt-0.5">
                {litresBought} L bought · {litresDelivered} L delivered
              </p>
            </div>
          </section>

          {/* 7-Day Bar Chart */}
          <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg lg:p-gutter-xl flex flex-col gap-gutter-md lg:gap-gutter-lg">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <h2 className="font-title text-title-md lg:text-title-lg text-light-on-surface">
                  Litres bought vs delivered per day
                </h2>
                <p className="font-body text-body-md text-light-on-surface-variant tabular-nums">
                  {litresBought} L bought · {litresDelivered} L delivered in{' '}
                  {formatMonthLabel(month, false)}
                </p>
              </div>
              <div className="flex items-center gap-4 font-label text-label-sm lg:text-label-md">
                <span className="inline-flex items-center gap-1.5 text-light-primary">
                  <span className="w-3 h-3 rounded-sm bg-light-primary inline-block" /> Bought
                </span>
                <span className="inline-flex items-center gap-1.5 text-success">
                  <span className="w-3 h-3 rounded-sm bg-success inline-block" /> Delivered
                </span>
              </div>
            </div>

            {chartDays.length === 0 ? (
              <p className="font-body text-body-md text-light-on-surface-variant py-8 text-center">
                No purchase or delivery activity recorded in {formatMonthLabel(month)}.
              </p>
            ) : (
              <>
                <div className="grid grid-cols-7 gap-2 lg:gap-6 items-end h-48 lg:h-56 pt-4 border-b border-light-outline-variant pb-3">
                  {chartDays.map((dayRow) => {
                    const boughtPct = Math.max(
                      dayRow.litres_bought > 0 ? 4 : 0,
                      Math.round((Number(dayRow.litres_bought) / maxBarValue) * 100),
                    );
                    const delPct = Math.max(
                      dayRow.litres_delivered > 0 ? 4 : 0,
                      Math.round((Number(dayRow.litres_delivered) / maxBarValue) * 100),
                    );
                    const dayNum = Number(dayRow.day.slice(8, 10));

                    return (
                      <div
                        key={dayRow.day}
                        className="flex flex-col items-center gap-1.5 h-full justify-end"
                      >
                        <div className="flex items-end gap-1 lg:gap-1.5 h-36 lg:h-44">
                          <div
                            className="w-3 lg:w-5 bg-light-primary rounded-t-sm transition-all duration-state-change"
                            style={{ height: `${boughtPct}%` }}
                            title={`${formatDate(dayRow.day)}: ${dayRow.litres_bought} L bought`}
                          />
                          <div
                            className="w-3 lg:w-5 bg-success rounded-t-sm transition-all duration-state-change"
                            style={{ height: `${delPct}%` }}
                            title={`${formatDate(dayRow.day)}: ${dayRow.litres_delivered} L delivered`}
                          />
                        </div>
                        <span className="font-label text-label-sm text-light-on-surface-variant text-center leading-tight">
                          {shortWeekday(dayRow.day)} {dayNum}
                        </span>
                      </div>
                    );
                  })}
                </div>
                <p className="font-body text-body-md text-light-on-surface-variant tabular-nums">
                  {chartDays.length}-day average: {weeklyAvg.bought} L bought ·{' '}
                  {weeklyAvg.delivered} L delivered
                </p>
              </>
            )}
          </section>

          {/* Mobile Export Button */}
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={dailyRows.length === 0}
            className="sm:hidden min-h-12 px-5 py-3 rounded-md bg-light-primary text-light-on-primary font-label text-label-lg inline-flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <Icon name="download" className="text-[20px]" />
            <span>Export monthly report</span>
          </button>
        </>
      )}
    </div>
  );
}
