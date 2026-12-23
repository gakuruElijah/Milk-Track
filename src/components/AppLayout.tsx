import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useSettings } from '../hooks/useSettings';
import { useToast } from './Toast';
import { formatDate, formatRWF, todayKigali } from '../lib/format';
import { Icon } from './Icon';

interface NavItem {
  to: string;
  label: string;
  icon: string;
  end?: boolean;
}

const ALL_NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Home', icon: 'home', end: true },
  { to: '/deliveries', label: 'Deliveries', icon: 'local_shipping' },
  { to: '/clients', label: 'Clients', icon: 'group' },
  { to: '/suppliers', label: 'Suppliers', icon: 'storefront' },
  { to: '/payments', label: 'Payments', icon: 'payments' },
  { to: '/reports', label: 'Reports', icon: 'bar_chart' },
  { to: '/settings', label: 'Settings', icon: 'settings' },
];

const MOBILE_TABS = ALL_NAV_ITEMS.slice(0, 5);

const PAGE_TITLES: Array<{ match: (path: string) => boolean; title: string }> = [
  { match: (p) => p === '/', title: 'Dashboard' },
  { match: (p) => p.startsWith('/deliveries'), title: "Today's Deliveries" },
  { match: (p) => p === '/clients/new', title: 'Add Client' },
  { match: (p) => /^\/clients\/[^/]+\/edit$/.test(p), title: 'Edit Client' },
  { match: (p) => /^\/clients\/[^/]+$/.test(p), title: 'Client Details' },
  { match: (p) => p.startsWith('/clients'), title: 'Clients' },
  { match: (p) => p === '/suppliers/purchase/new', title: 'Record Milk Purchase' },
  { match: (p) => /^\/suppliers\/[^/]+$/.test(p), title: 'Supplier Details' },
  { match: (p) => p.startsWith('/suppliers'), title: 'Suppliers' },
  { match: (p) => p.startsWith('/payments'), title: 'Payments' },
  { match: (p) => p.startsWith('/reports'), title: 'Reports' },
  { match: (p) => p.startsWith('/settings'), title: 'Settings' },
];

