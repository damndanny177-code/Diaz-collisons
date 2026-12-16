import { Camera } from 'lucide-react';

export type AppTab = 'dashboard' | 'queue' | 'scanner' | 'database' | 'booth' | 'payments';

interface TopBarProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  onNewScan: () => void;
}

const TAB_TITLES: Record<AppTab, string> = {
  dashboard: 'Overview Workbench',
  scanner: 'AI Damage Scanner',
  booth: 'Virtual Paint Booth',
  database: 'VIN & Spec Lookup',
  queue: 'Shop Queue & Bays',
  payments: 'Checkout & Billing',
};

const NAV_ITEMS: Array<{ id: AppTab; label: string }> = [
  { id: 'dashboard', label: 'Overview' },
  { id: 'scanner', label: 'Scanner' },
  { id: 'booth', label: 'Paint Booth' },
  { id: 'database', label: 'VIN Lookup' },
  { id: 'queue', label: 'Queue' },
  { id: 'payments', label: 'Checkout' },
];

export function TopBar({ activeTab, onSelectTab, onNewScan }: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 bg-white border-b border-slate-200">
      <div className="h-14 px-6 flex items-center justify-between gap-8">
        <div className="flex items-center gap-2 text-sm min-w-0">
          <button
            type="button"
            onClick={() => onSelectTab('dashboard')}
            className="lg:hidden font-display font-bold text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Marque Collision
          </button>
          <span className="hidden lg:inline text-slate-500 whitespace-nowrap">
            Workspace
          </span>
          <span className="text-slate-300" aria-hidden="true">
            /
          </span>
          <span className="font-semibold text-slate-900 truncate">
            {TAB_TITLES[activeTab]}
          </span>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              onSelectTab('scanner');
              onNewScan();
            }}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Camera className="w-3.5 h-3.5" />
            New Damage Scan
          </button>
        </div>
      </div>

      {/* Compact Mobile/Tablet Navigation Strip */}
      <nav
        className="lg:hidden flex items-center gap-1 px-6 py-2 bg-slate-50 border-t border-slate-200 overflow-x-auto text-xs font-medium"
        aria-label="Mobile workspace navigation"
      >
        {NAV_ITEMS.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`px-3 py-1.5 rounded-md whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                active
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/70'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
