import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useSettings } from '../hooks/useSettings';
import { Icon } from '../components/Icon';
import { formatRWF } from '../lib/format';

interface RouteStubPageProps {
  title: string;
  description: string;
  phaseLabel: string;
  icon: string;
  showSignOut?: boolean;
}

export function RouteStubPage({
  title,
  description,
  phaseLabel,
  icon,
  showSignOut = false,
}: RouteStubPageProps) {
  const { user, signOut } = useAuth();
  const { data: settings, isLoading, isError } = useSettings();

  return (
    <div className="flex flex-col gap-gutter-lg">
      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg sm:p-gutter-xl flex flex-col gap-gutter-md">
        <div className="flex items-start justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-md min-w-0">
            <div className="w-12 h-12 rounded-md bg-light-primary-container text-light-on-primary-container flex items-center justify-center shrink-0">
              <Icon name={icon} className="text-[24px]" />
            </div>
            <div className="min-w-0">
              <h2 className="font-headline text-headline-md text-light-on-surface">{title}</h2>
              <p className="font-body text-body-md text-light-on-surface-variant mt-0.5">
                {description}
              </p>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm shrink-0">
            {phaseLabel}
          </span>
        </div>

        <div className="border-t border-light-outline-variant pt-gutter-md flex flex-wrap items-center justify-between gap-gutter-sm text-body-md text-light-on-surface-variant">
          <div>
            <span>Signed in as </span>
            <span className="font-label text-light-on-surface">{user?.email ?? 'Owner'}</span>
          </div>
          {isLoading ? (
            <span className="inline-block h-4 w-36 bg-light-surface-container rounded-sm animate-pulse" />
          ) : isError ? (
            <span className="text-light-error">Unable to load shop settings</span>
          ) : settings ? (
            <span className="tabular-nums">
              {settings.shop_name} · {formatRWF(settings.price_per_litre)}/L
            </span>
          ) : null}
        </div>

        {showSignOut && (
          <div className="pt-gutter-sm flex flex-wrap gap-gutter-sm">
            <button
              type="button"
              onClick={() => void signOut()}
              className="min-h-12 px-5 py-3 rounded-md bg-light-error-container text-light-on-error-container font-label text-label-lg inline-flex items-center justify-center gap-2 hover:opacity-90 transition-opacity duration-state-change"
            >
              <Icon name="logout" className="text-[20px]" />
              <span>Sign out</span>
            </button>
          </div>
        )}
      </section>

      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-gutter-md">
        <Link
          to="/deliveries"
          className="min-h-12 bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg flex items-center justify-between gap-3 hover:bg-light-surface-container-low transition-colors duration-state-change"
        >
          <span className="font-label text-label-lg text-light-on-surface">Today&apos;s Deliveries</span>
          <Icon name="arrow_forward" className="text-[20px] text-light-primary" />
        </Link>
        <Link
          to="/clients"
          className="min-h-12 bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg flex items-center justify-between gap-3 hover:bg-light-surface-container-low transition-colors duration-state-change"
        >
          <span className="font-label text-label-lg text-light-on-surface">Clients</span>
          <Icon name="arrow_forward" className="text-[20px] text-light-primary" />
        </Link>
        <Link
          to="/suppliers"
          className="min-h-12 bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg flex items-center justify-between gap-3 hover:bg-light-surface-container-low transition-colors duration-state-change"
        >
          <span className="font-label text-label-lg text-light-on-surface">Suppliers</span>
          <Icon name="arrow_forward" className="text-[20px] text-light-primary" />
        </Link>
      </section>
    </div>
  );
}
