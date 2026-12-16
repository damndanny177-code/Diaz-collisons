import { useState } from 'react';
import { Clock, Flame, Printer, Download, Wrench } from 'lucide-react';
import type { DamageAnalysisResult, MaterialCategory } from '../types/autobody';

interface RepairTimelineAndMaterialsProps {
  analysis: DamageAnalysisResult | null;
  isAnalyzing: boolean;
}

const MATERIAL_FILTERS: Array<'All' | MaterialCategory> = [
  'All',
  'Body & Filler',
  'Abrasives & Masking',
  'Coatings & Chemistry',
  'Hardware & Clips',
];

export function RepairTimelineAndMaterials({
  analysis,
  isAnalyzing,
}: RepairTimelineAndMaterialsProps) {
  const [materialFilter, setMaterialFilter] = useState<'All' | MaterialCategory>('All');

  const filteredMaterials =
    analysis?.materials.filter(
      (item) => materialFilter === 'All' || item.category === materialFilter
    ) ?? [];

  const handleExportCsv = () => {
    if (!analysis) return;
    const rows = [
      ['Section', 'Item / Stage', 'Detail / Spec', 'Qty / Man-Hours', 'Unit / Window', 'Notes'],
      [
        'Summary',
        'Total Man-Hours',
        analysis.vehicleSummary,
        String(analysis.totalLaborHours),
        analysis.estimatedShopDays,
        analysis.overallSeverity,
      ],
      ...analysis.repairStages.map((s) => [
        'Repair Stage',
        `${s.stageNumber}. ${s.stageName}`,
        s.technicianRole,
        `${s.manHours} man-hrs (${s.durationHours}h elapsed)`,
        s.dayRange,
        s.description,
      ]),
      ...analysis.materials.map((m) => [
        'Material',
        m.name,
        `${m.category} - ${m.specification}`,
        String(m.quantity),
        m.unit,
        m.notes,
      ]),
    ];

    const csvContent = rows
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'diaz-collision-estimate.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      {/* SECTION 02: MAN-HOURS, REPAIR TIMELINE & PAINT/CLEARCOAT DRYING SPECS */}
      <section id="timeline" className="py-12 border-b border-neutral-200 bg-white">
        <div className="max-w-[1400px] mx-auto px-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-xs font-mono text-neutral-500 mb-1.5">
                02. Labor Allocation &amp; Cure Chemistry
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-neutral-950">
                Man-Hours, Shop Timeline &amp; Paint / Clearcoat Dry Times
              </h2>
            </div>

            {analysis && (
              <div className="flex items-center gap-2 text-xs font-mono text-neutral-600">
                <Clock className="w-3.5 h-3.5 text-[#D9480F]" />
                <span>Estimated Turnaround:</span>
                <span className="font-semibold text-neutral-950">{analysis.estimatedShopDays}</span>
              </div>
            )}
          </div>

          {!analysis ? (
            <div className="p-10 border border-neutral-200 rounded-lg bg-[#F6F6F4] text-center">
              <p className="text-sm font-semibold text-neutral-900">
                {isAnalyzing
                  ? 'Calculating technician man-hours and clearcoat dry cycles...'
                  : 'Run a camera or photo damage scan above to generate man-hours and cure timings.'}
              </p>
            </div>
          ) : (
            <>
              {/* Full-Width 4-Column Man-Hour Summary Strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 border border-neutral-200 rounded-lg divide-y lg:divide-y-0 lg:divide-x divide-neutral-200 bg-[#F6F6F4] mb-8">
                <div className="p-5">
                  <p className="text-xs font-mono text-neutral-500">Total Technician Man-Hours</p>
                  <p className="font-mono text-3xl font-semibold text-neutral-950 tabular-nums mt-1">
                    {analysis.totalLaborHours.toFixed(1)} <span className="text-sm font-normal text-neutral-500">hrs</span>
                  </p>
                  <p className="text-xs text-neutral-600 mt-1">{analysis.estimatedShopDays}</p>
                </div>
                <div className="p-5">
                  <p className="text-xs font-mono text-neutral-500">Body &amp; Metalwork</p>
                  <p className="font-mono text-3xl font-semibold text-neutral-950 tabular-nums mt-1">
                    {analysis.bodyManHours.toFixed(1)} <span className="text-sm font-normal text-neutral-500">hrs</span>
                  </p>
                  <p className="text-xs text-neutral-600 mt-1">Dent pull, shaping &amp; panel fit</p>
                </div>
                <div className="p-5">
                  <p className="text-xs font-mono text-neutral-500">Paint &amp; Clearcoat Refinish</p>
                  <p className="font-mono text-3xl font-semibold text-[#D9480F] tabular-nums mt-1">
                    {analysis.paintManHours.toFixed(1)} <span className="text-sm font-normal text-neutral-500">hrs</span>
                  </p>
                  <p className="text-xs text-neutral-600 mt-1">Prep, prime, spray &amp; wet-polish</p>
                </div>
                <div className="p-5">
                  <p className="text-xs font-mono text-neutral-500">Mechanical &amp; R&amp;I</p>
                  <p className="font-mono text-3xl font-semibold text-neutral-950 tabular-nums mt-1">
                    {analysis.mechanicalManHours.toFixed(1)} <span className="text-sm font-normal text-neutral-500">hrs</span>
                  </p>
                  <p className="text-xs text-neutral-600 mt-1">Trim teardown, reassembly &amp; ADAS</p>
                </div>
              </div>

              {/* 2-Column Split: Repair Stage Schedule (7 cols) + Paint & Clearcoat Drying Specs (5 cols) */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                {/* Repair Stage Schedule */}
                <div className="lg:col-span-7 border border-neutral-200 rounded-lg overflow-hidden">
                  <div className="px-5 py-3.5 bg-[#F6F6F4] border-b border-neutral-200 flex items-center justify-between">
                    <span className="text-sm font-semibold text-neutral-950 flex items-center gap-2">
                      <Wrench className="w-4 h-4 text-neutral-600" />
                      Stage-by-Stage Shop Sequence
                    </span>
                    <span className="text-xs font-mono text-neutral-500">
                      Man-Hours vs. Elapsed Window
                    </span>
                  </div>

                  <div className="divide-y divide-neutral-200">
                    {analysis.repairStages.map((stage) => (
                      <div key={stage.stageNumber} className="p-5 hover:bg-neutral-50/60 transition-colors">
                        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-1.5">
                          <div className="flex items-baseline gap-2.5">
                            <span className="font-mono text-xs font-semibold text-[#D9480F]">
                              0{stage.stageNumber}
                            </span>
                            <h3 className="text-base font-semibold text-neutral-950">
                              {stage.stageName}
                            </h3>
                          </div>
                          <div className="flex items-center gap-3 font-mono text-xs tabular-nums">
                            <span className="font-semibold text-neutral-950">
                              {stage.manHours.toFixed(1)} man-hrs
                            </span>
                            <span className="text-neutral-400">·</span>
                            <span className="text-neutral-600">{stage.dayRange}</span>
                          </div>
                        </div>

                        <p className="text-sm text-neutral-600 leading-relaxed mb-2">
                          {stage.description}
                        </p>
                        <p className="text-xs font-mono text-neutral-500">
                          Assigned Trade: <span className="text-neutral-800">{stage.technicianRole}</span>
                          <span className="mx-2 text-neutral-300">·</span>
                          <span>Booth/Bay Occupancy: {stage.durationHours.toFixed(1)}h</span>
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Paint & Clearcoat Drying Specifications */}
                <div className="lg:col-span-5 bg-[#111315] text-white rounded-lg border border-neutral-800 overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-neutral-800 flex items-center justify-between">
                    <span className="text-sm font-semibold flex items-center gap-2">
                      <Flame className="w-4 h-4 text-[#D9480F]" />
                      Paint &amp; Clearcoat Dry / Cure Specs
                    </span>
                    <span className="text-xs font-mono text-neutral-400">2K Urethane System</span>
                  </div>

                  <div className="divide-y divide-neutral-800">
                    <div className="px-5 py-3.5 flex items-baseline justify-between gap-4">
                      <span className="text-xs text-neutral-400">2K Epoxy / Surfacer Primer Cure</span>
                      <span className="font-mono text-xs font-medium text-neutral-100 text-right tabular-nums">
                        {analysis.paintDryingSpecs.primerCureTime}
                      </span>
                    </div>
                    <div className="px-5 py-3.5 flex items-baseline justify-between gap-4">
                      <span className="text-xs text-neutral-400">Basecoat Flash &amp; Dry Time</span>
                      <span className="font-mono text-xs font-medium text-neutral-100 text-right tabular-nums">
                        {analysis.paintDryingSpecs.basecoatFlashTime}
                      </span>
                    </div>
                    <div className="px-5 py-3.5 flex items-baseline justify-between gap-4">
                      <span className="text-xs text-neutral-400">Clearcoat Flash Between Coats</span>
                      <span className="font-mono text-xs font-medium text-neutral-100 text-right tabular-nums">
                        {analysis.paintDryingSpecs.clearcoatFlashBetweenCoats}
                      </span>
                    </div>
                    <div className="px-5 py-3.5 flex items-baseline justify-between gap-4">
                      <span className="text-xs text-neutral-400">Clearcoat Dust-Free / Tack-Free</span>
                      <span className="font-mono text-xs font-semibold text-[#FF7A45] text-right tabular-nums">
                        {analysis.paintDryingSpecs.clearcoatDustFreeTime}
                      </span>
                    </div>
                    <div className="px-5 py-3.5 flex items-baseline justify-between gap-4">
                      <span className="text-xs text-neutral-400">Forced Booth Bake Cycle</span>
                      <span className="font-mono text-xs font-medium text-neutral-100 text-right tabular-nums">
                        {analysis.paintDryingSpecs.boothBakeCycle}
                      </span>
                    </div>
                    <div className="px-5 py-3.5 flex items-baseline justify-between gap-4">
                      <span className="text-xs text-neutral-400">Ambient Air-Dry (Without Bake)</span>
                      <span className="font-mono text-xs font-medium text-neutral-100 text-right tabular-nums">
                        {analysis.paintDryingSpecs.ambientAirDryTime}
                      </span>
                    </div>
                    <div className="px-5 py-3.5 flex items-baseline justify-between gap-4">
                      <span className="text-xs text-neutral-400">Wet-Sand, Polish &amp; Reassembly</span>
                      <span className="font-mono text-xs font-medium text-neutral-100 text-right tabular-nums">
                        {analysis.paintDryingSpecs.polishAndReassemblyReady}
                      </span>
                    </div>
                    <div className="px-5 py-3.5 flex items-baseline justify-between gap-4 bg-[#181B1F]">
                      <span className="text-xs text-neutral-300 font-medium">
                        Full Crosslink Cure (Car-Wash Safe)
                      </span>
                      <span className="font-mono text-xs font-semibold text-emerald-400 text-right tabular-nums">
                        {analysis.paintDryingSpecs.fullCureWashSafeDays}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </section>

      {/* SECTION 03: MATERIALS & CONSUMABLES BILL OF MATERIALS */}
      <section id="materials" className="py-12 border-b border-neutral-200 bg-[#F6F6F4]">
        <div className="max-w-[1400px] mx-auto px-6">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-6">
            <div>
              <p className="text-xs font-mono text-neutral-500 mb-1.5">
                03. Shop Inventory &amp; Consumables
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-neutral-950">
                Materials Required for Repair
              </h2>
            </div>

            {analysis && (
              <div className="flex flex-wrap items-center gap-3 no-print">
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-neutral-800 bg-white border border-neutral-300 rounded-md hover:bg-neutral-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export CSV
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-neutral-900 rounded-md hover:bg-neutral-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print Work Order
                </button>
              </div>
            )}
          </div>

          {analysis ? (
            <>
              {/* Category Filter Bar */}
              <div className="flex flex-wrap items-center gap-1.5 p-1 bg-neutral-200/75 rounded-lg mb-5 w-fit no-print">
                {MATERIAL_FILTERS.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setMaterialFilter(cat)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      materialFilter === cat
                        ? 'bg-white text-neutral-950 shadow-xs'
                        : 'text-neutral-600 hover:text-neutral-900'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              {/* High-Density Materials Ledger */}
              <div className="bg-white border border-neutral-200 rounded-lg overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-neutral-200 bg-neutral-50 text-xs font-mono text-neutral-500">
                      <th className="py-3 px-4 font-medium">Material / Consumable</th>
                      <th className="py-3 px-4 font-medium">Category</th>
                      <th className="py-3 px-4 font-medium">Specification</th>
                      <th className="py-3 px-4 font-medium text-right">Quantity</th>
                      <th className="py-3 px-4 font-medium">Application Notes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-200 text-sm">
                    {filteredMaterials.map((item) => (
                      <tr key={item.id} className="hover:bg-neutral-50/70 transition-colors">
                        <td className="py-3.5 px-4 font-semibold text-neutral-950">
                          {item.name}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-neutral-600 whitespace-nowrap">
                          {item.category}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs text-neutral-700">
                          {item.specification}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs font-semibold text-neutral-950 text-right tabular-nums whitespace-nowrap">
                          {item.quantity} {item.unit}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-neutral-600 max-w-sm">
                          {item.notes}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <div className="p-10 border border-neutral-200 rounded-lg bg-white text-center">
              <p className="text-sm text-neutral-600">
                Bill of materials populates automatically once an inspection scan finishes.
              </p>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
