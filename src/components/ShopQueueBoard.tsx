import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CalendarDays,
  CheckCircle2,
  Clock,
  KeyRound,
  Layers,
  Plus,
  Printer,
  Trash2,
  Wrench,
} from 'lucide-react';
import type { DamageAnalysisResult, VinLookupResult } from '../types/autobody';

export type RepairStage =
  | 'waiting'
  | 'teardown'
  | 'body_bondo'
  | 'primer_prep'
  | 'paint_booth'
  | 'cure_buff'
  | 'reassembly'
  | 'ready';

export type WorkDay = 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat';

export interface ShopQueueVehicle {
  id: string;
  vehicleLabel: string;
  customerName: string;
  category: 'auto' | 'rv';
  scope: string;
  totalHours: number;
  stage: RepairStage;
  keyHook: string;
  keysAtShop: boolean;
  paymentState: 'unpaid_dropoff' | 'half_paid' | 'paid_full';
  dropOffDate: string; // YYYY-MM-DD
  assignedDays: WorkDay[];
  notes: string;
}

interface ShopQueueBoardProps {
  activeVehicle: VinLookupResult;
  analysis: DamageAnalysisResult | null;
}

const STORAGE_KEY = 'diaz_collision_shop_queue_v1';
const SETTINGS_KEY = 'diaz_collision_shop_capacity_v1';

