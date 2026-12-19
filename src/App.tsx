import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  BookmarkCheck,
  Calendar,
  CalendarDays,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  Download,
  Package,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { AnnualProjectionTab } from './components/AnnualProjectionTab';
import { ArcGauge } from './components/ArcGauge';
import { ConfigDrawer } from './components/ConfigDrawer';
import { DailyCapacityGrid } from './components/DailyCapacityGrid';
import { DailyFlowChart } from './components/DailyFlowChart';
import { DailyHeatmap } from './components/DailyHeatmap';
import { ExecutiveSummarySidebar } from './components/ExecutiveSummarySidebar';
import { InteractiveCard } from './components/InteractiveCard';
import { MonthlyComparisonPanel } from './components/MonthlyComparisonPanel';
import { NewPlanModal } from './components/NewPlanModal';
import { OccupancyProjectionChart } from './components/OccupancyProjectionChart';
import { OutboundMixDonut } from './components/OutboundMixDonut';
import { QuickRegisterPanel } from './components/QuickRegisterPanel';
import type {
  AnnualProjectionBundle,
  AnnualProjectionConfig,
  AnnualProjectionRow,
  DailyEntry,
  FacilitySettings,
  ForecastPlan,
  ForecastScenario,
  MonthlyPlanSummary,
  PlanBundle,
  UnitMode,
} from './types/forecast';
import {
  computeScenario,
  formatInt,
  toUnitNumber,
} from './utils/calculations';

const MONTHS_2026 = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