export function AppLayout() {
  const { user, signOut } = useAuth();
  const { data: settings } = useSettings();
  const { showToast } = useToast();
  const { pathname } = useLocation();

  const shopName = settings?.shop_name ?? 'MilkTrack Shop';
  const pricePerLitre = settings?.price_per_litre;
  const pageTitle = PAGE_TITLES.find((entry) => entry.match(pathname))?.title ?? 'MilkTrack';
  const todayLabel = formatDate(todayKigali(), true);

  const handleSignOut = async () => {
    try {
      await signOut();
    } catch {
      showToast('Failed to sign out. Please try again.', 'error');
    }
  };

  return (
    <div className="min-h-screen bg-light-surface text-light-on-surface flex flex-col sm:flex-row">
      {/* Tablet (icon rail: sm..lg) & Desktop (full sidebar: lg+) */}
      <aside
        aria-label="Primary sidebar"
        className="hidden sm:flex sm:w-20 lg:w-64 shrink-0 bg-light-surface-container-lowest border-r border-light-outline-variant min-h-screen sticky top-0 h-screen flex-col justify-between p-gutter-md lg:p-gutter-lg"
      >
        <div className="flex flex-col gap-gutter-xl">
          <Link
            to="/"
            className="flex items-center justify-center lg:justify-start gap-gutter-sm lg:px-2 min-h-11 rounded-md focus-visible:outline-2"
          >
            <div className="w-10 h-10 rounded-md bg-light-primary text-light-on-primary flex items-center justify-center shrink-0">
              <Icon name="water_drop" filled className="text-[22px]" />
            </div>
            <div className="hidden lg:block min-w-0">
              <span className="font-headline text-title-lg text-light-on-surface block leading-tight">
                MilkTrack
              </span>
              <span className="font-body text-label-sm text-light-on-surface-variant block truncate">
                {shopName}
              </span>
            </div>
          </Link>

          <nav aria-label="Sidebar navigation" className="flex flex-col gap-1">
            {ALL_NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                title={item.label}
                aria-label={item.label}
                className={({ isActive }) =>
                  [
                    'min-h-11 px-3 py-2 rounded-md font-label text-label-lg flex items-center justify-center lg:justify-start gap-3 transition-colors duration-state-change',
                    isActive
                      ? 'bg-light-primary-container text-light-on-primary-container'
                      : 'text-light-on-surface-variant hover:bg-light-surface-container-low',
                  ].join(' ')
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon name={item.icon} filled={isActive} className="text-[20px] shrink-0" />
                    <span className="hidden lg:inline truncate">{item.label}</span>
                  </>
                )}
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="border-t border-light-outline-variant pt-gutter-md flex items-center justify-center lg:justify-between lg:px-2 gap-2">
          <div className="hidden lg:block min-w-0">
            <p className="font-label text-label-md text-light-on-surface truncate">
              {user?.email ?? 'Shop Owner'}
            </p>
            <p className="font-body text-label-sm text-light-on-surface-variant">Shop Owner</p>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            aria-label="Sign out"
            title="Sign out"
            className="w-11 h-11 rounded-full text-light-on-surface-variant hover:bg-light-surface-container-low inline-flex items-center justify-center shrink-0 transition-colors duration-state-change"
          >
            <Icon name="logout" className="text-[20px]" />
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Phone Top Bar (< 640px) */}
        <header className="sm:hidden sticky top-0 z-20 bg-light-surface-container-lowest border-b border-light-outline-variant px-page-margin py-gutter-md flex items-center justify-between gap-gutter-sm">
          <Link to="/" className="flex items-center gap-gutter-sm min-w-0">
            <div className="w-9 h-9 rounded-md bg-light-primary text-light-on-primary flex items-center justify-center shrink-0">
              <Icon name="water_drop" filled className="text-[20px]" />
            </div>
            <div className="min-w-0">
              <span className="font-headline text-title-lg text-light-on-surface block leading-tight">
                MilkTrack
              </span>
              <span className="font-body text-label-sm text-light-on-surface-variant block truncate">
                {shopName}
              </span>
            </div>
          </Link>
          <div className="flex items-center gap-gutter-xs shrink-0">
            <NavLink
              to="/reports"
              aria-label="Reports"
              className={({ isActive }) =>
                `w-11 h-11 rounded-full inline-flex items-center justify-center transition-colors duration-state-change ${
                  isActive
                    ? 'bg-light-primary-container text-light-on-primary-container'
                    : 'text-light-on-surface-variant hover:bg-light-surface-container-low'
                }`
              }
            >
              <Icon name="bar_chart" className="text-[22px]" />
            </NavLink>
            <NavLink
              to="/settings"
              aria-label="Settings"
              className={({ isActive }) =>
                `w-11 h-11 rounded-full inline-flex items-center justify-center transition-colors duration-state-change ${
                  isActive
                    ? 'bg-light-primary-container text-light-on-primary-container'
                    : 'text-light-on-surface-variant hover:bg-light-surface-container-low'
                }`
              }
            >
              <Icon name="settings" className="text-[22px]" />
            </NavLink>
          </div>
        </header>

        {/* Tablet & Desktop Top Bar (640px+) */}
        <header className="hidden sm:flex bg-light-surface-container-lowest border-b border-light-outline-variant px-gutter-lg lg:px-gutter-xl py-gutter-md items-center justify-between gap-gutter-md">
          <div className="min-w-0">
            <p className="font-label text-label-md text-light-on-surface-variant">{todayLabel}</p>
            <h1 className="font-headline text-headline-lg text-light-on-surface truncate">
              {pageTitle}
            </h1>
          </div>
          <div className="flex items-center gap-gutter-sm shrink-0">
            {pricePerLitre !== undefined && (
              <span className="inline-flex items-center px-3 py-1.5 rounded-full bg-light-primary-container text-light-on-primary-container font-label text-label-md tabular-nums">
                {formatRWF(pricePerLitre)} / litre
              </span>
            )}
            <Link
              to="/deliveries"
              className="min-h-11 px-4 py-2 rounded-md bg-light-primary text-light-on-primary font-label text-label-lg inline-flex items-center gap-2 hover:opacity-95 transition-opacity duration-state-change"
            >
              <Icon name="local_shipping" className="text-[20px]" />
              <span>Today&apos;s deliveries</span>
            </Link>
          </div>
        </header>

        {/* Route Content */}
        <main className="flex-1 px-page-margin py-gutter-lg sm:p-gutter-lg lg:p-gutter-xl pb-24 sm:pb-gutter-xl max-w-6xl w-full mx-auto">
          <Outlet />
        </main>
      </div>

      {/* Phone Bottom Navigation (5 Tabs, < 640px) */}
      <nav
        aria-label="Main navigation"
        className="sm:hidden fixed bottom-0 left-0 right-0 z-30 bg-light-surface-container-lowest border-t border-light-outline-variant"
      >
        <div className="grid grid-cols-5">
          {MOBILE_TABS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                [
                  'min-h-14 py-2 flex flex-col items-center justify-center gap-0.5 transition-colors duration-state-change',
                  isActive ? 'text-light-primary' : 'text-light-on-surface-variant',
                ].join(' ')
              }
            >
              {({ isActive }) => (
                <>
                  <Icon name={item.icon} filled={isActive} className="text-[22px]" />
                  <span className="font-label text-label-sm">{item.label}</span>
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
