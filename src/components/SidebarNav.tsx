import {
  CalendarClock,
  Camera,
  CreditCard,
  Database,
  LayoutDashboard,
  Paintbrush,
} from 'lucide-react';
import type { AppTab } from './TopBar';
import type { FinishType, VinLookupResult } from '../types/autobody';

interface SidebarNavProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  activeVehicle: VinLookupResult;
  activePaintHex: string;
  activePaintName: string;
  activeFinishType: FinishType;
}

const NAV_ITEMS: Array<{
  id: AppTab;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'dashboard', label: 'Overview Workbench', icon: LayoutDashboard },
  { id: 'scanner', label: 'AI Damage Scanner', icon: Camera },
  { id: 'booth', label: 'Virtual Paint Booth', icon: Paintbrush },
  { id: 'database', label: 'VIN & Spec Lookup', icon: Database },
  { id: 'queue', label: 'Shop Queue & Bays', icon: CalendarClock },
  { id: 'payments', label: 'Checkout & Billing', icon: CreditCard },
];

export function SidebarNav({
  activeTab,
  onSelectTab,
  activeVehicle,
  activePaintHex,
  activePaintName,
  activeFinishType,
}: SidebarNavProps) {
  return (
    <aside className="hidden lg:flex w-64 shrink-0 flex-col justify-between bg-white border-r border-slate-200 min-h-screen sticky top-0 h-screen">
      <div>
        <div className="h-14 px-5 border-b border-slate-200 flex items-center">
          <button
            type="button"
            onClick={() => onSelectTab('dashboard')}
            className="text-left cursor-pointer font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Marque Collision
          </button>
        </div>

        <nav className="p-3 space-y-1" aria-label="Primary workspace navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'bg-blue-50 text-blue-800 font-semibold'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? 'text-blue-700' : 'text-slate-400'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Quiet Active Vehicle Summary in Sidebar */}
      <div className="p-4 border-t border-slate-200 space-y-2.5">
        <p className="text-xs font-medium text-slate-500">Active Bay Vehicle</p>
        <p className="text-sm font-bold text-slate-900 truncate">
          {activeVehicle.year} {activeVehicle.make} {activeVehicle.model}
        </p>
        <div className="flex items-center gap-2 text-xs text-slate-600">
          <span
            className="w-3.5 h-3.5 rounded-sm border border-slate-300 shrink-0"
            style={{ backgroundColor: activePaintHex }}
          />
          <span className="truncate">
            {activePaintName} · {activeFinishType}
          </span>
        </div>
        <button
          type="button"
          onClick={() => onSelectTab('database')}
          className="w-full py-2 px-3 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
        >
          Switch Vehicle / VIN
        </button>
      </div>
    </aside>
  );
}