export default function App() {
  const [mainTab, setMainTab] = useState<'annual' | 'daily'>('annual');
  const [selectedYear, setSelectedYear] = useState<'2026' | '2027'>('2026');
  const [selectedMonthIndex, setSelectedMonthIndex] = useState<number | 'all'>('all');
  const [annual, setAnnual] = useState<AnnualProjectionBundle | null>(null);
  const [settings, setSettings] = useState<FacilitySettings | null>(null);
  const [plans, setPlans] = useState<ForecastPlan[]>([]);
  const [monthlySummaries, setMonthlySummaries] = useState<MonthlyPlanSummary[]>([]);
  const [activePlanId, setActivePlanId] = useState<string>('');
  const [bundle, setBundle] = useState<PlanBundle | null>(null);
  const [activeScenarioId, setActiveScenarioId] = useState<string>('');
  const [unitMode, setUnitMode] = useState<UnitMode>('pcs');
  const [selectedDayNum, setSelectedDayNum] = useState<number | null>(2);
  const [showConfigDrawer, setShowConfigDrawer] = useState(false);
  const [showNewPlanModal, setShowNewPlanModal] = useState(false);
  const [showSnapshotModal, setShowSnapshotModal] = useState(false);
  const [snapshotLabel, setSnapshotLabel] = useState('');
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [hoveredGauge, setHoveredGauge] = useState<number | null>(null);

  const notify = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2800);
  }, []);

  const refreshMonthlySummaries = useCallback(async () => {
    const res = await fetch('/api/plans-summary');
    if (res.ok) {
      const data: MonthlyPlanSummary[] = await res.json();
      setMonthlySummaries(data);
    }
  }, []);

  const loadPlanBundle = useCallback(async (planId: string) => {
    const res = await fetch(`/api/plans/${encodeURIComponent(planId)}`);
    if (!res.ok) throw new Error('No se pudo cargar el período seleccionado.');
    const data: PlanBundle = await res.json();
    setBundle(data);
    setActiveScenarioId((prev) =>
      data.scenarios.some((s) => s.id === prev) ? prev : data.scenarios[0]?.id ?? ''
    );
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function bootstrap() {
      try {
        setLoading(true);
        const [setRes, plansRes, summaryRes, annualRes] = await Promise.all([
          fetch('/api/settings'),
          fetch('/api/plans'),
          fetch('/api/plans-summary'),
          fetch('/api/annual'),
        ]);
        if (!setRes.ok || !plansRes.ok) {
          throw new Error('Error conectando con la base de datos SQLite.');
        }
        const setJson: FacilitySettings = await setRes.json();
        const plansJson: ForecastPlan[] = await plansRes.json();
        const summaryJson: MonthlyPlanSummary[] = summaryRes.ok
          ? await summaryRes.json()
          : [];
        const annualJson: AnnualProjectionBundle | null = annualRes.ok
          ? await annualRes.json()
          : null;
        if (cancelled) return;

        setSettings(setJson);
        setPlans(plansJson);
        setMonthlySummaries(summaryJson);
        setAnnual(annualJson);

        const initialId = plansJson[0]?.id;
        if (initialId) {
          setActivePlanId(initialId);
          await loadPlanBundle(initialId);
        }
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : 'Error inicializando aplicación.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    bootstrap();
    return () => {
      cancelled = true;
    };
  }, [loadPlanBundle]);

  const handleSelectPlan = async (planId: string) => {
    setActivePlanId(planId);
    setSelectedDayNum(1);
    const matched = plans.find((p) => p.id === planId);
    if (matched) {
      if (matched.year === 2026 || matched.year === 2027) {
        setSelectedYear(String(matched.year) as '2026' | '2027');
      }
      setSelectedMonthIndex(matched.monthIndex);
    }
    await loadPlanBundle(planId);
  };

  const handleHeaderYearChange = async (yr: '2026' | '2027') => {
    setSelectedYear(yr);
    setSelectedMonthIndex('all');
    const yrPlan = plans.find((p) => p.year === Number(yr));
    if (yrPlan && mainTab === 'daily') {
      setActivePlanId(yrPlan.id);
      await loadPlanBundle(yrPlan.id);
    }
  };

  const handleHeaderMonthChange = async (month: number | 'all') => {
    setSelectedMonthIndex(month);
    if (month !== 'all') {
      const match = plans.find(
        (p) => p.year === Number(selectedYear) && p.monthIndex === month
      );
      if (match) {
        setActivePlanId(match.id);
        await loadPlanBundle(match.id);
      }
    }
  };

  const handleStepMonth = (dir: -1 | 1) => {
    const maxMonth = selectedYear === '2027' ? 2 : 12;
    if (selectedMonthIndex === 'all') {
      handleHeaderMonthChange(dir === 1 ? 1 : maxMonth);
      return;
    }
    const next = selectedMonthIndex + dir;
    if (next < 1 || next > maxMonth) {
      handleHeaderMonthChange('all');
    } else {
      handleHeaderMonthChange(next);
    }
  };

  const handleUpdateAnnualConfig = async (patch: Partial<AnnualProjectionConfig>) => {
    const res = await fetch('/api/annual/config', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      const updated: AnnualProjectionBundle = await res.json();
      setAnnual(updated);
      notify('Capacidades anuales actualizadas en SQLite.');
    }
  };

  const handleUpdateAnnualRow = async (
    rowId: string,
    patch: Partial<AnnualProjectionRow>
  ) => {
    const res = await fetch(`/api/annual/rows/${encodeURIComponent(rowId)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      const updated: AnnualProjectionBundle = await res.json();
      setAnnual(updated);
      notify('Proyección mensual guardada en base de datos.');
    }
  };

  const results = useMemo(() => {
    if (!bundle || !settings) return [];
    return bundle.scenarios.map((sc) =>
      computeScenario(bundle.plan, sc, bundle.days, settings)
    );
  }, [bundle, settings]);

  const activeResult = useMemo(
    () => results.find((r) => r.scenario.id === activeScenarioId) ?? results[0],
    [results, activeScenarioId]
  );

  const handleUpdateDay = async (
    dayNum: number,
    patch: Partial<Pick<DailyEntry, 'isWorkingDay' | 'inboundPcs' | 'b2bPcs' | 'b2cPcs' | 'notes'>>
  ) => {
    if (!bundle) return;
    const res = await fetch(`/api/plans/${encodeURIComponent(bundle.plan.id)}/days`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ entries: [{ dayNum, ...patch }] }),
    });
    if (res.ok) {
      const updated: PlanBundle = await res.json();
      setBundle(updated);
      await refreshMonthlySummaries();
      notify(`Día ${String(dayNum).padStart(2, '0')} guardado en base de datos.`);
    }
  };

  const handleBatchUpdateDays = async (
    entries: Array<{
      dayNum: number;
      inboundPcs?: number;
      b2bPcs?: number;
      b2cPcs?: number;
    }>
  ) => {
    if (!bundle) return;
    const res = await fetch(`/api/plans/${encodeURIComponent(bundle.plan.id)}/days`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ entries }),
    });
    if (res.ok) {
      const updated: PlanBundle = await res.json();
      setBundle(updated);
      await refreshMonthlySummaries();
      notify('Registros importados y guardados en SQLite.');
    }
  };

  const handleUpsertScenario = async (
    scenario: Partial<ForecastScenario> & { id?: string }
  ) => {
    if (!bundle) return;
    const url = scenario.id
      ? `/api/plans/${encodeURIComponent(bundle.plan.id)}/scenarios/${encodeURIComponent(scenario.id)}`
      : `/api/plans/${encodeURIComponent(bundle.plan.id)}/scenarios`;
    const method = scenario.id ? 'PUT' : 'POST';
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(scenario),
    });
    if (res.ok) {
      const updated: PlanBundle = await res.json();
      setBundle(updated);
      await refreshMonthlySummaries();
      notify('Escenario actualizado.');
    }
  };

  const handleDeleteScenario = async (scenarioId: string) => {
    if (!bundle) return;
    const res = await fetch(
      `/api/plans/${encodeURIComponent(bundle.plan.id)}/scenarios/${encodeURIComponent(scenarioId)}`,
      { method: 'DELETE' }
    );
    if (res.ok) {
      const updated: PlanBundle = await res.json();
      setBundle(updated);
      if (activeScenarioId === scenarioId) {
        setActiveScenarioId(updated.scenarios[0]?.id ?? '');
      }
      await refreshMonthlySummaries();
      notify('Escenario eliminado.');
    }
  };

  const handleSaveSettings = async (patch: Partial<FacilitySettings>) => {
    const res = await fetch('/api/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      const updated: FacilitySettings = await res.json();
      setSettings(updated);
    }
  };

  const handleSavePlanMeta = async (patch: Partial<ForecastPlan>) => {
    if (!bundle) return;
    const res = await fetch(`/api/plans/${encodeURIComponent(bundle.plan.id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      const updated: PlanBundle = await res.json();
      setBundle(updated);
      setPlans((prev) => prev.map((p) => (p.id === updated.plan.id ? updated.plan : p)));
      await refreshMonthlySummaries();
    }
  };

  const handleCreatePlan = async (input: {
    name: string;
    monthLabel: string;
    year: number;
    monthIndex: number;
    initialStockPcs: number;
    copyFromPlanId?: string;
  }) => {
    const res = await fetch('/api/plans', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    if (res.ok) {
      const created: PlanBundle = await res.json();
      setPlans((prev) => [...prev, created.plan]);
      setActivePlanId(created.plan.id);
      setBundle(created);
      setActiveScenarioId(created.scenarios[0]?.id ?? '');
      await refreshMonthlySummaries();
      notify(`Período ${created.plan.name} creado.`);
    }
  };

  const handleSaveSnapshot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bundle || !activeResult || !settings) return;
    const label =
      snapshotLabel.trim() ||
      `Corte ${bundle.plan.monthLabel} (${new Date().toLocaleDateString('es-CO')})`;

    const res = await fetch(`/api/plans/${encodeURIComponent(bundle.plan.id)}/snapshots`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        label,
        author: settings.operatorName,
        summary: {
          peakOccupancyPct: activeResult.summary.peakOccupancyPct,
          avgOccupancyPct: activeResult.summary.avgOccupancyPct,
          endingStockPcs: activeResult.summary.endingStockPcs,
          totalInboundPcs: activeResult.summary.totalInboundPcs,
          totalOutboundPcs: activeResult.summary.totalOutboundPcs,
        },
      }),
    });

    if (res.ok) {
      const updated: PlanBundle = await res.json();
      setBundle(updated);
      setShowSnapshotModal(false);
      setSnapshotLabel('');
      notify('Corte guardado en base de datos.');
    }
  };

  const handleRestoreSnapshot = async (snapshotId: string) => {
    if (!bundle) return;
    const res = await fetch(
      `/api/plans/${encodeURIComponent(bundle.plan.id)}/snapshots/${encodeURIComponent(snapshotId)}/restore`,
      { method: 'POST' }
    );
    if (res.ok) {
      const restored: PlanBundle = await res.json();
      setBundle(restored);
      await refreshMonthlySummaries();
      notify('Versión restaurada correctamente.');
    }
  };

  const handleExportCsv = () => {
    if (!bundle || !activeResult) return;
    const headers = [
      'Escenario',
      'Día',
      'Nombre Día',
      'WD',
      'Stock Inicial (Pcs)',
      'Ingreso (Pcs)',
      'B2B (Pcs)',
      'B2C (Pcs)',
      'Disponibilidad Final (Pcs)',
      '% Ocupación Pcs',
      'Cartones Finales',
      '% Ocupación Cartones',
    ];
    const csvRows = [headers.join(';')];
    for (const scRes of results) {
      for (const r of scRes.rows) {
        csvRows.push(
          [
            scRes.scenario.name,
            r.dayNum,
            r.dayName,
            r.isWorkingDay ? '1' : '0',
            r.openingStockPcs,
            r.inboundPcs,
            r.b2bPcs,
            r.b2cPcs,
            r.endingStockPcs,
            r.occupancyPct.toFixed(1).replace('.', ','),
            r.cartonsEnding,
            r.cartonsOccupancyPct.toFixed(1).replace('.', ','),
          ].join(';')
        );
      }
    }
    const blob = new Blob(['\uFEFF' + csvRows.join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `KN_Forecast_${bundle.plan.monthLabel}_${bundle.plan.year}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Archivo CSV exportado para Excel.');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-8 text-center space-y-4 shadow-sm">
          <div className="bg-[#043366] rounded-lg px-5 py-4 inline-block">
            <img
              src="/assets/aistudio/image_9f3ea043.png"
              alt="Kuehne+Nagel"
              className="h-14 sm:h-16 w-auto object-contain"
              referrerPolicy="no-referrer"
            />
          </div>
          <div className="text-sm font-medium text-slate-700">
            Cargando Dashboard de Capacidad...
          </div>
        </div>
      </div>
    );
  }

  if (errorMsg || !bundle || !settings) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white border border-red-200 rounded-xl p-6 text-center space-y-3">
          <h2 className="text-base font-semibold text-red-700">Error de Conexión</h2>
          <p className="text-sm text-slate-600">{errorMsg ?? 'No se pudieron cargar los datos.'}</p>
        </div>
      </div>
    );
  }

  const totalCapacityPcs = bundle.plan.baseCapacityPcs + bundle.plan.mezzanineCapacityPcs;
  const activeSummary = activeResult?.summary;

  const avgOcc =
    unitMode === 'cartons'
      ? activeSummary?.avgCartonsOccupancyPct ?? 0
      : activeSummary?.avgOccupancyPct ?? 0;

  const peakOcc =
    unitMode === 'cartons'
      ? activeSummary?.peakCartonsOccupancyPct ?? 0
      : activeSummary?.peakOccupancyPct ?? 0;

  const cartonsOcc = activeSummary?.avgCartonsOccupancyPct ?? 0;

  // Base occupancy without Mezzanine (+MZZ)
  const avgStockPcs =
    activeResult && activeResult.rows.length > 0
      ? activeResult.rows.reduce((acc, r) => acc + r.endingStockPcs, 0) / activeResult.rows.length
      : bundle.plan.initialStockPcs;
  const baseOnlyOcc =
    bundle.plan.baseCapacityPcs > 0 ? (avgStockPcs / bundle.plan.baseCapacityPcs) * 100 : 0;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Sleek Corporate Header Bar with Seamless Kuehne+Nagel Logo + Center Year/Month Filter */}
      <header className="bg-[#043366] text-white sticky top-0 z-30 border-b border-white/10 shadow-sm no-print">
        <div className="max-w-[1440px] mx-auto px-5 py-2.5 sm:py-3 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-4 min-w-0">
            <img
              src="/assets/aistudio/image_9f3ea043.png"
              alt="Kuehne+Nagel"
              className="h-12 sm:h-14 w-auto object-contain shrink-0"
              referrerPolicy="no-referrer"
            />
            <div className="hidden sm:block h-8 w-px bg-white/20" />
            <div className="hidden sm:block truncate">
              <div className="text-base font-semibold tracking-tight leading-tight whitespace-nowrap">
                Análisis de Capacidad &amp; Forecast
              </div>
              <div className="text-xs text-sky-200/90 truncate">
                {settings.facilityName}
              </div>
            </div>

            {/* Center-Left Year & Month Filter ("al lado en medio") */}
            <div className="flex flex-wrap items-center gap-2 bg-white/10 border border-white/20 rounded-xl px-2.5 py-1.5 backdrop-blur-xs">
              <div className="flex items-center gap-1.5 pr-2 border-r border-white/20">
                <Calendar className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />
                <span className="text-[10px] uppercase tracking-wider text-sky-200 font-semibold">
                  Año
                </span>
                <select
                  aria-label="Seleccionar año"
                  value={selectedYear}
                  onChange={(e) => handleHeaderYearChange(e.target.value as '2026' | '2027')}
                  className="bg-white/10 hover:bg-white/20 text-white text-xs font-bold font-mono-num px-2 py-1 rounded-md outline-none cursor-pointer [&>option]:text-slate-900"
                >
                  <option value="2026">2026</option>
                  <option value="2027">2027</option>
                </select>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => handleStepMonth(-1)}
                  title="Mes anterior"
                  className="p-1 text-sky-200 hover:text-white hover:bg-white/15 rounded-md transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>

                <span className="text-[10px] uppercase tracking-wider text-sky-200 font-semibold hidden md:inline">
                  Mes
                </span>
                <select
                  aria-label="Filtrar por mes"
                  value={selectedMonthIndex === 'all' ? 'all' : String(selectedMonthIndex)}
                  onChange={(e) =>
                    handleHeaderMonthChange(
                      e.target.value === 'all' ? 'all' : Number(e.target.value)
                    )
                  }
                  className="bg-white/10 hover:bg-white/20 text-white text-xs font-semibold px-2.5 py-1 rounded-md outline-none cursor-pointer [&>option]:text-slate-900"
                >
                  <option value="all">
                    {selectedYear === '2026'
                      ? 'Enero – Diciembre (Todo 2026)'
                      : 'Enero – Febrero (Todo 2027)'}
                  </option>
                  {(selectedYear === '2027' ? MONTHS_2026.slice(0, 2) : MONTHS_2026).map(
                    (mName, idx) => (
                      <option key={mName} value={idx + 1}>
                        {mName} {selectedYear}
                      </option>
                    )
                  )}
                </select>

                <button
                  type="button"
                  onClick={() => handleStepMonth(1)}
                  title="Mes siguiente"
                  className="p-1 text-sky-200 hover:text-white hover:bg-white/15 rounded-md transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {mainTab === 'daily' ? (
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <div className="flex items-center bg-white/10 rounded-lg border border-white/15 p-0.5">
                <select
                  value={activePlanId}
                  onChange={(e) => handleSelectPlan(e.target.value)}
                  className="bg-transparent text-white text-xs font-medium px-2.5 py-1.5 outline-none cursor-pointer [&>option]:text-slate-900"
                >
                  {plans.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setShowNewPlanModal(true)}
                  title="Crear nuevo mes"
                  className="p-1.5 text-sky-200 hover:text-white hover:bg-white/10 rounded-md transition-colors cursor-pointer"
                >
                  <CalendarPlus className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => setShowSnapshotModal(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#0099DA] hover:bg-[#0088C4] rounded-lg transition-all hover:shadow-md cursor-pointer whitespace-nowrap shrink-0"
              >
                <BookmarkCheck className="w-3.5 h-3.5" />
                Guardar Corte
              </button>

              <button
                type="button"
                onClick={() => setShowConfigDrawer(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-white/10 hover:bg-white/20 border border-white/15 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                Personalizar
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setMainTab('daily')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#0099DA] hover:bg-[#0088C4] rounded-lg transition-all hover:shadow-md cursor-pointer whitespace-nowrap shrink-0"
              >
                <CalendarDays className="w-3.5 h-3.5" />
                Ir a Seguimiento Diario
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Secondary Sub-toolbar with Primary Two-Tab Navigation */}
      <div className="bg-white border-b border-slate-200 px-5 py-2.5 no-print">
        <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <nav
              aria-label="Vistas principales"
              className="flex items-center p-1 bg-slate-100 border border-slate-200/80 rounded-xl"
            >
              <button
                type="button"
                onClick={() => setMainTab('annual')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                  mainTab === 'annual'
                    ? 'bg-[#043366] text-white shadow-xs'
                    : 'text-slate-600 hover:text-[#043366]'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                Proyección Anual 2026
              </button>
              <button
                type="button"
                onClick={() => setMainTab('daily')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                  mainTab === 'daily'
                    ? 'bg-[#043366] text-white shadow-xs'
                    : 'text-slate-600 hover:text-[#043366]'
                }`}
              >
                <CalendarDays className="w-3.5 h-3.5" />
                Seguimiento Diario (+MZZ)
              </button>
            </nav>

            {mainTab === 'daily' ? (
              <div className="hidden lg:flex items-center gap-2 text-xs text-slate-500">
                <span className="font-semibold text-[#043366]">{bundle.plan.name}</span>
                <span aria-hidden="true">·</span>
                <span>Base: <strong className="font-mono-num text-slate-700">{formatInt(bundle.plan.baseCapacityPcs)}</strong></span>
                <span aria-hidden="true">+</span>
                <span>MZZ: <strong className="font-mono-num text-slate-700">{formatInt(bundle.plan.mezzanineCapacityPcs)}</strong></span>
                <span aria-hidden="true">=</span>
                <span>Total: <strong className="font-mono-num text-[#043366]">{formatInt(totalCapacityPcs)} pcs</strong></span>
                <span aria-hidden="true">·</span>
                <span><strong className="font-mono-num text-slate-700">{formatInt(bundle.plan.cartonsCapacity)}</strong> cartones</span>
              </div>
            ) : (
              annual && (
                <div className="hidden lg:flex items-center gap-2 text-xs text-slate-500">
                  <span className="font-semibold text-[#043366]">Capacidades {selectedYear}</span>
                  <span aria-hidden="true">·</span>
                  <span>HSA+RACK: <strong className="font-mono-num text-slate-700">{formatInt(unitMode === 'cartons' ? annual.config.baseCapCartons : annual.config.baseCapPcs)} {unitMode === 'cartons' ? 'cjs' : 'pcs'}</strong></span>
                  <span aria-hidden="true">·</span>
                  <span>Mzz: <strong className="font-mono-num text-slate-700">{formatInt(unitMode === 'cartons' ? annual.config.mzzCapCartons : annual.config.mzzCapPcs)}</strong></span>
                  <span aria-hidden="true">·</span>
                  <span>Total: <strong className="font-mono-num text-[#043366]">{formatInt(unitMode === 'cartons' ? annual.config.baseCapCartons + annual.config.mzzCapCartons : annual.config.baseCapPcs + annual.config.mzzCapPcs)} {unitMode === 'cartons' ? 'cjs' : 'pcs'}</strong></span>
                </div>
              )
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <div className="flex items-center p-0.5 bg-slate-100 border border-slate-200/80 rounded-lg">
              <button
                type="button"
                onClick={() => setUnitMode('pcs')}
                className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded-md transition-all cursor-pointer whitespace-nowrap ${
                  unitMode === 'pcs'
                    ? 'bg-white text-[#043366] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Package className="w-3.5 h-3.5" />
                Piezas (PCS)
              </button>
              <button
                type="button"
                onClick={() => setUnitMode('cartons')}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-all cursor-pointer whitespace-nowrap ${
                  unitMode === 'cartons'
                    ? 'bg-white text-[#043366] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Cartones
              </button>
            </div>

            {mainTab === 'daily' && (
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:border-[#0099DA]/60 hover:text-[#043366] rounded-lg transition-all cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                Excel CSV
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Dynamic Dashboard Workspace */}
      <main className="max-w-[1440px] w-full mx-auto px-5 py-5 space-y-5 flex-1">
        {toastMsg && (
          <div className="fixed bottom-5 right-5 z-50 bg-[#043366] text-white text-xs font-medium px-4 py-2.5 rounded-lg shadow-lg border border-white/15">
            {toastMsg}
          </div>
        )}

        {mainTab === 'annual' && annual ? (
          <AnnualProjectionTab
            annual={annual}
            unitMode={unitMode}
            selectedYear={selectedYear}
            selectedMonthIndex={selectedMonthIndex}
            onSelectMonthIndex={handleHeaderMonthChange}
            onUpdateConfig={handleUpdateAnnualConfig}
            onUpdateRow={handleUpdateAnnualRow}
          />
        ) : (
          <>
        {selectedMonthIndex !== 'all' &&
          !plans.some(
            (p) => p.year === Number(selectedYear) && p.monthIndex === selectedMonthIndex
          ) && (
            <div className="bg-sky-50 border border-sky-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-[#043366]">
                No hay planilla diaria registrada todavía para{' '}
                <strong>
                  {MONTHS_2026[selectedMonthIndex - 1]} {selectedYear}
                </strong>
                . Mostrando datos de <strong>{bundle.plan.name}</strong>.
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    const mName = MONTHS_2026[selectedMonthIndex - 1];
                    await handleCreatePlan({
                      name: `${mName} ${selectedYear}`,
                      monthLabel: mName,
                      year: Number(selectedYear),
                      monthIndex: selectedMonthIndex,
                      initialStockPcs: bundle.plan.initialStockPcs,
                      copyFromPlanId: bundle.plan.id,
                    });
                  }}
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-[#043366] hover:bg-[#022347] rounded-lg cursor-pointer"
                >
                  Crear {MONTHS_2026[selectedMonthIndex - 1]} {selectedYear}
                </button>
                <button
                  type="button"
                  onClick={() => handleHeaderMonthChange(bundle.plan.monthIndex)}
                  className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 bg-white border border-slate-200 rounded-lg cursor-pointer"
                >
                  Ver {bundle.plan.name}
                </button>
              </div>
            </div>
          )}
        {/* Row 1: 4 Blue Semicircular Arc Gauge KPI Cards (matching reference image style in blue) */}
        {activeSummary && activeResult && (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <InteractiveCard
              className="p-4"
              onHoverChange={(h) => setHoveredGauge(h ? 0 : null)}
            >
              <ArcGauge
                valuePct={avgOcc}
                targetPct={settings.warningThresholdPct}
                color="#0099DA"
                title="Ocupación Promedio"
                subtitle={activeResult.scenario.name}
                metricText={`${formatInt(
                  toUnitNumber(activeSummary.endingStockPcs, unitMode, bundle.plan.pcsPerCarton)
                )} ${unitMode === 'cartons' ? 'cjs cierre' : 'pcs cierre'}`}
                externalHovered={hoveredGauge === 0}
              />
            </InteractiveCard>

            <InteractiveCard
              className="p-4"
              onHoverChange={(h) => setHoveredGauge(h ? 1 : null)}
            >
              <ArcGauge
                valuePct={peakOcc}
                targetPct={settings.criticalThresholdPct}
                color="#043366"
                title="Pico Máximo del Mes"
                subtitle={`Día ${String(activeSummary.peakDayNum).padStart(2, '0')} · Umbral ${settings.criticalThresholdPct}%`}
                metricText={`${formatInt(
                  toUnitNumber(activeSummary.totalInboundPcs, unitMode, bundle.plan.pcsPerCarton)
                )} ${unitMode === 'cartons' ? 'cjs in' : 'pcs in'}`}
                externalHovered={hoveredGauge === 1}
              />
            </InteractiveCard>

            <InteractiveCard
              className="p-4"
              onHoverChange={(h) => setHoveredGauge(h ? 2 : null)}
            >
              <ArcGauge
                valuePct={cartonsOcc}
                targetPct={settings.warningThresholdPct}
                color="#0284C7"
                title="Ocupación Cartones"
                subtitle={`Cap. ${formatInt(bundle.plan.cartonsCapacity)} cjs`}
                metricText={`${formatInt(
                  Math.round(avgStockPcs / bundle.plan.pcsPerCarton)
                )} cjs prom`}
                externalHovered={hoveredGauge === 2}
              />
            </InteractiveCard>

            <InteractiveCard
              className="p-4"
              onHoverChange={(h) => setHoveredGauge(h ? 3 : null)}
            >
              <ArcGauge
                valuePct={baseOnlyOcc}
                targetPct={settings.criticalThresholdPct}
                color="#0369A1"
                title="Ocupación Base (Sin MZZ)"
                subtitle={`Base ${formatInt(bundle.plan.baseCapacityPcs)} pcs`}
                metricText={`${formatInt(
                  toUnitNumber(activeSummary.totalOutboundPcs, unitMode, bundle.plan.pcsPerCarton)
                )} ${unitMode === 'cartons' ? 'cjs out' : 'pcs out'}`}
                externalHovered={hoveredGauge === 3}
              />
            </InteractiveCard>
          </div>
        )}

        {/* Row 2: Main Interactive Bento Dashboard (8 cols Charts + 4 cols Quick Register & Excel Summary) */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <div className="xl:col-span-8 space-y-5">
            <InteractiveCard>
              <OccupancyProjectionChart
                results={results}
                plan={bundle.plan}
                settings={settings}
                unitMode={unitMode}
                selectedDayNum={selectedDayNum}
                onSelectDay={(d) => setSelectedDayNum(d)}
              />
            </InteractiveCard>

            <InteractiveCard>
              <DailyFlowChart
                result={activeResult}
                plan={bundle.plan}
                unitMode={unitMode}
                selectedDayNum={selectedDayNum}
                onSelectDay={(d) => setSelectedDayNum(d)}
              />
            </InteractiveCard>
          </div>

          <div className="xl:col-span-4 space-y-4">
            <QuickRegisterPanel
              plan={bundle.plan}
              days={bundle.days}
              activeResult={activeResult}
              settings={settings}
              unitMode={unitMode}
              selectedDayNum={selectedDayNum}
              onSelectDay={(d) => setSelectedDayNum(d)}
              onSaveDay={handleUpdateDay}
            />

            <ExecutiveSummarySidebar
              results={results}
              activeScenarioId={activeScenarioId}
              onSelectScenario={setActiveScenarioId}
              plan={bundle.plan}
              settings={settings}
              unitMode={unitMode}
              onOpenSettings={() => setShowConfigDrawer(true)}
            />
          </div>
        </div>

        {/* Row 3: Interactive Donut Mix + 30-Day Occupancy Heatmap */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <InteractiveCard className="lg:col-span-5">
            <OutboundMixDonut
              activeResult={activeResult}
              plan={bundle.plan}
              unitMode={unitMode}
            />
          </InteractiveCard>

          <InteractiveCard className="lg:col-span-7">
            <DailyHeatmap
              activeResult={activeResult}
              plan={bundle.plan}
              settings={settings}
              unitMode={unitMode}
              selectedDayNum={selectedDayNum}
              onSelectDay={(d) => setSelectedDayNum(d)}
            />
          </InteractiveCard>
        </div>

        {/* Row 4: Month-by-Month Consolidated Summary ("Resumen Mes a Mes") */}
        <InteractiveCard>
          <MonthlyComparisonPanel
            summaries={monthlySummaries}
            activePlanId={activePlanId}
            onSelectPlan={handleSelectPlan}
            unitMode={unitMode}
            pcsPerCarton={bundle.plan.pcsPerCarton}
            settings={settings}
            onCreateNewPlan={() => setShowNewPlanModal(true)}
          />
        </InteractiveCard>

        {/* Row 5: Interactive Daily Records Ledger / Excel Matrix */}
        <InteractiveCard>
          <DailyCapacityGrid
            plan={bundle.plan}
            days={bundle.days}
            results={results}
            activeScenarioId={activeScenarioId}
            onSelectScenario={setActiveScenarioId}
            unitMode={unitMode}
            selectedDayNum={selectedDayNum}
            onSelectDay={setSelectedDayNum}
            onUpdateDay={handleUpdateDay}
          />
        </InteractiveCard>
          </>
        )}
      </main>

      {/* Slide-Over Customization Drawer */}
      <ConfigDrawer
        open={showConfigDrawer}
        onClose={() => setShowConfigDrawer(false)}
        plan={bundle.plan}
        days={bundle.days}
        settings={settings}
        scenarios={bundle.scenarios}
        snapshots={bundle.snapshots}
        results={results}
        onSaveSettings={handleSaveSettings}
        onSavePlanMeta={handleSavePlanMeta}
        onBatchUpdateDays={handleBatchUpdateDays}
        onUpsertScenario={handleUpsertScenario}
        onDeleteScenario={handleDeleteScenario}
        onRestoreSnapshot={handleRestoreSnapshot}
        onExportCsv={handleExportCsv}
      />

      {/* New Period Modal */}
      {showNewPlanModal && (
        <NewPlanModal
          plans={plans}
          onClose={() => setShowNewPlanModal(false)}
          onCreate={handleCreatePlan}
        />
      )}

      {/* Save Snapshot Modal */}
      {showSnapshotModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4">
          <div className="bg-white border border-slate-200 rounded-xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 bg-[#043366] text-white">
              <h3 className="text-sm font-semibold">Guardar Corte de Forecast</h3>
              <button
                type="button"
                onClick={() => setShowSnapshotModal(false)}
                className="p-1 rounded-md text-white/80 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveSnapshot} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nombre o etiqueta del corte
                </label>
                <input
                  type="text"
                  autoFocus
                  value={snapshotLabel}
                  onChange={(e) => setSnapshotLabel(e.target.value)}
                  placeholder={`Ej: Revisión Semanal ${bundle.plan.monthLabel}`}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:border-[#0099DA] outline-none"
                />
              </div>
              <div className="text-xs text-slate-500">
                Se guardará una copia completa de los movimientos diarios y escenarios de{' '}
                <strong className="text-slate-700">{bundle.plan.name}</strong> en la base de datos.
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowSnapshotModal(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium text-white bg-[#043366] hover:bg-[#022347] rounded-lg cursor-pointer"
                >
                  Guardar en Base de Datos
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