const WORK_DAYS: WorkDay[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const STAGE_META: Record<
  RepairStage,
  { label: string; progress: number; toneClass: string; remainingFactor: number }
> = {
  waiting: {
    label: 'Waiting List (Queued)',
    progress: 0,
    toneClass: 'text-amber-700',
    remainingFactor: 1.0,
  },
  teardown: {
    label: 'Teardown & Inspection',
    progress: 18,
    toneClass: 'text-blue-800',
    remainingFactor: 0.85,
  },
  body_bondo: {
    label: 'Bodywork & Bondo',
    progress: 38,
    toneClass: 'text-blue-800',
    remainingFactor: 0.65,
  },
  primer_prep: {
    label: 'Primer & Block Sand',
    progress: 56,
    toneClass: 'text-indigo-800',
    remainingFactor: 0.48,
  },
  paint_booth: {
    label: 'Paint Booth & Clear',
    progress: 74,
    toneClass: 'text-[#D9480F]',
    remainingFactor: 0.28,
  },
  cure_buff: {
    label: 'Cure, Wet Sand & Buff',
    progress: 86,
    toneClass: 'text-[#D9480F]',
    remainingFactor: 0.14,
  },
  reassembly: {
    label: 'Reassembly & QC',
    progress: 94,
    toneClass: 'text-emerald-700',
    remainingFactor: 0.06,
  },
  ready: {
    label: 'Ready for Pickup',
    progress: 100,
    toneClass: 'text-emerald-700',
    remainingFactor: 0,
  },
};

const STAGE_ORDER: RepairStage[] = [
  'waiting',
  'teardown',
  'body_bondo',
  'primer_prep',
  'paint_booth',
  'cure_buff',
  'reassembly',
  'ready',
];

function todayIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function addShopDays(start: Date, shopDaysToAdd: number): Date {
  const result = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  let remaining = Math.max(0, Math.ceil(shopDaysToAdd));
  while (remaining > 0) {
    result.setDate(result.getDate() + 1);
    // Shop runs Mon–Sat (skip Sunday = 0)
    if (result.getDay() !== 0) {
      remaining -= 1;
    }
  }
  return result;
}

function formatShortDate(date: Date): string {
  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

function getInitialQueue(): ShopQueueVehicle[] {
  const baseDate = todayIso();
  return [
    {
      id: 'q-1',
      vehicleLabel: '2022 Toyota Camry SE',
      customerName: 'R. Morales',
      category: 'auto',
      scope: 'Front-right fender pull, Bondo skim, blend door & bumper',
      totalHours: 14.5,
      stage: 'paint_booth',
      keyHook: 'K-01',
      keysAtShop: true,
      paymentState: 'half_paid',
      dropOffDate: baseDate,
      assignedDays: ['Mon', 'Wed', 'Fri'],
      notes: 'Basecoat laid; clearcoat bake today, buff tomorrow morning.',
    },
    {
      id: 'q-2',
      vehicleLabel: '2021 Ford F-150 XLT',
      customerName: 'D. Alvarez',
      category: 'auto',
      scope: 'Rear quarter bedside crease, filler layout & two-stage clear',
      totalHours: 18.0,
      stage: 'body_bondo',
      keyHook: 'K-02',
      keysAtShop: true,
      paymentState: 'half_paid',
      dropOffDate: baseDate,
      assignedDays: ['Mon', 'Tue', 'Thu'],
      notes: 'Second skim coat curing; block sanding scheduled Thursday.',
    },
    {
      id: 'q-3',
      vehicleLabel: '2020 Winnebago Vista 29VE',
      customerName: 'T. Henderson',
      category: 'rv',
      scope: 'Right-side fiberglass wall gelcoat repair & full-body stripe blend',
      totalHours: 26.0,
      stage: 'primer_prep',
      keyHook: 'K-03',
      keysAtShop: true,
      paymentState: 'paid_full',
      dropOffDate: baseDate,
      assignedDays: ['Tue', 'Thu', 'Sat'],
      notes: 'High-build primer sprayed; RV bay #3 reserved Saturday for booth.',
    },
    {
      id: 'q-4',
      vehicleLabel: '2023 Honda Civic Touring',
      customerName: 'M. Lopez',
      category: 'auto',
      scope: 'Rear bumper replacement, trunk lip dent & tri-coat pearl blend',
      totalHours: 11.0,
      stage: 'teardown',
      keyHook: 'K-04',
      keysAtShop: true,
      paymentState: 'unpaid_dropoff',
      dropOffDate: baseDate,
      assignedDays: ['Wed', 'Fri'],
      notes: 'Bumper cover ordered; keys locked on board pending 50% payment.',
    },
    {
      id: 'q-5',
      vehicleLabel: '2019 Chevrolet Silverado 1500',
      customerName: 'J. Castillo',
      category: 'auto',
      scope: 'Driver door dent, rocker scuff & clearcoat respray',
      totalHours: 12.5,
      stage: 'waiting',
      keyHook: 'K-05',
      keysAtShop: true,
      paymentState: 'unpaid_dropoff',
      dropOffDate: baseDate,
      assignedDays: ['Thu', 'Sat'],
      notes: 'Checked in ($0 drop-off). Waiting for bay rotation slot.',
    },
  ];
}

export function ShopQueueBoard({ activeVehicle, analysis }: ShopQueueBoardProps) {
  const [queue, setQueue] = useState<ShopQueueVehicle[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return getInitialQueue();
  });

  const [activeBays, setActiveBays] = useState<number>(() => {
    try {
      const saved = localStorage.getItem(SETTINGS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (typeof parsed.activeBays === 'number') return parsed.activeBays;
      }
    } catch {
      // ignore
    }
    return 3;
  });

  const [hoursPerBayPerDay, setHoursPerBayPerDay] = useState<number>(() => {
    try {
      const saved = localStorage.getItem(SETTINGS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (typeof parsed.hoursPerBayPerDay === 'number') return parsed.hoursPerBayPerDay;
      }
    } catch {
      // ignore
    }
    return 6.5;
  });

  const [viewMode, setViewMode] = useState<'queue' | 'availability'>('queue');
  const [stageFilter, setStageFilter] = useState<'all' | 'active' | 'waiting' | 'ready'>('all');
  const [showAddForm, setShowAddForm] = useState<boolean>(false);

  // New vehicle intake form state
  const [newVehicleLabel, setNewVehicleLabel] = useState<string>('');
  const [newCustomerName, setNewCustomerName] = useState<string>('');
  const [newCategory, setNewCategory] = useState<'auto' | 'rv'>('auto');
  const [newScope, setNewScope] = useState<string>('');
  const [newHours, setNewHours] = useState<string>('10');
  const [newKeyHook, setNewKeyHook] = useState<string>('');
  const [newKeysAtShop, setNewKeysAtShop] = useState<boolean>(true);
  const [newPaymentState, setNewPaymentState] = useState<
    'unpaid_dropoff' | 'half_paid' | 'paid_full'
  >('unpaid_dropoff');
  const [newAssignedDays, setNewAssignedDays] = useState<WorkDay[]>(['Mon', 'Wed', 'Fri']);
  const [newNotes, setNewNotes] = useState<string>('');
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(queue));
    } catch {
      // ignore
    }
  }, [queue]);

  useEffect(() => {
    try {
      localStorage.setItem(
        SETTINGS_KEY,
        JSON.stringify({ activeBays, hoursPerBayPerDay })
      );
    } catch {
      // ignore
    }
  }, [activeBays, hoursPerBayPerDay]);

  const dailyShopCapacityHrs = Math.max(1, activeBays * hoursPerBayPerDay);

  // Compute realistic parallel staggered schedule for every vehicle in queue
  const scheduledQueue = useMemo(() => {
    const today = new Date();
    // Track bay load in shop-days using a simple greedy parallel bay allocator
    const bayAvailableDay = Array.from({ length: Math.max(1, activeBays) }, () => 0);
    let vehiclesAheadCount = 0;

    return queue.map((item, index) => {
      const meta = STAGE_META[item.stage];
      const remainingHours = Math.round(item.totalHours * meta.remainingFactor * 10) / 10;

      if (item.stage === 'ready') {
        return {
          ...item,
          queuePosition: index + 1,
          vehiclesAhead: 0,
          remainingHours: 0,
          waitDaysToTouch: 0,
          activeRepairDays: 0,
          totalTurnaroundDays: 0,
          estTouchDate: today,
          estReturnDate: today,
          assignedBay: null as number | null,
        };
      }

      // Find the earliest opening bay
      let earliestBayIdx = 0;
      for (let b = 1; b < bayAvailableDay.length; b++) {
        if (bayAvailableDay[b] < bayAvailableDay[earliestBayIdx]) {
          earliestBayIdx = b;
        }
      }

      const isAlreadyInProgress = item.stage !== 'waiting';
      // Because cars are worked on concurrently on staggered days (curing/prep rotation),
      // each vehicle's bench work spans ~1.35x its raw bay-days in calendar shop-days.
      const rawBayDays = remainingHours / Math.max(1, hoursPerBayPerDay);
      const waitDaysToTouch = isAlreadyInProgress
        ? 0
        : Math.max(0.5, Math.round(bayAvailableDay[earliestBayIdx] * 2) / 2);

      // Add a realistic paint/clearcoat dry & cure buffer if not past paint_booth
      const needsPaintCureBuffer =
        item.stage === 'waiting' ||
        item.stage === 'teardown' ||
        item.stage === 'body_bondo' ||
        item.stage === 'primer_prep' ||
        item.stage === 'paint_booth';
      const cureBufferDays = needsPaintCureBuffer ? 1 : 0;

      const staggeredWorkSpanDays = Math.max(
        1,
        Math.ceil(rawBayDays * 1.35 + cureBufferDays)
      );

      // Advance the bay clock by the actual labor hours consumed in that bay
      bayAvailableDay[earliestBayIdx] =
        (isAlreadyInProgress ? 0 : bayAvailableDay[earliestBayIdx]) + rawBayDays;

      const ahead = vehiclesAheadCount;
      vehiclesAheadCount += 1;

      const totalTurnaroundDays = Math.ceil(waitDaysToTouch) + staggeredWorkSpanDays;
      const estTouchDate = addShopDays(today, Math.ceil(waitDaysToTouch));
      const estReturnDate = addShopDays(today, totalTurnaroundDays);

      return {
        ...item,
        queuePosition: index + 1,
        vehiclesAhead: ahead,
        remainingHours,
        waitDaysToTouch,
        activeRepairDays: staggeredWorkSpanDays,
        totalTurnaroundDays,
        estTouchDate,
        estReturnDate,
        assignedBay: earliestBayIdx + 1,
      };
    });
  }, [queue, activeBays, hoursPerBayPerDay]);

  // Estimate for a brand-new incoming vehicle (uses current scanned estimate if available)
  const incomingHours = analysis?.totalLaborHours ?? 10.5;
  const incomingEstimate = useMemo(() => {
    const today = new Date();
    const unfinished = scheduledQueue.filter((v) => v.stage !== 'ready');
    const totalBacklogHours = unfinished.reduce((sum, v) => sum + v.remainingHours, 0);

    // Parallel bay availability after all current queue vehicles
    const bayLoad = Array.from({ length: Math.max(1, activeBays) }, () => 0);
    for (const v of unfinished) {
      let minIdx = 0;
      for (let b = 1; b < bayLoad.length; b++) {
        if (bayLoad[b] < bayLoad[minIdx]) minIdx = b;
      }
      bayLoad[minIdx] += v.remainingHours / Math.max(1, hoursPerBayPerDay);
    }

    const earliestTouchDays = Math.min(...bayLoad);
    const roundedTouchDays = Math.ceil(earliestTouchDays);
    const activeSpanDays = Math.max(
      2,
      Math.ceil((incomingHours / Math.max(1, hoursPerBayPerDay)) * 1.35 + 1)
    );
    const totalDays = roundedTouchDays + activeSpanDays;

    return {
      vehiclesAhead: unfinished.length,
      inProgressCount: unfinished.filter((v) => v.stage !== 'waiting').length,
      waitingCount: unfinished.filter((v) => v.stage === 'waiting').length,
      readyCount: scheduledQueue.filter((v) => v.stage === 'ready').length,
      totalBacklogHours: Math.round(totalBacklogHours * 10) / 10,
      waitDaysToTouch: roundedTouchDays,
      activeSpanDays,
      totalDays,
      touchDate: addShopDays(today, roundedTouchDays),
      returnDate: addShopDays(today, totalDays),
      missingKeysCount: unfinished.filter((v) => !v.keysAtShop).length,
    };
  }, [scheduledQueue, activeBays, hoursPerBayPerDay, incomingHours]);

  const filteredQueue = useMemo(() => {
    if (stageFilter === 'all') return scheduledQueue;
    if (stageFilter === 'active') {
      return scheduledQueue.filter((v) => v.stage !== 'waiting' && v.stage !== 'ready');
    }
    if (stageFilter === 'waiting') {
      return scheduledQueue.filter((v) => v.stage === 'waiting');
    }
    return scheduledQueue.filter((v) => v.stage === 'ready');
  }, [scheduledQueue, stageFilter]);

  const nextHookCode = () => {
    const num = queue.length + 1;
    return `K-${String(num).padStart(2, '0')}`;
  };

  const handleAddScannedVehicle = () => {
    const label = `${activeVehicle.year} ${activeVehicle.make} ${activeVehicle.model}`;
    const detectedScope =
      analysis?.damageZones && analysis.damageZones.length > 0
        ? analysis.damageZones.map((z) => z.zoneName).join(', ')
        : 'Scanned collision repair & refinish';

    const entry: ShopQueueVehicle = {
      id: `q-${Date.now()}`,
      vehicleLabel: label,
      customerName: 'New Intake Customer',
      category: activeVehicle.vehicleCategory === 'rv' ? 'rv' : 'auto',
      scope: detectedScope,
      totalHours: Math.max(1, Math.round((analysis?.totalLaborHours ?? 10.5) * 10) / 10),
      stage: 'waiting',
      keyHook: nextHookCode(),
      keysAtShop: true,
      paymentState: 'unpaid_dropoff',
      dropOffDate: todayIso(),
      assignedDays: ['Tue', 'Thu', 'Sat'],
      notes: 'Added from Camera Damage Scanner. Keys required on hook board.',
    };

    setQueue((prev) => [...prev, entry]);
    setStageFilter('all');
  };

  const handleCreateCustomVehicle = () => {
    if (!newVehicleLabel.trim()) {
      setFormError('Enter the vehicle year, make, and model.');
      return;
    }
    if (!newKeysAtShop) {
      setFormError(
        'Shop policy requires keys to stay at Marque Collision before checking a vehicle into the queue.'
      );
      return;
    }

    const hrs = Math.max(1, Number(newHours) || 8);
    const entry: ShopQueueVehicle = {
      id: `q-${Date.now()}`,
      vehicleLabel: newVehicleLabel.trim(),
      customerName: newCustomerName.trim() || 'Walk-In Customer',
      category: newCategory,
      scope: newScope.trim() || 'Bodywork, prep & refinish',
      totalHours: Math.round(hrs * 10) / 10,
      stage: 'waiting',
      keyHook: newKeyHook.trim() || nextHookCode(),
      keysAtShop: true,
      paymentState: newPaymentState,
      dropOffDate: todayIso(),
      assignedDays: newAssignedDays.length > 0 ? newAssignedDays : ['Mon', 'Wed'],
      notes: newNotes.trim() || 'Keys checked in at counter.',
    };

    setQueue((prev) => [...prev, entry]);
    setNewVehicleLabel('');
    setNewCustomerName('');
    setNewScope('');
    setNewHours('10');
    setNewKeyHook('');
    setNewNotes('');
    setFormError(null);
    setShowAddForm(false);
    setStageFilter('all');
  };

  const moveVehicle = (id: string, direction: -1 | 1) => {
    setQueue((prev) => {
      const idx = prev.findIndex((v) => v.id === id);
      if (idx < 0) return prev;
      const target = idx + direction;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(idx, 1);
      copy.splice(target, 0, moved);
      return copy;
    });
  };

  const updateStage = (id: string, stage: RepairStage) => {
    setQueue((prev) => prev.map((v) => (v.id === id ? { ...v, stage } : v)));
  };

  const toggleKeys = (id: string) => {
    setQueue((prev) =>
      prev.map((v) => (v.id === id ? { ...v, keysAtShop: !v.keysAtShop } : v))
    );
  };

  const toggleWorkDay = (id: string, day: WorkDay) => {
    setQueue((prev) =>
      prev.map((v) => {
        if (v.id !== id) return v;
        const exists = v.assignedDays.includes(day);
        return {
          ...v,
          assignedDays: exists
            ? v.assignedDays.filter((d) => d !== day)
            : WORK_DAYS.filter((d) => d === day || v.assignedDays.includes(d)),
        };
      })
    );
  };

  const toggleNewFormDay = (day: WorkDay) => {
    setNewAssignedDays((prev) =>
      prev.includes(day)
        ? prev.filter((d) => d !== day)
        : WORK_DAYS.filter((d) => d === day || prev.includes(d))
    );
  };

  const removeVehicle = (id: string) => {
    setQueue((prev) => prev.filter((v) => v.id !== id));
  };

  return (
    <section id="shop-queue" className="py-14 border-b border-neutral-300/80 bg-[#F6F6F4]/80">
      <div className="max-w-[1400px] mx-auto px-6">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
          <div>
            <p className="text-xs font-mono text-neutral-500 mb-1.5">
              05. Live Shop Queue, Wait-Time Estimator &amp; Availability Board
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-neutral-950">
              Shop Waiting List &amp; Realistic Turnaround Schedule
            </h2>
            <p className="text-sm text-neutral-600 mt-1.5 max-w-2xl">
              Gives customers a realistic estimate of when their vehicle will first be touched and returned based on how many cars and RVs are ahead in line. All vehicles are put together in one master board with live progress, assigned work days, and mandatory key-hook tracking.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0 no-print">
            <button
              type="button"
              onClick={handleAddScannedVehicle}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#D9480F] hover:bg-[#C23D0A] rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Queue Active Scan ({incomingHours}h)
            </button>
            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-neutral-950 bg-white hover:bg-neutral-100 border border-neutral-300 rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              {showAddForm ? 'Close Form' : 'Add Vehicle / RV'}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-neutral-800 bg-white hover:bg-neutral-100 border border-neutral-300 rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Print Board
            </button>
          </div>
        </div>

        {/* Realistic Wait-Time & Parallel Shop Notice Dark Band */}
        <div className="bg-[#111315] text-white border border-neutral-800 rounded-lg overflow-hidden mb-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-neutral-800">
            {/* Key Estimate Metrics for Next Vehicle */}
            <div className="lg:col-span-8 p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <p className="text-xs font-mono text-[#FF7A45]">
                  Realistic Estimate for Next Drop-Off · {activeVehicle.year} {activeVehicle.make}{' '}
                  {activeVehicle.model} ({incomingHours} est. man-hrs)
                </p>
                <span className="text-xs font-mono text-neutral-400 tabular-nums">
                  {dailyShopCapacityHrs.toFixed(1)} hrs/day shop capacity
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-5">
                <div>
                  <p className="text-[11px] font-mono text-neutral-400">Vehicles Ahead</p>
                  <p className="font-mono text-3xl font-bold text-white tabular-nums mt-1">
                    {incomingEstimate.vehiclesAhead}
                  </p>
                  <p className="text-[11px] text-neutral-400 mt-0.5 tabular-nums">
                    {incomingEstimate.inProgressCount} active · {incomingEstimate.waitingCount} queued
                  </p>
                </div>

                <div>
                  <p className="text-[11px] font-mono text-neutral-400">Wait Until Touched</p>
                  <p className="font-mono text-3xl font-bold text-amber-400 tabular-nums mt-1">
                    {incomingEstimate.waitDaysToTouch === 0
                      ? 'Today'
                      : `${incomingEstimate.waitDaysToTouch}d`}
                  </p>
                  <p className="text-[11px] text-neutral-400 mt-0.5">
                    Est. {formatShortDate(incomingEstimate.touchDate)}
                  </p>
                </div>

                <div>
                  <p className="text-[11px] font-mono text-neutral-400">Est. Return Date</p>
                  <p className="font-mono text-2xl sm:text-3xl font-bold text-emerald-400 tabular-nums mt-1">
                    {incomingEstimate.totalDays}d
                  </p>
                  <p className="text-[11px] text-neutral-400 mt-0.5">
                    {formatShortDate(incomingEstimate.returnDate)}
                  </p>
                </div>

                <div>
                  <p className="text-[11px] font-mono text-neutral-400">Open Backlog</p>
                  <p className="font-mono text-3xl font-bold text-white tabular-nums mt-1">
                    {incomingEstimate.totalBacklogHours}h
                  </p>
                  <p className="text-[11px] text-neutral-400 mt-0.5 tabular-nums">
                    {incomingEstimate.readyCount} ready for pickup
                  </p>
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-neutral-300">
                <div className="flex items-start gap-2">
                  <Layers className="w-4 h-4 text-[#FF7A45] shrink-0 mt-0.5" />
                  <p className="leading-relaxed">
                    <strong className="text-white">How our shop works:</strong> Multiple vehicles are worked on <strong className="text-white">at the same time, just on different days</strong> (staggered across teardown, Bondo cure, primer sanding, paint booth, and buffing) so drying times never stall the rest of the line.
                  </p>
                </div>
              </div>
            </div>

            {/* Adjustable Shop Capacity Controls + Mandatory Key Rule */}
            <div className="lg:col-span-4 p-6 bg-[#171A1E] flex flex-col justify-between gap-4">
              <div>
                <p className="text-xs font-mono text-neutral-400 mb-3">
                  Shop Capacity Controls (Mon–Sat)
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-neutral-300 mb-1">
                      Active Bays / Lanes
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={12}
                      value={activeBays}
                      onChange={(e) =>
                        setActiveBays(Math.max(1, Math.min(12, Number(e.target.value) || 1)))
                      }
                      className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#111315] border border-neutral-700 rounded-md text-white focus:outline-none focus:border-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-neutral-300 mb-1">
                      Work Hrs / Bay / Day
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={16}
                      step={0.5}
                      value={hoursPerBayPerDay}
                      onChange={(e) =>
                        setHoursPerBayPerDay(
                          Math.max(1, Math.min(16, Number(e.target.value) || 1))
                        )
                      }
                      className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#111315] border border-neutral-700 rounded-md text-white focus:outline-none focus:border-white"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-neutral-800 flex items-start gap-2.5 text-xs">
                <KeyRound className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-white">
                    Keys Required to Stay at the Shop
                  </p>
                  <p className="text-neutral-400 mt-0.5 leading-relaxed">
                    All queued vehicles must leave keys on our key board so techs can rotate cars between bays, prep, and the paint booth on their assigned days.
                  </p>
                  {incomingEstimate.missingKeysCount > 0 && (
                    <p className="text-amber-400 font-mono mt-1.5">
                      Attention: {incomingEstimate.missingKeysCount} active vehicle(s) missing keys on site.
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Add Vehicle / RV Form Drawer */}
        {showAddForm && (
          <div className="mb-8 bg-white border border-neutral-300 rounded-lg p-6 no-print">
            <div className="flex items-center justify-between gap-4 mb-4">
              <h3 className="font-display text-lg font-bold text-neutral-950">
                Check In Vehicle to Master Queue
              </h3>
              <span className="text-xs font-mono text-neutral-500">
                Position #{queue.length + 1} · Hook {newKeyHook.trim() || nextHookCode()}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-semibold text-neutral-800 mb-1">
                  Year, Make &amp; Model
                </label>
                <input
                  type="text"
                  value={newVehicleLabel}
                  onChange={(e) => setNewVehicleLabel(e.target.value)}
                  placeholder="e.g. 2021 Nissan Altima SR"
                  className="w-full px-3 py-2 text-sm bg-[#F6F6F4] border border-neutral-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-800 mb-1">
                  Customer Name
                </label>
                <input
                  type="text"
                  value={newCustomerName}
                  onChange={(e) => setNewCustomerName(e.target.value)}
                  placeholder="e.g. C. Ramirez"
                  className="w-full px-3 py-2 text-sm bg-[#F6F6F4] border border-neutral-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-800 mb-1">
                  Vehicle Type
                </label>
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value as 'auto' | 'rv')}
                  className="w-full px-3 py-2 text-sm bg-[#F6F6F4] border border-neutral-300 rounded-md"
                >
                  <option value="auto">Car / Truck / SUV</option>
                  <option value="rv">Recreational Vehicle (RV)</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-neutral-800 mb-1">
                    Est. Hours
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={200}
                    step={0.5}
                    value={newHours}
                    onChange={(e) => setNewHours(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#F6F6F4] border border-neutral-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-800 mb-1">
                    Key Hook #
                  </label>
                  <input
                    type="text"
                    value={newKeyHook}
                    onChange={(e) => setNewKeyHook(e.target.value)}
                    placeholder={nextHookCode()}
                    className="w-full px-3 py-2 text-sm font-mono bg-[#F6F6F4] border border-neutral-300 rounded-md"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 mt-4">
              <div className="lg:col-span-5">
                <label className="block text-xs font-semibold text-neutral-800 mb-1">
                  Repair Scope / Damaged Panels
                </label>
                <input
                  type="text"
                  value={newScope}
                  onChange={(e) => setNewScope(e.target.value)}
                  placeholder="Front bumper, right fender Bondo & clearcoat blend"
                  className="w-full px-3 py-2 text-sm bg-[#F6F6F4] border border-neutral-300 rounded-md"
                />
              </div>
              <div className="lg:col-span-3">
                <label className="block text-xs font-semibold text-neutral-800 mb-1">
                  Payment Status at Drop-Off
                </label>
                <select
                  value={newPaymentState}
                  onChange={(e) =>
                    setNewPaymentState(
                      e.target.value as 'unpaid_dropoff' | 'half_paid' | 'paid_full'
                    )
                  }
                  className="w-full px-3 py-2 text-sm bg-[#F6F6F4] border border-neutral-300 rounded-md"
                >
                  <option value="unpaid_dropoff">$0 Drop-Off (14-Day Grace)</option>
                  <option value="half_paid">50% Half / 2nd Payment Paid</option>
                  <option value="paid_full">Paid in Full</option>
                </select>
              </div>
              <div className="lg:col-span-4">
                <label className="block text-xs font-semibold text-neutral-800 mb-1">
                  Assigned Work Days
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {WORK_DAYS.map((day) => {
                    const selected = newAssignedDays.includes(day);
                    return (
                      <button
                        key={day}
                        type="button"
                        onClick={() => toggleNewFormDay(day)}
                        className={`px-2.5 py-1.5 text-xs font-mono rounded border transition-colors cursor-pointer ${
                          selected
                            ? 'bg-neutral-950 text-white border-neutral-950'
                            : 'bg-[#F6F6F4] text-neutral-700 border-neutral-300 hover:border-neutral-500'
                        }`}
                      >
                        {day}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="mt-4">
              <label className="block text-xs font-semibold text-neutral-800 mb-1">
                Shop Notes (Optional)
              </label>
              <input
                type="text"
                value={newNotes}
                onChange={(e) => setNewNotes(e.target.value)}
                placeholder="Waiting on aftermarket fender, paint code check, customer call-back note..."
                className="w-full px-3 py-2 text-sm bg-[#F6F6F4] border border-neutral-300 rounded-md"
              />
            </div>

            <div className="mt-4 pt-4 border-t border-neutral-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <label className="flex items-center gap-2 text-xs font-medium text-neutral-900 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newKeysAtShop}
                  onChange={(e) => {
                    setNewKeysAtShop(e.target.checked);
                    if (e.target.checked) setFormError(null);
                  }}
                  className="accent-[#D9480F]"
                />
                <span>
                  Confirm vehicle keys have been handed in and tagged to stay at Marque Collision (Required)
                </span>
              </label>

              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddForm(false);
                    setFormError(null);
                  }}
                  className="px-4 py-2 text-xs font-semibold text-neutral-700 bg-neutral-100 hover:bg-neutral-200 rounded-md cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleCreateCustomVehicle}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#D9480F] hover:bg-[#C23D0A] rounded-md cursor-pointer"
                >
                  Add to Shop Queue
                </button>
              </div>
            </div>

            {formError && (
              <p className="mt-3 text-xs font-medium text-red-700">{formError}</p>
            )}
          </div>
        )}

        {/* View Switcher & Stage Filters */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5 no-print">
          <div className="inline-flex items-center p-1 bg-white border border-neutral-300 rounded-lg self-start">
            <button
              type="button"
              onClick={() => setViewMode('queue')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                viewMode === 'queue'
                  ? 'bg-neutral-950 text-white'
                  : 'text-neutral-600 hover:text-neutral-950'
              }`}
            >
              <Wrench className="w-3.5 h-3.5" />
              Master Queue &amp; Progress ({queue.length})
            </button>
            <button
              type="button"
              onClick={() => setViewMode('availability')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                viewMode === 'availability'
                  ? 'bg-neutral-950 text-white'
                  : 'text-neutral-600 hover:text-neutral-950'
              }`}
            >
              <CalendarDays className="w-3.5 h-3.5" />
              Day-by-Day Availability
            </button>
          </div>

          {viewMode === 'queue' && (
            <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-white border border-neutral-300 rounded-lg self-start sm:self-auto">
              {(
                [
                  { id: 'all', label: `All (${queue.length})` },
                  { id: 'active', label: `Being Worked On (${incomingEstimate.inProgressCount})` },
                  { id: 'waiting', label: `Waiting List (${incomingEstimate.waitingCount})` },
                  { id: 'ready', label: `Ready (${incomingEstimate.readyCount})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStageFilter(tab.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    stageFilter === tab.id
                      ? 'bg-[#F6F6F4] text-neutral-950 font-semibold'
                      : 'text-neutral-600 hover:text-neutral-950'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* VIEW 1: Master Vehicle Queue & Live Progress List */}
        {viewMode === 'queue' ? (
          <div className="bg-white border border-neutral-300 rounded-lg overflow-hidden divide-y divide-neutral-200">
            {filteredQueue.length === 0 ? (
              <div className="p-10 text-center text-sm text-neutral-500">
                No vehicles match this filter right now.
              </div>
            ) : (
              filteredQueue.map((item) => {
                const meta = STAGE_META[item.stage];
                const fullIdx = queue.findIndex((q) => q.id === item.id);
                return (
                  <div key={item.id} className="p-5 hover:bg-[#FAF9F7] transition-colors">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                      {/* Queue # + Reorder + Primary Info */}
                      <div className="lg:col-span-5 flex items-start gap-3.5">
                        <div className="flex flex-col items-center shrink-0 pt-0.5">
                          <span className="font-mono text-sm font-bold text-neutral-950 tabular-nums">
                            #{item.queuePosition}
                          </span>
                          <div className="flex flex-col gap-0.5 mt-1 no-print">
                            <button
                              type="button"
                              disabled={fullIdx <= 0}
                              onClick={() => moveVehicle(item.id, -1)}
                              aria-label="Move vehicle up in queue"
                              className="p-0.5 text-neutral-500 hover:text-neutral-950 disabled:opacity-25 cursor-pointer"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={fullIdx >= queue.length - 1}
                              onClick={() => moveVehicle(item.id, 1)}
                              aria-label="Move vehicle down in queue"
                              className="p-0.5 text-neutral-500 hover:text-neutral-950 disabled:opacity-25 cursor-pointer"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-xs text-neutral-500 font-mono">
                            <span>{item.category === 'rv' ? 'RV' : 'AUTO'}</span>
                            <span aria-hidden="true">·</span>
                            <span>{item.customerName}</span>
                            <span aria-hidden="true">·</span>
                            <span>
                              {item.paymentState === 'paid_full'
                                ? 'Paid Full'
                                : item.paymentState === 'half_paid'
                                  ? '50% Paid'
                                  : '$0 Drop-Off'}
                            </span>
                            {item.assignedBay && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>Bay {item.assignedBay}</span>
                              </>
                            )}
                          </div>

                          <h3 className="font-display text-lg font-bold text-neutral-950 mt-0.5">
                            {item.vehicleLabel}
                          </h3>
                          <p className="text-xs text-neutral-700 mt-0.5 leading-relaxed">
                            {item.scope}
                          </p>
                          {item.notes && (
                            <p className="text-[11px] text-neutral-500 mt-1">
                              Note: {item.notes}
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Stage & Progress Bar */}
                      <div className="lg:col-span-3 space-y-2">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className={`font-semibold ${meta.toneClass}`}>
                            {meta.label}
                          </span>
                          <span className="font-mono font-bold text-neutral-950 tabular-nums">
                            {meta.progress}%
                          </span>
                        </div>

                        <div className="w-full h-2 bg-neutral-200 rounded-sm overflow-hidden">
                          <div
                            className={`h-full transition-all duration-300 ${
                              item.stage === 'ready'
                                ? 'bg-emerald-600'
                                : item.stage === 'waiting'
                                  ? 'bg-amber-500'
                                  : 'bg-[#D9480F]'
                            }`}
                            style={{ width: `${Math.max(item.stage === 'waiting' ? 4 : 0, meta.progress)}%` }}
                          />
                        </div>

                        <select
                          value={item.stage}
                          onChange={(e) =>
                            updateStage(item.id, e.target.value as RepairStage)
                          }
                          aria-label={`Update repair stage for ${item.vehicleLabel}`}
                          className="w-full px-2.5 py-1.5 text-xs bg-[#F6F6F4] border border-neutral-300 rounded-md text-neutral-900 no-print"
                        >
                          {STAGE_ORDER.map((st) => (
                            <option key={st} value={st}>
                              {STAGE_META[st].label} ({STAGE_META[st].progress}%)
                            </option>
                          ))}
                        </select>

                        {/* Staggered Work Days Row */}
                        <div className="flex items-center gap-1 pt-0.5">
                          <span className="text-[10px] font-mono text-neutral-500 mr-1">
                            Days:
                          </span>
                          {WORK_DAYS.map((day) => {
                            const on = item.assignedDays.includes(day);
                            return (
                              <button
                                key={day}
                                type="button"
                                onClick={() => toggleWorkDay(item.id, day)}
                                className={`px-1.5 py-0.5 text-[10px] font-mono rounded transition-colors cursor-pointer ${
                                  on
                                    ? 'bg-neutral-900 text-white'
                                    : 'bg-neutral-100 text-neutral-400 hover:text-neutral-700'
                                }`}
                              >
                                {day.slice(0, 2)}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Realistic Wait / Return Timing */}
                      <div className="lg:col-span-2 text-xs space-y-1 font-mono tabular-nums">
                        {item.stage === 'ready' ? (
                          <div className="flex items-center gap-1.5 text-emerald-700 font-semibold">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Complete · Ready</span>
                          </div>
                        ) : (
                          <>
                            <p className="text-neutral-500">
                              Ahead:{' '}
                              <span className="text-neutral-950 font-semibold">
                                {item.vehiclesAhead}{' '}
                                {item.vehiclesAhead === 1 ? 'vehicle' : 'vehicles'}
                              </span>
                            </p>
                            <p className="text-neutral-500 flex items-center gap-1">
                              <Clock className="w-3 h-3 text-[#D9480F]" />
                              {item.stage === 'waiting' ? (
                                <span>
                                  Touch:{' '}
                                  <strong className="text-amber-700">
                                    ~{Math.ceil(item.waitDaysToTouch)}d
                                  </strong>{' '}
                                  ({formatShortDate(item.estTouchDate)})
                                </span>
                              ) : (
                                <span>
                                  Status: <strong className="text-neutral-950">Active now</strong>
                                </span>
                              )}
                            </p>
                            <p className="text-neutral-500">
                              Rem. Hrs:{' '}
                              <span className="text-neutral-950 font-semibold">
                                {item.remainingHours}h / {item.totalHours}h
                              </span>
                            </p>
                            <p className="text-neutral-700 pt-0.5">
                              Return:{' '}
                              <strong className="text-neutral-950">
                                {formatShortDate(item.estReturnDate)}
                              </strong>
                            </p>
                          </>
                        )}
                      </div>

                      {/* Mandatory Keys Check + Remove */}
                      <div className="lg:col-span-2 flex lg:flex-col items-center lg:items-end justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => toggleKeys(item.id)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-mono font-semibold rounded border transition-colors cursor-pointer ${
                            item.keysAtShop
                              ? 'bg-neutral-950 text-white border-neutral-950'
                              : 'bg-amber-50 text-amber-900 border-amber-400'
                          }`}
                        >
                          <KeyRound className="w-3 h-3" />
                          {item.keysAtShop
                            ? `Keys: ${item.keyHook}`
                            : 'Keys Missing!'}
                        </button>

                        <button
                          type="button"
                          onClick={() => removeVehicle(item.id)}
                          className="no-print inline-flex items-center gap-1 text-[11px] text-neutral-500 hover:text-red-700 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          Remove
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        ) : (
          /* VIEW 2: Day-by-Day Availability & Parallel Rotation Board */
          <div className="bg-white border border-neutral-300 rounded-lg overflow-hidden">
            <div className="px-5 py-3.5 bg-[#FAF9F7] border-b border-neutral-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-neutral-600">
              <span>
                Weekly parallel rotation across <strong className="text-neutral-950">{activeBays} active bays</strong> — click any day under a car in the Master Queue to adjust its rotation.
              </span>
              <span className="font-mono text-neutral-500 tabular-nums">
                Open Slot = Fewer than {activeBays} vehicles scheduled that day
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 divide-y sm:divide-y-0 sm:divide-x divide-neutral-200">
              {WORK_DAYS.map((day) => {
                const dayVehicles = scheduledQueue.filter(
                  (v) => v.stage !== 'ready' && v.assignedDays.includes(day)
                );
                const openSlots = Math.max(0, activeBays - dayVehicles.length);
                const isOverbooked = dayVehicles.length > activeBays;

                return (
                  <div key={day} className="p-4 flex flex-col min-h-[260px]">
                    <div className="flex items-baseline justify-between pb-3 mb-3 border-b border-neutral-200">
                      <h3 className="font-display text-lg font-bold text-neutral-950">
                        {day}
                      </h3>
                      <span
                        className={`text-[11px] font-mono tabular-nums font-semibold ${
                          isOverbooked
                            ? 'text-amber-700'
                            : openSlots > 0
                              ? 'text-emerald-700'
                              : 'text-neutral-500'
                        }`}
                      >
                        {isOverbooked
                          ? `${dayVehicles.length}/${activeBays} busy`
                          : openSlots > 0
                            ? `${openSlots} open`
                            : 'Full'}
                      </span>
                    </div>

                    <div className="space-y-3 flex-1">
                      {dayVehicles.length === 0 ? (
                        <p className="text-xs text-neutral-400">
                          All {activeBays} bays open for intake or paint cure.
                        </p>
                      ) : (
                        dayVehicles.map((v) => {
                          const meta = STAGE_META[v.stage];
                          return (
                            <div
                              key={v.id}
                              className="pb-3 border-b border-neutral-100 last:border-b-0 last:pb-0"
                            >
                              <div className="flex items-center justify-between text-[10px] font-mono text-neutral-500">
                                <span>
                                  #{v.queuePosition} · {v.keyHook}
                                </span>
                                <span className="tabular-nums">{meta.progress}%</span>
                              </div>
                              <p className="text-xs font-bold text-neutral-950 mt-0.5 leading-snug">
                                {v.vehicleLabel}
                              </p>
                              <p className={`text-[11px] mt-0.5 ${meta.toneClass}`}>
                                {meta.label}
                              </p>
                              <div className="w-full h-1 bg-neutral-200 rounded-sm overflow-hidden mt-1.5">
                                <div
                                  className="h-full bg-[#D9480F]"
                                  style={{ width: `${Math.max(6, meta.progress)}%` }}
                                />
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>

                    {openSlots > 0 && (
                      <div className="mt-4 pt-2.5 border-t border-dashed border-neutral-300 text-[11px] font-mono text-emerald-700">
                        + {openSlots} {openSlots === 1 ? 'bay' : 'bays'} available
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
