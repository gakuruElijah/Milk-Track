import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useHomeDashboard } from '../hooks/useDeliveriesAndHome';
import { useSettings } from '../hooks/useSettings';
import { formatDate, formatMonthLabel, formatRWF, todayKigali } from '../lib/format';
import { getErrorMessage } from '../lib/errors';
import { Icon } from '../components/Icon';
import { useToast } from '../components/Toast';

function kigaliGreeting(): string {
  const hourStr = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Africa/Kigali',
    hour: 'numeric',
    hour12: false,
  }).format(new Date());
  const hour = Number(hourStr);
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function HomePage() {
  const { showToast } = useToast();
  const { data: settings } = useSettings();
  const { data, isLoading, isError, error, refetch } = useHomeDashboard();

  useEffect(() => {
    if (isError && error) {
      showToast(getErrorMessage(error, 'Failed to load dashboard summary.'), 'error');
    }
  }, [isError, error, showToast]);

  const shopName = settings?.shop_name ?? 'MilkTrack Shop';
  const pricePerLitre = settings?.price_per_litre;
  const greeting = kigaliGreeting();

  return (
    <div className="flex flex-col gap-gutter-lg lg:gap-gutter-xl">
      {/* Greeting Header */}
      <section className="flex items-end justify-between gap-gutter-sm flex-wrap">
        <div>
          <p className="font-label text-label-md text-light-on-surface-variant">
            {formatDate(todayKigali(), true)}
          </p>
          <h2 className="font-headline text-headline-lg text-light-on-surface mt-0.5">
            {greeting} · {shopName}
          </h2>
        </div>
        {pricePerLitre !== undefined && (
          <span className="sm:hidden inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-light-primary-container text-light-on-primary-container font-label text-label-sm tabular-nums">
            {formatRWF(pricePerLitre)}/L
          </span>
        )}
      </section>

      {isLoading ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-md animate-pulse">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-28 bg-light-surface-container-lowest border border-light-outline-variant rounded-lg"
            />
          ))}
        </div>
      ) : isError || !data ? (
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-xl text-center flex flex-col items-center gap-gutter-sm">
          <Icon name="error" className="text-[32px] text-light-error" />
          <p className="font-body text-body-lg text-light-on-surface">
            Could not load dashboard metrics.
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
          {/* 4 Summary KPIs */}
          <section
            aria-label="Today's summary"
            className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-md lg:gap-gutter-lg items-stretch"
          >
            <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg flex flex-col justify-between gap-gutter-sm">
              <div className="flex items-center justify-between gap-1">
                <span className="font-label text-label-md text-light-on-surface-variant">
                  Active clients ({data.activeClientsCount})
                </span>
                <Icon name="shopping_basket" className="text-[18px] text-light-primary shrink-0" />
              </div>
              <p className="font-headline text-display-lg-mobile lg:text-display-lg text-light-on-surface tabular-nums">
                {data.litresForTomorrow} L
              </p>
            </article>

            <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg flex flex-col justify-between gap-gutter-sm">
              <div className="flex items-center justify-between gap-1">
                <span className="font-label text-label-md text-light-on-surface-variant">
                  Clients served today
                </span>
                <Icon name="check_circle" className="text-[18px] text-success shrink-0" />
              </div>
              <p className="font-headline text-display-lg-mobile lg:text-display-lg text-light-on-surface tabular-nums">
                {data.servedCount}{' '}
                <span className="text-title-md lg:text-title-lg text-light-on-surface-variant font-body">
                  of {data.totalDeliveries}
                </span>
              </p>
            </article>

            <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg flex flex-col justify-between gap-gutter-sm">
              <div className="flex items-center justify-between gap-1">
                <span className="font-label text-label-md text-light-on-surface-variant">
                  Bought today
                </span>
                <Icon name="local_drink" className="text-[18px] text-light-primary shrink-0" />
              </div>
              <p className="font-headline text-display-lg-mobile lg:text-display-lg text-light-on-surface tabular-nums">
                {data.boughtToday} L
              </p>
            </article>

            <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg flex flex-col justify-between gap-gutter-sm">
              <div className="flex items-center justify-between gap-1">
                <span className="font-label text-label-md text-light-on-surface-variant">
                  Delivered today
                </span>
                <Icon name="local_shipping" className="text-[18px] text-success shrink-0" />
              </div>
              <p className="font-headline text-display-lg-mobile lg:text-display-lg text-light-on-surface tabular-nums">
                {data.deliveredLitresToday} L
              </p>
            </article>
          </section>

          {/* Middle Row: Milk Remaining + Unpaid Balance + Suppliers Owed */}
          <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-md lg:gap-gutter-lg items-stretch">
            <article className="bg-light-primary text-light-on-primary rounded-lg p-gutter-lg lg:p-gutter-xl flex flex-col justify-between gap-gutter-md">
              <div className="flex items-center justify-between">
                <span className="font-label text-label-md opacity-90">Milk remaining today</span>
                <Icon name="balance" className="text-[24px]" />
              </div>
              <div>
                <p className="font-headline text-headline-lg lg:text-display-lg tabular-nums">
                  {data.leftoverToday >= 0 ? `+${data.leftoverToday}` : data.leftoverToday} L left
                </p>
                <p className="font-body text-body-md opacity-90 tabular-nums mt-1">
                  {data.boughtToday} L bought − {data.deliveredLitresToday} L delivered
                </p>
              </div>
            </article>

            <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg lg:p-gutter-xl flex flex-col justify-between gap-gutter-md">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-label text-label-md text-light-on-surface-variant">
                    Unpaid balance · {formatMonthLabel(data.lastMonth, false)}
                  </span>
                  <p className="font-headline text-display-lg-mobile text-light-on-surface tabular-nums mt-1">
                    {formatRWF(data.unpaidBalance)}
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-warning-container text-on-warning-container font-label text-label-sm shrink-0">
                  {data.unpaidCount} Unpaid
                </span>
              </div>
              <Link
                to="/payments"
                className="min-h-12 px-4 py-2.5 rounded-md bg-light-surface-container-lowest text-light-primary border border-light-outline-variant font-label text-label-lg inline-flex items-center justify-center gap-2 hover:bg-light-surface-container-low"
              >
                <span>View pending clients</span>
                <Icon name="arrow_forward" className="text-[18px]" />
              </Link>
            </article>

            <article className="md:col-span-2 lg:col-span-1 bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg lg:p-gutter-xl flex flex-col justify-between gap-gutter-md">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-label text-label-md text-light-on-surface-variant">
                    Suppliers owed
                  </span>
                  <p className="font-headline text-display-lg-mobile text-light-on-surface tabular-nums mt-1">
                    {formatRWF(data.suppliersOwed)}
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-light-primary-container text-light-on-primary-container font-label text-label-sm shrink-0">
                  {data.suppliersCount} {data.suppliersCount === 1 ? 'Farm' : 'Farms'}
                </span>
              </div>
              <Link
                to="/suppliers"
                className="min-h-12 px-4 py-2.5 rounded-md bg-light-surface-container-lowest text-light-primary border border-light-outline-variant font-label text-label-lg inline-flex items-center justify-center gap-2 hover:bg-light-surface-container-low"
              >
                <span>Manage suppliers</span>
                <Icon name="arrow_forward" className="text-[18px]" />
              </Link>
            </article>
          </section>

          {/* Quick Actions */}
          <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg lg:p-gutter-xl flex flex-col lg:flex-row lg:items-center lg:justify-between gap-gutter-md">
            <div>
              <h3 className="font-title text-title-md lg:text-title-lg text-light-on-surface">
                Quick actions
              </h3>
              <p className="font-body text-body-md text-light-on-surface-variant hidden sm:block">
                Record daily supplier milk or add a new monthly client.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-gutter-sm">
              <Link
                to="/deliveries"
                className="sm:hidden min-h-12 px-5 py-3 rounded-md bg-light-primary text-light-on-primary font-label text-label-lg inline-flex items-center justify-center gap-2"
              >
                <Icon name="local_shipping" className="text-[20px]" />
                <span>Start today&apos;s deliveries</span>
              </Link>
              <Link
                to="/suppliers/purchase/new"
                className="min-h-12 px-4 py-3 rounded-md bg-light-surface-container-lowest text-light-primary border border-light-outline-variant font-label text-label-md lg:text-label-lg inline-flex items-center justify-center gap-2 hover:bg-light-surface-container-low"
              >
                <Icon name="add_shopping_cart" className="text-[20px]" />
                <span>Record milk purchase</span>
              </Link>
              <Link
                to="/clients/new"
                className="min-h-12 px-4 py-3 rounded-md bg-light-primary text-light-on-primary font-label text-label-md lg:text-label-lg inline-flex items-center justify-center gap-2 hover:opacity-95"
              >
                <Icon name="person_add" className="text-[20px]" />
                <span>Add new client</span>
              </Link>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
