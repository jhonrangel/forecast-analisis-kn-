import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarCheck2,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  RotateCcw,
  Sliders,
  TrendingUp,
} from 'lucide-react';
import type {
  AnnualProjectionBundle,
  AnnualProjectionConfig,
  AnnualProjectionRow,
  UnitMode,
} from '../types/forecast';
import { formatInt, formatPct } from '../utils/calculations';
import { ArcGauge } from './ArcGauge';
import { InteractiveCard } from './InteractiveCard';

interface Props {
  annual: AnnualProjectionBundle;
  unitMode: UnitMode;
  selectedYear: '2026' | '2027';
  selectedMonthIndex: number | 'all';
  onSelectMonthIndex: (monthIndex: number | 'all') => void;
  onUpdateConfig: (patch: Partial<AnnualProjectionConfig>) => Promise<void>;
  onUpdateRow: (rowId: string, patch: Partial<AnnualProjectionRow>) => Promise<void>;
}

interface ComputedAnnualRow {
  raw: AnnualProjectionRow;
  capBase: number;
  capAlt: number;
  capMzz: number;
  totalCap100: number;
  totalCapAlt: number;
  initialStock: number;
  inbound: number;
  outbound: number;
  endingStock: number;
  pctCap100: number;
  pctCapMzz100: number;
  pctCapAlt: number;
  pctCapMzzAlt: number;
}

export const AnnualProjectionTab: React.FC<Props> = ({
  annual,
  unitMode,
  selectedYear,
  selectedMonthIndex,
  onSelectMonthIndex,
  onUpdateConfig,
  onUpdateRow,
}) => {
  const [scenarioMode, setScenarioMode] = useState<'100' | 'alt'>('100');
  const [selectedRowId, setSelectedRowId] = useState<string>(annual.rows[0]?.id ?? 'ann-01');
  const [hoveredGauge, setHoveredGauge] = useState<number | null>(null);
  const [hoverChartIdx, setHoverChartIdx] = useState<number | null>(null);
  const [hoverBarIdx, setHoverBarIdx] = useState<number | null>(null);
  const [chartReplayKey, setChartReplayKey] = useState(0);
  const [curveScrollKey, setCurveScrollKey] = useState(0);
  const curveCardRef = useRef<HTMLDivElement | null>(null);
  const curveVisibleRef = useRef<boolean>(false);
  const [barsScrollKey, setBarsScrollKey] = useState(0);
  const barsCardRef = useRef<HTMLDivElement | null>(null);
  const barsVisibleRef = useRef<boolean>(false);
  const [showCapEditor, setShowCapEditor] = useState(false);

  // Re-run the "rayita" curve-draw animation every time the user scrolls down to the chart
  useEffect(() => {
    const el = curveCardRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const obs = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        if (entry.isIntersecting && !curveVisibleRef.current) {
          curveVisibleRef.current = true;
          setCurveScrollKey((k) => k + 1);
        } else if (!entry.isIntersecting && entry.intersectionRatio === 0) {
          curveVisibleRef.current = false;
        }
      },
      { threshold: [0, 0.25] }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  // Re-run the staggered wave-spring bar animation every time the user scrolls to Ingresos vs Salidas
  useEffect(() => {
    const el = barsCardRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const obs = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        if (entry.isIntersecting && !barsVisibleRef.current) {
          barsVisibleRef.current = true;
          setBarsScrollKey((k) => k + 1);
        } else if (!entry.isIntersecting && entry.intersectionRatio === 0) {
          barsVisibleRef.current = false;
        }
      },
      { threshold: [0, 0.25] }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  // Quick editor form state
  const [inInput, setInInput] = useState('0');
  const [outInput, setOutInput] = useState('0');
  const [lossInput, setLossInput] = useState('0');
  const [gainInput, setGainInput] = useState('0');
  const [initOverrideInput, setInitOverrideInput] = useState('');
  const [savingRow, setSavingRow] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);

  // Config editor state
  const [cfgBasePcs, setCfgBasePcs] = useState(String(annual.config.baseCapPcs));
  const [cfgMzzPcs, setCfgMzzPcs] = useState(String(annual.config.mzzCapPcs));
  const [cfgBaseCart, setCfgBaseCart] = useState(String(annual.config.baseCapCartons));
  const [cfgMzzCart, setCfgMzzCart] = useState(String(annual.config.mzzCapCartons));
  const [cfgAltPct, setCfgAltPct] = useState(String(annual.config.altScenarioPct));

  useEffect(() => {
    setCfgBasePcs(String(annual.config.baseCapPcs));
    setCfgMzzPcs(String(annual.config.mzzCapPcs));
    setCfgBaseCart(String(annual.config.baseCapCartons));
    setCfgMzzCart(String(annual.config.mzzCapCartons));
    setCfgAltPct(String(annual.config.altScenarioPct));
  }, [annual.config]);

  const computed = useMemo<ComputedAnnualRow[]>(() => {
    const cfg = annual.config;
    const isCart = unitMode === 'cartons';
    const altRatio = cfg.altScenarioPct / 100;

    let runningCap = isCart ? cfg.baseCapCartons : cfg.baseCapPcs;
    const mzzCap = isCart ? cfg.mzzCapCartons : cfg.mzzCapPcs;
    let prevEnding = 0;

    return annual.rows.map((r, idx) => {
      const loss = isCart ? r.lossCartons : r.lossPcs;
      const gain = isCart ? r.gainCartons : r.gainPcs;
      runningCap = Math.max(1, runningCap - loss + gain);

      const capBase = runningCap;
      const capAlt = Math.max(1, Math.round(capBase * altRatio));
      const totalCap100 = capBase + mzzCap;
      const totalCapAlt = capAlt + mzzCap;

      const override = isCart ? r.initialStockOverrideCartons : r.initialStockOverridePcs;
      const initialStock = override !== null ? override : idx === 0 ? 0 : prevEnding;

      const inbound = isCart ? r.inboundCartons : r.inboundPcs;
      const outbound = isCart ? r.outboundCartons : r.outboundPcs;
      const endingStock = Math.max(0, initialStock + inbound - outbound);

      prevEnding = endingStock;

      return {
        raw: r,
        capBase,
        capAlt,
        capMzz: mzzCap,
        totalCap100,
        totalCapAlt,
        initialStock,
        inbound,
        outbound,
        endingStock,
        pctCap100: (endingStock / capBase) * 100,
        pctCapMzz100: (endingStock / totalCap100) * 100,
        pctCapAlt: (endingStock / capAlt) * 100,
        pctCapMzzAlt: (endingStock / totalCapAlt) * 100,
      };
    });
  }, [annual, unitMode]);

  // Also compute alternate unit peak for the 4th gauge
  const pcsPeak100 = useMemo(() => {
    let cap = annual.config.baseCapPcs;
    let prev = 0;
    let maxPct = 0;
    let maxMonth = 'Enero';
    annual.rows.forEach((r, idx) => {
      cap = Math.max(1, cap - r.lossPcs + r.gainPcs);
      const init =
        r.initialStockOverridePcs !== null
          ? r.initialStockOverridePcs
          : idx === 0
          ? 0
          : prev;
      const end = Math.max(0, init + r.inboundPcs - r.outboundPcs);
      prev = end;
      const pct = (end / cap) * 100;
      if (pct > maxPct) {
        maxPct = pct;
        maxMonth = r.monthName;
      }
    });
    return { maxPct, maxMonth };
  }, [annual]);

  const cartonsPeak100 = useMemo(() => {
    let cap = annual.config.baseCapCartons;
    let prev = 0;
    let maxPct = 0;
    let maxMonth = 'Enero';
    annual.rows.forEach((r, idx) => {
      cap = Math.max(1, cap - r.lossCartons + r.gainCartons);
      const init =
        r.initialStockOverrideCartons !== null
          ? r.initialStockOverrideCartons
          : idx === 0
          ? 0
          : prev;
      const end = Math.max(0, init + r.inboundCartons - r.outboundCartons);
      prev = end;
      const pct = (end / cap) * 100;
      if (pct > maxPct) {
        maxPct = pct;
        maxMonth = r.monthName;
      }
    });
    return { maxPct, maxMonth };
  }, [annual]);

  const yearRows = useMemo(() => {
    if (selectedYear === '2027') {
      return computed.filter((c) => c.raw.sortOrder >= 13);
    }
    return computed.filter((c) => c.raw.sortOrder <= 12);
  }, [computed, selectedYear]);

  const focusedRow = useMemo(() => {
    if (selectedMonthIndex === 'all') return null;
    const targetSort =
      selectedYear === '2027' ? 12 + selectedMonthIndex : selectedMonthIndex;
    return yearRows.find((c) => c.raw.sortOrder === targetSort) ?? null;
  }, [yearRows, selectedYear, selectedMonthIndex]);

  const focusedRowId = focusedRow?.raw.id ?? null;

  useEffect(() => {
    if (focusedRowId) {
      setSelectedRowId(focusedRowId);
    } else if (yearRows.length > 0 && !yearRows.some((r) => r.raw.id === selectedRowId)) {
      setSelectedRowId(yearRows[0].raw.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusedRowId, selectedYear]);

  const handleSelectRowSync = (rowId: string, alsoFilterIfFocused = true) => {
    setSelectedRowId(rowId);
    const row = computed.find((c) => c.raw.id === rowId);
    if (!row) return;
    if (alsoFilterIfFocused && selectedMonthIndex !== 'all') {
      const monthNum = selectedYear === '2027' ? row.raw.sortOrder - 12 : row.raw.sortOrder;
      if (monthNum >= 1 && monthNum <= (selectedYear === '2027' ? 2 : 12)) {
        onSelectMonthIndex(monthNum);
      }
    }
  };

  const handleStepTableMonth = (dir: -1 | 1) => {
    const maxM = selectedYear === '2027' ? 2 : 12;
    if (selectedMonthIndex === 'all') {
      onSelectMonthIndex(dir === 1 ? 1 : maxM);
      return;
    }
    const next = selectedMonthIndex + dir;
    if (next < 1) onSelectMonthIndex(maxM);
    else if (next > maxM) onSelectMonthIndex(1);
    else onSelectMonthIndex(next);
  };

  const tableRows = useMemo(
    () => (focusedRow ? [focusedRow] : yearRows),
    [focusedRow, yearRows]
  );

  const selectedComputed =
    computed.find((c) => c.raw.id === selectedRowId) ?? yearRows[0] ?? computed[0];

  useEffect(() => {
    if (!selectedComputed) return;
    const r = selectedComputed.raw;
    const isCart = unitMode === 'cartons';
    setInInput(String(isCart ? r.inboundCartons : r.inboundPcs));
    setOutInput(String(isCart ? r.outboundCartons : r.outboundPcs));
    setLossInput(String(isCart ? r.lossCartons : r.lossPcs));
    setGainInput(String(isCart ? r.gainCartons : r.gainPcs));
    const ov = isCart ? r.initialStockOverrideCartons : r.initialStockOverridePcs;
    setInitOverrideInput(ov !== null ? String(ov) : '');
  }, [selectedComputed, unitMode]);

  const peak100Row = useMemo(() => {
    if (focusedRow) return focusedRow;
    return yearRows.reduce(
      (best, cur) => (cur.pctCap100 > best.pctCap100 ? cur : best),
      yearRows[0] ?? computed[0]
    );
  }, [focusedRow, yearRows, computed]);

  const peakAltRow = useMemo(() => {
    if (focusedRow) return focusedRow;
    return yearRows.reduce(
      (best, cur) => (cur.pctCapAlt > best.pctCapAlt ? cur : best),
      yearRows[0] ?? computed[0]
    );
  }, [focusedRow, yearRows, computed]);

  const peakMzzRow = useMemo(() => {
    if (focusedRow) return focusedRow;
    return yearRows.reduce(
      (best, cur) => (cur.pctCapMzz100 > best.pctCapMzz100 ? cur : best),
      yearRows[0] ?? computed[0]
    );
  }, [focusedRow, yearRows, computed]);

  // Alternate-unit gauge respecting year/month filter
  const altUnitGauge = useMemo(() => {
    let capPcs = annual.config.baseCapPcs;
    let capCart = annual.config.baseCapCartons;
    let prevPcs = 0;
    let prevCart = 0;
    const targetSort =
      focusedRow ? focusedRow.raw.sortOrder : null;

    let bestPct = 0;
    let bestMonth = yearRows[0]?.raw.monthName ?? 'Enero';

    annual.rows.forEach((r, idx) => {
      capPcs = Math.max(1, capPcs - r.lossPcs + r.gainPcs);
      capCart = Math.max(1, capCart - r.lossCartons + r.gainCartons);

      const initPcs =
        r.initialStockOverridePcs !== null
          ? r.initialStockOverridePcs
          : idx === 0
          ? 0
          : prevPcs;
      const endPcs = Math.max(0, initPcs + r.inboundPcs - r.outboundPcs);
      prevPcs = endPcs;

      const initCart =
        r.initialStockOverrideCartons !== null
          ? r.initialStockOverrideCartons
          : idx === 0
          ? 0
          : prevCart;
      const endCart = Math.max(0, initCart + r.inboundCartons - r.outboundCartons);
      prevCart = endCart;

      const inYear =
        selectedYear === '2027' ? r.sortOrder >= 13 : r.sortOrder <= 12;
      const pct = unitMode === 'pcs' ? (endCart / capCart) * 100 : (endPcs / capPcs) * 100;

      if (targetSort !== null) {
        if (r.sortOrder === targetSort) {
          bestPct = pct;
          bestMonth = r.monthName;
        }
      } else if (inYear && pct > bestPct) {
        bestPct = pct;
        bestMonth = r.monthName;
      }
    });

    return { pct: bestPct, month: bestMonth };
  }, [annual, unitMode, selectedYear, focusedRow, yearRows]);

  const handleSaveSelectedRow = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedComputed) return;
    setSavingRow(true);
    try {
      const isCart = unitMode === 'cartons';
      const inVal = Math.max(0, Math.round(Number(inInput) || 0));
      const outVal = Math.max(0, Math.round(Number(outInput) || 0));
      const lossVal = Math.max(0, Math.round(Number(lossInput) || 0));
      const gainVal = Math.max(0, Math.round(Number(gainInput) || 0));
      const ovVal =
        initOverrideInput.trim() === ''
          ? null
          : Math.max(0, Math.round(Number(initOverrideInput) || 0));

      await onUpdateRow(
        selectedComputed.raw.id,
        isCart
          ? {
              inboundCartons: inVal,
              outboundCartons: outVal,
              lossCartons: lossVal,
              gainCartons: gainVal,
              initialStockOverrideCartons: ovVal,
            }
          : {
              inboundPcs: inVal,
              outboundPcs: outVal,
              lossPcs: lossVal,
              gainPcs: gainVal,
              initialStockOverridePcs: ovVal,
            }
      );
      setSavedFlash(true);
      setTimeout(() => setSavedFlash(false), 1800);
    } finally {
      setSavingRow(false);
    }
  };

  const handleSaveAnnualConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    await onUpdateConfig({
      baseCapPcs: Math.max(1, Number(cfgBasePcs) || 3500000),
      mzzCapPcs: Math.max(0, Number(cfgMzzPcs) || 730162),
      baseCapCartons: Math.max(1, Number(cfgBaseCart) || 185500),
      mzzCapCartons: Math.max(0, Number(cfgMzzCart) || 50706),
      altScenarioPct: Math.min(100, Math.max(10, Number(cfgAltPct) || 85)),
    });
    setShowCapEditor(false);
  };

  const handleExportAnnualCsv = () => {
    const headers = [
      'Mes',
      'Fuente',
      'Capacidad Base',
      'Cap Mzz',
      'Total Cap 100%',
      'Stock Inicial',
      'Ingresos',
      'Salidas',
      'Stock Final',
      '% Capacidad (100%)',
      '% Cap + Mzz (100%)',
      `% Capacidad (${annual.config.altScenarioPct}%)`,
      `% Cap + Mzz (${annual.config.altScenarioPct}%)`,
    ];
    const lines = [headers.join(';')];
    for (const r of computed) {
      lines.push(
        [
          r.raw.monthName,
          r.raw.sourceLabel,
          r.capBase,
          r.capMzz,
          r.totalCap100,
          r.initialStock,
          r.inbound,
          r.outbound,
          r.endingStock,
          r.pctCap100.toFixed(1).replace('.', ','),
          r.pctCapMzz100.toFixed(1).replace('.', ','),
          r.pctCapAlt.toFixed(1).replace('.', ','),
          r.pctCapMzzAlt.toFixed(1).replace('.', ','),
        ].join(';')
      );
    }
    const blob = new Blob(['\uFEFF' + lines.join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `KN_Proyeccion_Anual_${annual.config.yearLabel}_${unitMode}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Line Chart dimensions (full selected year Ene-Dic 2026 or 2027)
  const chartRows = yearRows;
  const lw = 680;
  const lh = 285;
  const lpad = { top: 26, right: 20, bottom: 34, left: 60 };
  const lplotW = lw - lpad.left - lpad.right;
  const lplotH = lh - lpad.top - lpad.bottom;

  const capCeiling =
    scenarioMode === '100'
      ? chartRows[0]?.totalCap100 ?? 4230162
      : chartRows[0]?.totalCapAlt ?? 3705162;
  const baseCeiling =
    scenarioMode === '100'
      ? chartRows[0]?.capBase ?? 3500000
      : chartRows[0]?.capAlt ?? 2975000;

  const maxLineVal = Math.max(
    capCeiling * 1.08,
    ...chartRows.map((c) => c.endingStock * 1.08)
  );
  const lx = (i: number) =>
    chartRows.length <= 1
      ? lpad.left + lplotW / 2
      : lpad.left + (i / (chartRows.length - 1)) * lplotW;
  const ly = (v: number) => lpad.top + lplotH - (v / maxLineVal) * lplotH;

  const smoothLine = (pts: Array<{ x: number; y: number }>) => {
    if (pts.length === 0) return '';
    let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const mx = (pts[i].x + pts[i + 1].x) / 2;
      d += ` C ${mx.toFixed(1)} ${pts[i].y.toFixed(1)}, ${mx.toFixed(1)} ${pts[i + 1].y.toFixed(1)}, ${pts[i + 1].x.toFixed(1)} ${pts[i + 1].y.toFixed(1)}`;
    }
    return d;
  };

  // Bar Chart dimensions (all 12 months Ene-Dic when 2026)
  const barRows = yearRows;
  const bw = 540;
  const bh = 285;
  const bpad = { top: 26, right: 14, bottom: 34, left: 50 };
  const bplotW = bw - bpad.left - bpad.right;
  const bplotH = bh - bpad.top - bpad.bottom;
  const maxBar = Math.max(
    1000,
    ...barRows.map((r) => Math.max(r.inbound, r.outbound) * 1.18)
  );
  const bGroupW = bplotW / Math.max(1, barRows.length);
  const bBarW = Math.max(7, Math.min(18, bGroupW * 0.34));

  // Source Strip (DECEMBER - JUNE matching exact user prompt)
  const sourceStripRows = computed.slice(0, 7);
  const gaugeScopeLabel = focusedRow
    ? `${focusedRow.raw.monthName} ${selectedYear}`
    : `Pico ${selectedYear}`;

  const unitSuffix = unitMode === 'cartons' ? 'cjs' : 'pcs';
  const unitLabel = unitMode === 'cartons' ? 'Cartones' : 'Piezas';
  const altCapRef = unitMode === 'pcs' ? annual.config.baseCapCartons : annual.config.baseCapPcs;
  const altSuffix = unitMode === 'pcs' ? 'cjs' : 'pcs';

  return (
    <div className="space-y-5">
      {/* Row 1: Grouped Corporate Gauge Panels (Capacidad Handstack | Handstack + Mezz | Referencia) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        {/* Group 1: Capacidad Handstack (First 2 gauges enclosed in framed container) */}
        <section className="xl:col-span-6 rounded-2xl border border-[#043366]/20 bg-gradient-to-b from-slate-50/95 via-white to-white p-3.5 shadow-xs flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1 pb-2.5 mb-2.5 border-b border-slate-200/80">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#043366]" aria-hidden="true" />
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#043366]">
                Capacidad Handstack
              </h3>
            </div>
            <span className="text-[11px] font-mono-num font-medium text-slate-500">
              HSA+RACK · {formatInt(peak100Row?.capBase ?? 0)} {unitSuffix}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 flex-1">
            <InteractiveCard
              className="p-4 h-full flex flex-col justify-center"
              onHoverChange={(h) => setHoveredGauge(h ? 0 : null)}
            >
              <ArcGauge
                valuePct={peak100Row?.pctCap100 ?? 0}
                targetPct={85}
                color="#0099DA"
                title={focusedRow ? `HSA+RACK 100% · ${focusedRow.raw.monthName}` : `Pico HSA+RACK (100%)`}
                subtitle={`${peak100Row?.raw.monthName ?? ''} ${selectedYear} · ${unitLabel}`}
                metricText={`Cap ${formatInt(peak100Row?.capBase ?? 0)} ${unitSuffix}`}
                secondaryMetricText={`Stock ${formatInt(peak100Row?.endingStock ?? 0)} ${unitSuffix}`}
                externalHovered={hoveredGauge === 0}
              />
            </InteractiveCard>

            <InteractiveCard
              className="p-4 h-full flex flex-col justify-center"
              onHoverChange={(h) => setHoveredGauge(h ? 1 : null)}
            >
              <ArcGauge
                valuePct={Math.min(150, peakAltRow?.pctCapAlt ?? 0)}
                targetPct={100}
                color="#043366"
                title={
                  focusedRow
                    ? `Escenario ${annual.config.altScenarioPct}% · ${focusedRow.raw.monthName}`
                    : `Pico Operativo (${annual.config.altScenarioPct}%)`
                }
                subtitle={`${peakAltRow?.raw.monthName ?? ''} ${selectedYear} · ${unitLabel}`}
                metricText={`Cap ${formatInt(peakAltRow?.capAlt ?? 0)} ${unitSuffix}`}
                secondaryMetricText={`Real ${formatPct(peakAltRow?.pctCapAlt ?? 0)} · Stock ${formatInt(peakAltRow?.endingStock ?? 0)}`}
                externalHovered={hoveredGauge === 1}
              />
            </InteractiveCard>
          </div>
        </section>

        {/* Group 2: Handstack + Mezz (Pico Total +Cap Mzz) */}
        <section className="xl:col-span-3 rounded-2xl border border-[#0099DA]/30 bg-gradient-to-b from-sky-50/75 via-white to-white p-3.5 shadow-xs flex flex-col">
          <div className="flex items-center justify-between gap-2 px-1 pb-2.5 mb-2.5 border-b border-sky-200/70">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-2 h-2 rounded-full bg-[#0099DA] shrink-0" aria-hidden="true" />
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#043366] truncate">
                Handstack + Mezz
              </h3>
            </div>
            <span className="text-[10px] font-mono-num font-semibold text-[#0099DA] shrink-0">
              +MZZ
            </span>
          </div>

          <InteractiveCard
            className="p-4 flex-1 flex flex-col justify-center"
            onHoverChange={(h) => setHoveredGauge(h ? 2 : null)}
          >
            <ArcGauge
              valuePct={peakMzzRow?.pctCapMzz100 ?? 0}
              targetPct={85}
              color="#0284C7"
              title={focusedRow ? `Total +Mzz · ${focusedRow.raw.monthName}` : 'Pico Total (+Cap Mzz)'}
              subtitle={`${gaugeScopeLabel} · ${unitLabel}`}
              metricText={`Cap ${formatInt(peakMzzRow?.totalCap100 ?? 0)} ${unitSuffix}`}
              secondaryMetricText={`Stock ${formatInt(peakMzzRow?.endingStock ?? 0)} ${unitSuffix}`}
              externalHovered={hoveredGauge === 2}
            />
          </InteractiveCard>
        </section>

        {/* Group 3: Complementary Unit Reference */}
        <section className="xl:col-span-3 rounded-2xl border border-slate-200 bg-gradient-to-b from-slate-50/75 via-white to-white p-3.5 shadow-xs flex flex-col">
          <div className="flex items-center justify-between gap-2 px-1 pb-2.5 mb-2.5 border-b border-slate-200/80">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-2 h-2 rounded-full bg-[#0369A1] shrink-0" aria-hidden="true" />
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-700 truncate">
                {unitMode === 'pcs' ? 'Vista Cartones' : 'Vista Piezas'}
              </h3>
            </div>
            <span className="text-[10px] font-mono-num font-medium text-slate-500 shrink-0">
              100%
            </span>
          </div>

          <InteractiveCard
            className="p-4 flex-1 flex flex-col justify-center"
            onHoverChange={(h) => setHoveredGauge(h ? 3 : null)}
          >
            <ArcGauge
              valuePct={Math.min(150, altUnitGauge.pct)}
              targetPct={90}
              color="#0369A1"
              title={
                unitMode === 'pcs'
                  ? focusedRow
                    ? `Cartones · ${focusedRow.raw.monthName}`
                    : 'Pico Cartones (100%)'
                  : focusedRow
                  ? `Piezas · ${focusedRow.raw.monthName}`
                  : 'Pico Piezas (100%)'
              }
              subtitle={`${altUnitGauge.month} ${selectedYear}`}
              metricText={`Cap ${formatInt(altCapRef)} ${altSuffix}`}
              secondaryMetricText={`Real: ${formatPct(altUnitGauge.pct)}`}
              externalHovered={hoveredGauge === 3}
            />
          </InteractiveCard>
        </section>
      </div>

      {/* Controls, Month Filter Strip & DECEMBER-JUNE Input Summary Strip */}
      <InteractiveCard className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-3 border-b border-slate-100">
          <div>
            <h2 className="text-sm font-bold text-[#043366] tracking-tight">
              PROYECCIÓN DE CAPACIDAD ALMACENAMIENTO {selectedYear}{' '}
              {focusedRow ? `· ${focusedRow.raw.monthName.toUpperCase()}` : '· ENERO A DICIEMBRE'}
            </h2>
            <p className="text-xs text-slate-500">
              Resumen de Forecast Entrada / Salida (December → June) y filtro mensual {selectedYear}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center p-0.5 bg-slate-100 border border-slate-200/80 rounded-lg">
              <button
                type="button"
                onClick={() => setScenarioMode('100')}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  scenarioMode === '100'
                    ? 'bg-white text-[#043366] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Capacidad 100%
              </button>
              <button
                type="button"
                onClick={() => setScenarioMode('alt')}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  scenarioMode === 'alt'
                    ? 'bg-white text-[#043366] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Escenario {annual.config.altScenarioPct}%
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowCapEditor((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#043366] bg-sky-50 border border-sky-200 hover:bg-sky-100 rounded-lg cursor-pointer"
            >
              <Sliders className="w-3.5 h-3.5" />
              Capacidades {selectedYear}
            </button>

            <button
              type="button"
              onClick={handleExportAnnualCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:border-[#0099DA] rounded-lg cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              CSV Anual
            </button>
          </div>
        </div>

        {/* Clean Enero - Diciembre Month Filter Strip */}
        <div className="pt-3 pb-1 flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-semibold text-slate-500 mr-1">
            Filtro Mes ({selectedYear}):
          </span>
          <button
            type="button"
            onClick={() => onSelectMonthIndex('all')}
            className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-all cursor-pointer ${
              selectedMonthIndex === 'all'
                ? 'bg-[#043366] text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70 hover:text-[#043366]'
            }`}
          >
            {selectedYear === '2026' ? 'Ene – Dic 2026' : 'Todos 2027'}
          </button>
          {yearRows.map((r, idx) => {
            const monthNum = selectedYear === '2027' ? r.raw.sortOrder - 12 : r.raw.sortOrder;
            const isActive = selectedMonthIndex === monthNum;
            return (
              <button
                key={r.raw.id}
                type="button"
                onClick={() => onSelectMonthIndex(isActive ? 'all' : monthNum)}
                className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-all cursor-pointer ${
                  isActive
                    ? 'bg-[#0099DA] text-white font-semibold shadow-xs'
                    : 'bg-slate-100/80 text-slate-600 hover:bg-sky-50 hover:text-[#043366]'
                }`}
              >
                {r.raw.monthName.slice(0, 3)}
                {selectedYear === '2027' ? ' 27' : ''}
                {idx === -1 ? '' : ''}
              </button>
            );
          })}
        </div>

        {/* Optional Inline Capacity Configurator */}
        {showCapEditor && (
          <form
            onSubmit={handleSaveAnnualConfig}
            className="my-3 p-4 bg-slate-50 border border-slate-200 rounded-xl grid grid-cols-2 sm:grid-cols-6 gap-3 items-end text-xs"
          >
            <div>
              <label className="block font-medium text-slate-600 mb-1">Cap HSA+RACK Pcs</label>
              <input
                type="number"
                value={cfgBasePcs}
                onChange={(e) => setCfgBasePcs(e.target.value)}
                className="w-full px-2.5 py-1.5 font-mono-num border border-slate-200 rounded-lg bg-white"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-600 mb-1">Cap Mzz Pcs</label>
              <input
                type="number"
                value={cfgMzzPcs}
                onChange={(e) => setCfgMzzPcs(e.target.value)}
                className="w-full px-2.5 py-1.5 font-mono-num border border-slate-200 rounded-lg bg-white"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-600 mb-1">Cap HSA+RACK Cjs</label>
              <input
                type="number"
                value={cfgBaseCart}
                onChange={(e) => setCfgBaseCart(e.target.value)}
                className="w-full px-2.5 py-1.5 font-mono-num border border-slate-200 rounded-lg bg-white"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-600 mb-1">Cap Mzz Cjs</label>
              <input
                type="number"
                value={cfgMzzCart}
                onChange={(e) => setCfgMzzCart(e.target.value)}
                className="w-full px-2.5 py-1.5 font-mono-num border border-slate-200 rounded-lg bg-white"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-600 mb-1">Escenario Alt (%)</label>
              <input
                type="number"
                min={10}
                max={100}
                value={cfgAltPct}
                onChange={(e) => setCfgAltPct(e.target.value)}
                className="w-full px-2.5 py-1.5 font-mono-num border border-slate-200 rounded-lg bg-white"
              />
            </div>
            <button
              type="submit"
              className="px-3 py-1.5 font-semibold text-white bg-[#043366] hover:bg-[#022347] rounded-lg cursor-pointer"
            >
              Guardar Cap.
            </button>
          </form>
        )}

        {/* Always-Visible Capacidades Reference Strip (PCS & Cartones — 100%, 85%, Mzz, Total) */}
        <div className="mt-3 pt-3 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
          {(() => {
            const activeRef = focusedRow ?? yearRows[0] ?? computed[0];
            const pcsBase100 = activeRef ? (unitMode === 'pcs' ? activeRef.capBase : annual.config.baseCapPcs) : annual.config.baseCapPcs;
            const pcsBaseAlt = Math.round(pcsBase100 * (annual.config.altScenarioPct / 100));
            const pcsMzz = annual.config.mzzCapPcs;
            const cartBase100 = activeRef ? (unitMode === 'cartons' ? activeRef.capBase : annual.config.baseCapCartons) : annual.config.baseCapCartons;
            const cartBaseAlt = Math.round(cartBase100 * (annual.config.altScenarioPct / 100));
            const cartMzz = annual.config.mzzCapCartons;

            const cards = [
              {
                label: 'Capacidad HSA+RACK 100%',
                pcs: pcsBase100,
                cart: cartBase100,
                active: scenarioMode === '100',
                accent: 'border-[#043366]/30 bg-slate-50/90',
              },
              {
                label: `Capacidad HSA+RACK ${annual.config.altScenarioPct}%`,
                pcs: pcsBaseAlt,
                cart: cartBaseAlt,
                active: scenarioMode === 'alt',
                accent: 'border-[#0099DA]/35 bg-sky-50/60',
              },
              {
                label: 'Cap Mzz (Mezzanine)',
                pcs: pcsMzz,
                cart: cartMzz,
                active: false,
                accent: 'border-sky-200 bg-sky-50/40',
              },
              {
                label: 'Total Cap (100% + Mzz)',
                pcs: pcsBase100 + pcsMzz,
                cart: cartBase100 + cartMzz,
                active: scenarioMode === '100',
                accent: 'border-slate-200 bg-white',
              },
              {
                label: `Total Cap (${annual.config.altScenarioPct}% + Mzz)`,
                pcs: pcsBaseAlt + pcsMzz,
                cart: cartBaseAlt + cartMzz,
                active: scenarioMode === 'alt',
                accent: 'border-slate-200 bg-white',
              },
            ];

            return cards.map((c) => (
              <div
                key={c.label}
                className={`rounded-lg border px-3 py-2 transition-all ${
                  c.active ? 'ring-1 ring-[#0099DA]/50 border-[#0099DA]/50 bg-sky-50/50' : c.accent
                }`}
              >
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 truncate">
                  {c.label}
                </div>
                <div className="mt-1 flex items-baseline justify-between gap-2 font-mono-num">
                  <span
                    className={`text-sm font-bold ${
                      unitMode === 'pcs' ? 'text-[#043366]' : 'text-slate-600'
                    }`}
                  >
                    {formatInt(c.pcs)}{' '}
                    <span className="text-[10px] font-normal text-slate-400">pcs</span>
                  </span>
                  <span
                    className={`text-xs font-semibold ${
                      unitMode === 'cartons' ? 'text-[#0099DA]' : 'text-slate-500'
                    }`}
                  >
                    {formatInt(c.cart)}{' '}
                    <span className="text-[10px] font-normal text-slate-400">cjs</span>
                  </span>
                </div>
              </div>
            ));
          })()}
        </div>

        {/* Exact DECEMBER - JUNE Inbound / Outbound Matrix Strip */}
        <div className="mt-3 pt-2 border-t border-slate-100 overflow-x-auto kn-scroll">
          <table className="w-full text-right border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-semibold text-slate-500">
                <th className="py-2 pr-3 text-left text-[#043366]">Base Forecast</th>
                {sourceStripRows.map((r) => (
                  <th
                    key={r.raw.id}
                    onClick={() => {
                      setSelectedRowId(r.raw.id);
                      if (selectedYear === '2026') {
                        onSelectMonthIndex(r.raw.sortOrder);
                      }
                    }}
                    className={`py-2 px-3 cursor-pointer transition-colors ${
                      selectedRowId === r.raw.id ? 'text-[#0099DA]' : 'hover:text-slate-800'
                    }`}
                  >
                    <div>{r.raw.sourceLabel}</div>
                    <div className="text-[10px] font-normal text-slate-400">
                      → {r.raw.monthName}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono-num">
              <tr className="hover:bg-sky-50/50 transition-colors">
                <td className="py-2 pr-3 text-left font-sans font-semibold text-[#0099DA]">
                  Outbound
                </td>
                {sourceStripRows.map((r) => (
                  <td key={r.raw.id} className="py-2 px-3 text-slate-700">
                    {formatInt(r.outbound)}
                  </td>
                ))}
              </tr>
              <tr className="hover:bg-sky-50/50 transition-colors">
                <td className="py-2 pr-3 text-left font-sans font-semibold text-[#043366]">
                  Inbound
                </td>
                {sourceStripRows.map((r) => (
                  <td key={r.raw.id} className="py-2 px-3 font-semibold text-slate-900">
                    {formatInt(r.inbound)}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </InteractiveCard>

      {/* Row 2: Annual Charts (7 cols Curve + 5 cols Inbound/Outbound Bars) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left: Annual Stock vs Capacity Curve */}
        <InteractiveCard className="xl:col-span-7 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Curva de Stock Final vs Capacidad ({scenarioMode === '100' ? '100%' : `${annual.config.altScenarioPct}%`})
              </h3>
              <p className="text-xs text-slate-500">
                Pasa el mouse sobre cualquier mes para ver ocupación, disponible o sobrepaso
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#043366]" /> Stock Final
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-3 h-0.5 bg-amber-600" /> HSA+RACK
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-3 h-0.5 bg-red-600" /> Total +MZZ
              </span>
              <button
                type="button"
                onClick={() => setChartReplayKey((k) => k + 1)}
                title="Repetir animación de carga"
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 bg-slate-50 hover:bg-sky-50 hover:border-[#0099DA]/50 hover:text-[#043366] text-slate-600 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                Animar
              </button>
            </div>
          </div>

          <div ref={curveCardRef} className="relative overflow-hidden rounded-xl">
            <svg
              key={`curve-${chartReplayKey}-${curveScrollKey}-${selectedYear}-${unitMode}-${scenarioMode}`}
              viewBox={`0 0 ${lw} ${lh}`}
              className="w-full h-auto select-none"
              onMouseLeave={() => setHoverChartIdx(null)}
            >
              <defs>
                <linearGradient id="annGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0099DA" stopOpacity={0.28} />
                  <stop offset="65%" stopColor="#0099DA" stopOpacity={0.08} />
                  <stop offset="100%" stopColor="#0099DA" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="annLineGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#043366" />
                  <stop offset="50%" stopColor="#0099DA" />
                  <stop offset="100%" stopColor="#043366" />
                </linearGradient>
                <linearGradient id="annLineAlertGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#043366" />
                  <stop offset="45%" stopColor="#D97706" />
                  <stop offset="100%" stopColor="#DC2626" />
                </linearGradient>
                <linearGradient id="annZoneMzz" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#F59E0B" stopOpacity={0.14} />
                  <stop offset="100%" stopColor="#F59E0B" stopOpacity={0.03} />
                </linearGradient>
                <linearGradient id="annZoneOver" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#DC2626" stopOpacity={0.16} />
                  <stop offset="100%" stopColor="#DC2626" stopOpacity={0.04} />
                </linearGradient>
                <linearGradient id="annSpotlight" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0099DA" stopOpacity={0.14} />
                  <stop offset="100%" stopColor="#0099DA" stopOpacity={0.02} />
                </linearGradient>
                <filter id="annGlow" x="-20%" y="-20%" width="140%" height="140%">
                  <feDropShadow dx="0" dy="2.5" stdDeviation="4" floodColor="#0099DA" floodOpacity="0.55" />
                </filter>
                <filter id="annAlertGlow" x="-20%" y="-20%" width="140%" height="140%">
                  <feDropShadow dx="0" dy="2.5" stdDeviation="4.5" floodColor="#DC2626" floodOpacity="0.52" />
                </filter>
              </defs>

              {/* Soft Overflow Warning Bands */}
              <rect
                x={lpad.left}
                y={lpad.top}
                width={lplotW}
                height={Math.max(0, ly(capCeiling) - lpad.top)}
                fill="url(#annZoneOver)"
              />
              <rect
                x={lpad.left}
                y={ly(capCeiling)}
                width={lplotW}
                height={Math.max(0, ly(baseCeiling) - ly(capCeiling))}
                fill="url(#annZoneMzz)"
              />

              {[0, 0.25, 0.5, 0.75, 1].map((f, idx) => {
                const v = maxLineVal * f;
                const y = ly(v);
                return (
                  <g key={idx}>
                    <line
                      x1={lpad.left}
                      y1={y}
                      x2={lw - lpad.right}
                      y2={y}
                      stroke="#E2E8F0"
                      strokeDasharray={idx === 0 ? undefined : '3 3'}
                    />
                    <text
                      x={lpad.left - 8}
                      y={y + 4}
                      textAnchor="end"
                      className="fill-slate-400 text-[10px] font-mono-num"
                    >
                      {v >= 1000000 ? `${(v / 1000000).toFixed(1)}M` : `${Math.round(v / 1000)}k`}
                    </text>
                  </g>
                );
              })}

              {/* Hover Column Spotlight */}
              {hoverChartIdx !== null && chartRows[hoverChartIdx] && (() => {
                const colW = Math.max(24, lplotW / Math.max(1, chartRows.length - 1));
                const cx = lx(hoverChartIdx);
                return (
                  <rect
                    x={Math.max(lpad.left, cx - colW / 2)}
                    y={lpad.top}
                    width={Math.min(colW, lw - lpad.right - Math.max(lpad.left, cx - colW / 2))}
                    height={lplotH}
                    rx={6}
                    fill="url(#annSpotlight)"
                    className="pointer-events-none transition-all duration-150"
                  />
                );
              })()}

              {/* Capacity Thresholds (animated dash march when hovering!) */}
              <line
                x1={lpad.left}
                y1={ly(baseCeiling)}
                x2={lw - lpad.right}
                y2={ly(baseCeiling)}
                stroke="#D97706"
                strokeDasharray="6 4"
                strokeWidth={hoverChartIdx !== null ? 1.8 : 1.3}
                className={hoverChartIdx !== null ? 'kn-threshold-march' : ''}
              />
              <text
                x={lw - lpad.right - 4}
                y={ly(baseCeiling) - 5}
                textAnchor="end"
                className="fill-amber-700 text-[10px] font-semibold"
              >
                HSA+RACK ({formatInt(baseCeiling)})
              </text>

              <line
                x1={lpad.left}
                y1={ly(capCeiling)}
                x2={lw - lpad.right}
                y2={ly(capCeiling)}
                stroke="#DC2626"
                strokeDasharray="6 4"
                strokeWidth={hoverChartIdx !== null ? 1.9 : 1.4}
                className={hoverChartIdx !== null ? 'kn-threshold-march' : ''}
              />
              <text
                x={lw - lpad.right - 4}
                y={ly(capCeiling) - 5}
                textAnchor="end"
                className="fill-red-600 text-[10px] font-semibold"
              >
                Total +MZZ ({formatInt(capCeiling)})
              </text>

              {/* Animated Area & Curve Draw */}
              <path
                d={`${smoothLine(
                  chartRows.map((c, i) => ({ x: lx(i), y: ly(c.endingStock) }))
                )} L ${lx(chartRows.length - 1)} ${lpad.top + lplotH} L ${lx(0)} ${lpad.top + lplotH} Z`}
                fill="url(#annGrad)"
                className="kn-area-reveal"
              />
              {(() => {
                const curvePathD = smoothLine(
                  chartRows.map((c, i) => ({ x: lx(i), y: ly(c.endingStock) }))
                );
                const hovRow = hoverChartIdx !== null ? chartRows[hoverChartIdx] : null;
                const hovPct = hovRow
                  ? scenarioMode === '100'
                    ? hovRow.pctCap100
                    : hovRow.pctCapAlt
                  : 0;
                const isOver = hovPct >= 100;
                return (
                  <>
                    {/* Main curve drawing smoothly from left to right */}
                    <path
                      pathLength={100}
                      d={curvePathD}
                      fill="none"
                      stroke={
                        hoverChartIdx !== null
                          ? isOver
                            ? 'url(#annLineAlertGrad)'
                            : 'url(#annLineGrad)'
                          : '#043366'
                      }
                      strokeWidth={hoverChartIdx !== null ? 3.6 : 2.8}
                      strokeLinecap="round"
                      className="kn-curve-draw transition-[stroke-width] duration-200"
                      style={
                        hoverChartIdx !== null
                          ? { filter: isOver ? 'url(#annAlertGlow)' : 'url(#annGlow)' }
                          : undefined
                      }
                    />
                    {/* Luminous cyan traveling rayita gliding continuously along the curve */}
                    {chartRows.length > 1 && (
                      <>
                        <path
                          pathLength={100}
                          d={curvePathD}
                          fill="none"
                          stroke={isOver ? '#F87171' : '#38BDF8'}
                          strokeWidth={4.2}
                          strokeLinecap="round"
                          className="kn-curve-comet pointer-events-none"
                          style={{
                            filter: isOver ? 'url(#annAlertGlow)' : 'url(#annGlow)',
                          }}
                        />
                        {/* Glowing lead orb riding the curve on draw reveal */}
                        <g className="pointer-events-none">
                          <circle r={6.5} fill="#38BDF8" opacity={0.32}>
                            <animateMotion
                              dur="1.25s"
                              fill="freeze"
                              path={curvePathD}
                              calcMode="spline"
                              keyPoints="0;1"
                              keyTimes="0;1"
                              keySplines="0.22 1 0.36 1"
                            />
                            <animate
                              attributeName="opacity"
                              values="0.38;0.38;0"
                              keyTimes="0;0.82;1"
                              dur="1.45s"
                              fill="freeze"
                            />
                          </circle>
                          <circle r={3.5} fill="#FFFFFF" stroke="#0099DA" strokeWidth={2}>
                            <animateMotion
                              dur="1.25s"
                              fill="freeze"
                              path={curvePathD}
                              calcMode="spline"
                              keyPoints="0;1"
                              keyTimes="0;1"
                              keySplines="0.22 1 0.36 1"
                            />
                            <animate
                              attributeName="opacity"
                              values="1;1;0"
                              keyTimes="0;0.85;1"
                              dur="1.45s"
                              fill="freeze"
                            />
                          </circle>
                        </g>
                      </>
                    )}
                  </>
                );
              })()}

              {/* Crosshair */}
              {hoverChartIdx !== null && chartRows[hoverChartIdx] && (
                <line
                  x1={lx(hoverChartIdx)}
                  y1={lpad.top}
                  x2={lx(hoverChartIdx)}
                  y2={lpad.top + lplotH}
                  stroke="#0099DA"
                  strokeWidth={1.4}
                  strokeDasharray="4 3"
                />
              )}

              {/* Points + Overflow Pulse Rings + X labels */}
              {chartRows.map((c, i) => {
                const px = lx(i);
                const py = ly(c.endingStock);
                const isHov = hoverChartIdx === i;
                const isFocused = focusedRow?.raw.id === c.raw.id;
                const occPct = scenarioMode === '100' ? c.pctCap100 : c.pctCapAlt;
                const isOver = occPct >= 100;
                const isWarn = occPct >= 85 && !isOver;
                const ptColor = isOver ? '#DC2626' : isWarn ? '#D97706' : '#0099DA';

                return (
                  <g key={c.raw.id}>
                    {/* Soft expanding ring on overflow or active hover */}
                    {(isOver || isHov) && (
                      <circle
                        cx={px}
                        cy={py}
                        r={isHov ? 8.5 : 6.5}
                        fill="none"
                        stroke={ptColor}
                        strokeWidth={isHov ? 2 : 1.5}
                        className="kn-overflow-ring pointer-events-none"
                      />
                    )}
                    {(isHov || isFocused) && (
                      <circle
                        cx={px}
                        cy={py}
                        r={isHov ? 12 : 9.5}
                        fill={ptColor}
                        opacity={isHov ? 0.24 : 0.18}
                        className="transition-all duration-150"
                      />
                    )}
                    <circle
                      cx={px}
                      cy={py}
                      r={isHov ? 6 : isFocused ? 5.2 : isOver ? 4 : 3.2}
                      fill={isHov || isFocused ? '#FFFFFF' : ptColor}
                      stroke={ptColor}
                      strokeWidth={isHov || isFocused ? 3 : 1.2}
                      className="kn-point-pop transition-[r,stroke-width] duration-150"
                      style={{ animationDelay: `${0.32 + i * 0.045}s` }}
                    />
                    {isHov && (
                      <text
                        x={px}
                        y={Math.max(lpad.top + 10, py - 14)}
                        textAnchor="middle"
                        className="text-[10px] font-mono-num font-bold pointer-events-none"
                        fill={isOver ? '#DC2626' : '#043366'}
                      >
                        {formatPct(occPct)}
                      </text>
                    )}

                    {/* X Axis label pill on hover/focus */}
                    {(isHov || isFocused) && (
                      <rect
                        x={px - 18}
                        y={lh - 22}
                        width={36}
                        height={16}
                        rx={5}
                        fill={isOver ? '#DC2626' : '#043366'}
                        className="pointer-events-none"
                      />
                    )}
                    <text
                      x={px}
                      y={lh - 10.5}
                      textAnchor="middle"
                      className={`text-[9.5px] pointer-events-none transition-colors ${
                        isHov || isFocused ? 'fill-white font-bold' : 'fill-slate-500'
                      }`}
                    >
                      {c.raw.monthName.slice(0, 3)}
                    </text>

                    <rect
                      x={i === 0 ? lpad.left : px - lplotW / Math.max(2, chartRows.length * 2)}
                      y={lpad.top}
                      width={lplotW / Math.max(1, chartRows.length - 1)}
                      height={lplotH}
                      fill="transparent"
                      className="cursor-pointer"
                      onMouseEnter={() => setHoverChartIdx(i)}
                      onClick={() => {
                        const monthNum =
                          selectedYear === '2027' ? c.raw.sortOrder - 12 : c.raw.sortOrder;
                        onSelectMonthIndex(monthNum);
                      }}
                    />
                  </g>
                );
              })}
            </svg>

            {hoverChartIdx !== null && chartRows[hoverChartIdx] && (() => {
              const hr = chartRows[hoverChartIdx];
              const pctBase = scenarioMode === '100' ? hr.pctCap100 : hr.pctCapAlt;
              const pctTotal = scenarioMode === '100' ? hr.pctCapMzz100 : hr.pctCapMzzAlt;
              const capRef = scenarioMode === '100' ? hr.capBase : hr.capAlt;
              const deltaCap = capRef - hr.endingStock;
              const isOver = pctBase >= 100;
              const barColor = isOver ? '#EF4444' : pctBase >= 85 ? '#F59E0B' : '#38BDF8';

              return (
                <div
                  className={`kn-tooltip-in pointer-events-none absolute top-2 z-20 bg-[#043366]/96 backdrop-blur-sm text-white rounded-xl px-3.5 py-2.5 shadow-2xl border text-xs min-w-[225px] ${
                    isOver ? 'border-red-400/70' : 'border-[#0099DA]/50'
                  }`}
                  style={{
                    left:
                      hoverChartIdx > chartRows.length * 0.56
                        ? `calc(${((lx(hoverChartIdx) / lw) * 100).toFixed(1)}% - 238px)`
                        : `calc(${((lx(hoverChartIdx) / lw) * 100).toFixed(1)}% + 14px)`,
                  }}
                >
                  <div className="flex items-center justify-between gap-2 font-semibold border-b border-white/15 pb-1.5 mb-2">
                    <span>
                      {hr.raw.monthName} {selectedYear}
                    </span>
                    <span
                      className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                        isOver
                          ? 'bg-red-500/25 text-red-200'
                          : pctBase >= 85
                          ? 'bg-amber-500/25 text-amber-200'
                          : 'bg-sky-400/20 text-sky-200'
                      }`}
                    >
                      {isOver ? 'Sobrepaso' : pctBase >= 85 ? 'Alerta' : 'Óptimo'}
                    </span>
                  </div>
                  <div className="space-y-1 font-mono-num text-[11px]">
                    <div className="flex justify-between gap-4">
                      <span className="text-sky-200">Stock Final:</span>
                      <strong>
                        {formatInt(hr.endingStock)} {unitSuffix}
                      </strong>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className="text-sky-200">Cap. HSA+RACK:</span>
                      <span>{formatInt(capRef)}</span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className="text-sky-200">% HSA+RACK:</span>
                      <strong style={{ color: barColor }}>{formatPct(pctBase)}</strong>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className="text-sky-200">% Total +MZZ:</span>
                      <strong>{formatPct(pctTotal)}</strong>
                    </div>
                    <div className="flex justify-between gap-4 pt-1 border-t border-white/10">
                      <span className="text-sky-200">{deltaCap >= 0 ? 'Disponible:' : 'Exceso:'}</span>
                      <strong className={deltaCap >= 0 ? 'text-emerald-300' : 'text-red-300'}>
                        {deltaCap >= 0 ? `+${formatInt(deltaCap)}` : formatInt(deltaCap)}
                      </strong>
                    </div>
                  </div>
                  <div className="mt-2 h-1.5 w-full rounded-full bg-white/15 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${Math.min(100, Math.max(2, pctBase))}%`,
                        backgroundColor: barColor,
                      }}
                    />
                  </div>
                </div>
              );
            })()}
          </div>
        </InteractiveCard>

        {/* Right: Monthly Inbound vs Outbound Bars */}
        <InteractiveCard className="xl:col-span-5 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h3 className="text-base font-semibold text-slate-900 flex items-center gap-1.5">
                <TrendingUp className="w-4 h-4 text-[#0099DA]" />
                Ingresos vs Salidas {selectedYear}
              </h3>
              <p className="text-xs text-slate-500">
                {selectedYear === '2026' ? 'Enero – Diciembre' : 'Enero – Febrero 2027'} (clic para filtrar mes)
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 text-[11px] text-slate-500">
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#043366]" /> In
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#0099DA]" /> Out
              </span>
              <button
                type="button"
                onClick={() => setBarsScrollKey((k) => k + 1)}
                title="Repetir animación de barras"
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 bg-slate-50 hover:bg-sky-50 hover:border-[#0099DA]/50 hover:text-[#043366] text-slate-600 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                Animar
              </button>
            </div>
          </div>

          <div ref={barsCardRef} className="relative overflow-hidden rounded-xl">
            <svg
              key={`bars-${chartReplayKey}-${barsScrollKey}-${selectedYear}-${unitMode}`}
              viewBox={`0 0 ${bw} ${bh}`}
              className="w-full h-auto select-none"
              onMouseLeave={() => setHoverBarIdx(null)}
            >
              <defs>
                <linearGradient id="annInBarGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#1D6CC7" />
                  <stop offset="55%" stopColor="#08427D" />
                  <stop offset="100%" stopColor="#043366" />
                </linearGradient>
                <linearGradient id="annOutBarGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#7DD3FC" />
                  <stop offset="50%" stopColor="#0099DA" />
                  <stop offset="100%" stopColor="#0277BD" />
                </linearGradient>
                <linearGradient id="annBarSheen" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#FFFFFF" stopOpacity={0} />
                  <stop offset="50%" stopColor="#FFFFFF" stopOpacity={0.42} />
                  <stop offset="100%" stopColor="#FFFFFF" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="annBarSpot" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0099DA" stopOpacity={0.15} />
                  <stop offset="100%" stopColor="#0099DA" stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="annBaseLineGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#043366" />
                  <stop offset="50%" stopColor="#0099DA" />
                  <stop offset="100%" stopColor="#38BDF8" />
                </linearGradient>
                <filter id="annBarGlow" x="-30%" y="-30%" width="160%" height="160%">
                  <feDropShadow dx="0" dy="3" stdDeviation="4.5" floodColor="#0099DA" floodOpacity="0.55" />
                </filter>
              </defs>

              {[0, 0.25, 0.5, 0.75, 1].map((f, idx) => {
                const v = maxBar * f;
                const y = bpad.top + bplotH - f * bplotH;
                return (
                  <g key={idx}>
                    <line
                      x1={bpad.left}
                      y1={y}
                      x2={bw - bpad.right}
                      y2={y}
                      stroke="#E2E8F0"
                      strokeDasharray={idx === 0 ? undefined : '3 3'}
                    />
                    <text
                      x={bpad.left - 8}
                      y={y + 4}
                      textAnchor="end"
                      className="fill-slate-400 text-[10px] font-mono-num"
                    >
                      {v >= 1000000 ? `${(v / 1000000).toFixed(1)}M` : `${Math.round(v / 1000)}k`}
                    </text>
                  </g>
                );
              })}

              {/* Animated gradient baseline sweep */}
              <rect
                x={bpad.left}
                y={bpad.top + bplotH - 1}
                width={bplotW}
                height={2}
                rx={1}
                fill="url(#annBaseLineGrad)"
                className="kn-baseline-draw pointer-events-none"
              />

              {barRows.map((r, i) => {
                const cx = bpad.left + i * bGroupW + bGroupW / 2;
                const inH = (r.inbound / maxBar) * bplotH;
                const outH = (r.outbound / maxBar) * bplotH;
                const isFocused = focusedRow?.raw.id === r.raw.id;
                const isHov = hoverBarIdx === i || isFocused;
                const isDim =
                  (hoverBarIdx !== null && hoverBarIdx !== i) ||
                  (hoverBarIdx === null && focusedRow !== null && !isFocused);

                return (
                  <g
                    key={r.raw.id}
                    className="cursor-pointer transition-opacity duration-200"
                    opacity={isDim ? 0.3 : 1}
                    onMouseEnter={() => setHoverBarIdx(i)}
                    onClick={() => {
                      const monthNum =
                        selectedYear === '2027' ? r.raw.sortOrder - 12 : r.raw.sortOrder;
                      onSelectMonthIndex(focusedRow?.raw.id === r.raw.id ? 'all' : monthNum);
                    }}
                  >
                    {/* Hover Spotlight Column */}
                    {isHov && (
                      <rect
                        x={cx - bGroupW * 0.44}
                        y={bpad.top}
                        width={bGroupW * 0.88}
                        height={bplotH}
                        rx={6}
                        fill="url(#annBarSpot)"
                      />
                    )}

                    {/* Staggered Wave-Spring Rise Wrapper */}
                    <g
                      className="kn-bar-rise"
                      style={{
                        transformOrigin: `${cx}px ${bpad.top + bplotH}px`,
                        animationDelay: `${i * 0.055}s`,
                      }}
                    >
                      <g
                        style={{
                          transformOrigin: `${cx}px ${bpad.top + bplotH}px`,
                          transform: isHov ? 'scaleY(1.06) scaleX(1.13)' : 'scale(1)',
                          transition: 'transform 220ms cubic-bezier(0.16, 1, 0.3, 1)',
                          filter: isHov ? 'url(#annBarGlow)' : undefined,
                        }}
                      >
                        {/* Inbound bar */}
                        <rect
                          x={cx - bBarW - 1.5}
                          y={bpad.top + bplotH - inH}
                          width={bBarW}
                          height={Math.max(2, inH)}
                          rx={3.5}
                          fill={isHov ? 'url(#annInBarGrad)' : '#043366'}
                        />
                        {/* Outbound bar */}
                        <rect
                          x={cx + 1.5}
                          y={bpad.top + bplotH - outH}
                          width={bBarW}
                          height={Math.max(2, outH)}
                          rx={3.5}
                          fill={isHov ? 'url(#annOutBarGrad)' : '#0099DA'}
                        />
                        {/* Luminous rising sheen & top cap glow on hovered bars */}
                        {isHov && r.inbound > 0 && (
                          <>
                            <rect
                              x={cx - bBarW - 1.5}
                              y={bpad.top + bplotH - inH}
                              width={bBarW}
                              height={Math.max(2, inH)}
                              rx={3.5}
                              fill="url(#annBarSheen)"
                              className="kn-bar-shimmer pointer-events-none"
                            />
                            <rect
                              x={cx - bBarW - 1.5}
                              y={bpad.top + bplotH - inH}
                              width={bBarW}
                              height={3}
                              rx={1.5}
                              fill="#7DD3FC"
                              opacity={0.9}
                              className="pointer-events-none"
                            />
                          </>
                        )}
                        {isHov && r.outbound > 0 && (
                          <>
                            <rect
                              x={cx + 1.5}
                              y={bpad.top + bplotH - outH}
                              width={bBarW}
                              height={Math.max(2, outH)}
                              rx={3.5}
                              fill="url(#annBarSheen)"
                              className="kn-bar-shimmer pointer-events-none"
                              style={{ animationDelay: '0.2s' }}
                            />
                            <rect
                              x={cx + 1.5}
                              y={bpad.top + bplotH - outH}
                              width={bBarW}
                              height={3}
                              rx={1.5}
                              fill="#FFFFFF"
                              opacity={0.9}
                              className="pointer-events-none"
                            />
                          </>
                        )}
                      </g>
                    </g>

                    {isHov && r.inbound > 0 && (
                      <text
                        x={cx - bBarW / 2 - 1.5}
                        y={Math.max(14, bpad.top + bplotH - inH - 12)}
                        textAnchor="middle"
                        className="fill-[#043366] text-[9px] font-mono-num font-bold pointer-events-none"
                      >
                        {r.inbound >= 1000000
                          ? `${(r.inbound / 1000000).toFixed(2)}M`
                          : `${Math.round(r.inbound / 1000)}k`}
                      </text>
                    )}
                    {isHov && r.outbound > 0 && (
                      <text
                        x={cx + bBarW / 2 + 1.5}
                        y={Math.max(14, bpad.top + bplotH - outH - 12)}
                        textAnchor="middle"
                        className="fill-[#0099DA] text-[9px] font-mono-num font-bold pointer-events-none"
                      >
                        {r.outbound >= 1000000
                          ? `${(r.outbound / 1000000).toFixed(2)}M`
                          : `${Math.round(r.outbound / 1000)}k`}
                      </text>
                    )}

                    {/* Active Month Label Pill */}
                    {isHov && (
                      <rect
                        x={cx - 16}
                        y={bh - 22}
                        width={32}
                        height={16}
                        rx={5}
                        fill="#043366"
                        className="pointer-events-none"
                      />
                    )}
                    <text
                      x={cx}
                      y={bh - 10.5}
                      textAnchor="middle"
                      className={`text-[10px] pointer-events-none ${
                        isHov ? 'fill-white font-bold' : 'fill-slate-500'
                      }`}
                    >
                      {r.raw.monthName.slice(0, 3)}
                    </text>

                    {/* Invisible full-column hit target so hovering empty space above small bars triggers smoothly */}
                    <rect
                      x={cx - bGroupW / 2}
                      y={bpad.top}
                      width={bGroupW}
                      height={bplotH + 24}
                      fill="transparent"
                    />
                  </g>
                );
              })}
            </svg>

            {hoverBarIdx !== null && barRows[hoverBarIdx] && (() => {
              const br = barRows[hoverBarIdx];
              const net = br.inbound - br.outbound;
              const sum = Math.max(1, br.inbound + br.outbound);
              const inShare = (br.inbound / sum) * 100;
              return (
                <div
                  className="kn-tooltip-in pointer-events-none absolute top-2 z-20 bg-[#043366]/96 backdrop-blur-sm text-white rounded-xl px-3.5 py-2.5 shadow-2xl border border-[#0099DA]/50 text-xs min-w-[195px]"
                  style={{
                    left: hoverBarIdx > barRows.length * 0.52 ? '10px' : undefined,
                    right: hoverBarIdx <= barRows.length * 0.52 ? '10px' : undefined,
                  }}
                >
                  <div className="font-semibold border-b border-white/15 pb-1 mb-1.5">
                    {br.raw.monthName} {selectedYear}
                  </div>
                  <div className="space-y-1 font-mono-num text-[11px]">
                    <div className="flex justify-between gap-4">
                      <span className="text-sky-200">Ingresos:</span>
                      <strong>
                        {formatInt(br.inbound)} {unitSuffix}
                      </strong>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className="text-sky-200">Salidas:</span>
                      <strong className="text-[#38BDF8]">
                        {formatInt(br.outbound)} {unitSuffix}
                      </strong>
                    </div>
                    <div className="flex justify-between gap-4 pt-1 border-t border-white/10">
                      <span className="text-sky-200">Balance Neto:</span>
                      <strong className={net >= 0 ? 'text-amber-300' : 'text-emerald-300'}>
                        {net >= 0 ? `+${formatInt(net)}` : formatInt(net)}
                      </strong>
                    </div>
                  </div>
                  {br.inbound + br.outbound > 0 && (
                    <div className="mt-2 h-1.5 w-full rounded-full bg-[#38BDF8]/80 overflow-hidden flex">
                      <div
                        className="h-full bg-white transition-all duration-300"
                        style={{ width: `${inShare}%` }}
                      />
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        </InteractiveCard>
      </div>

      {/* Row 3: Quick Monthly Registration Form + Full 2026 Projection Table */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Quick Monthly Edit Form (3 cols) */}
        <InteractiveCard className="xl:col-span-3 p-4">
          <h3 className="text-sm font-semibold text-slate-900 mb-1">
            Registrar / Ajustar Mes
          </h3>
          <p className="text-[11px] text-slate-500 mb-3">
            Edita valores en {unitMode === 'cartons' ? 'cartones' : 'piezas'} directo en SQLite
          </p>

          {selectedComputed && (
            <form onSubmit={handleSaveSelectedRow} className="space-y-3 text-xs">
              <div>
                <label className="block font-medium text-slate-600 mb-1">Mes</label>
                <select
                  value={selectedRowId}
                  onChange={(e) => handleSelectRowSync(e.target.value, true)}
                  className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white font-semibold text-[#043366] outline-none"
                >
                  {yearRows.map((c) => (
                    <option key={c.raw.id} value={c.raw.id}>
                      {c.raw.monthName} ({c.raw.sourceLabel})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-medium text-[#043366] mb-1">Ingresos</label>
                  <input
                    type="number"
                    min={0}
                    value={inInput}
                    onChange={(e) => setInInput(e.target.value)}
                    className="w-full px-2.5 py-1.5 font-mono-num text-right border border-slate-200 rounded-lg focus:border-[#0099DA] outline-none"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#0099DA] mb-1">Salidas</label>
                  <input
                    type="number"
                    min={0}
                    value={outInput}
                    onChange={(e) => setOutInput(e.target.value)}
                    className="w-full px-2.5 py-1.5 font-mono-num text-right border border-slate-200 rounded-lg focus:border-[#0099DA] outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-medium text-slate-600 mb-1">Pérdida Cap.</label>
                  <input
                    type="number"
                    min={0}
                    value={lossInput}
                    onChange={(e) => setLossInput(e.target.value)}
                    className="w-full px-2.5 py-1.5 font-mono-num text-right border border-slate-200 rounded-lg focus:border-[#0099DA] outline-none"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-600 mb-1">Ingreso Cap.</label>
                  <input
                    type="number"
                    min={0}
                    value={gainInput}
                    onChange={(e) => setGainInput(e.target.value)}
                    className="w-full px-2.5 py-1.5 font-mono-num text-right border border-slate-200 rounded-lg focus:border-[#0099DA] outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block font-medium text-slate-600 mb-1">
                  Stock Inicial Fijo (opcional)
                </label>
                <input
                  type="number"
                  min={0}
                  placeholder="Automático (mes anterior)"
                  value={initOverrideInput}
                  onChange={(e) => setInitOverrideInput(e.target.value)}
                  className="w-full px-2.5 py-1.5 font-mono-num text-right border border-slate-200 rounded-lg focus:border-[#0099DA] outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={savingRow}
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 font-semibold text-white bg-[#043366] hover:bg-[#022347] rounded-lg transition-colors cursor-pointer"
              >
                {savedFlash ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-300" />
                    Mes Guardado
                  </>
                ) : (
                  <>
                    <CalendarCheck2 className="w-4 h-4" />
                    Guardar {selectedComputed.raw.monthName}
                  </>
                )}
              </button>
            </form>
          )}
        </InteractiveCard>

        {/* Full 2026 Projection Table (9 cols) */}
        <InteractiveCard className="xl:col-span-9 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-[#043366] text-white">
            <div className="text-sm font-semibold">
              PROYECCIÓN DE CAPACIDAD ALMACENAMIENTO {selectedYear}
              {focusedRow ? ` · ${focusedRow.raw.monthName.toUpperCase()}` : ' · ENE – DIC'} ·{' '}
              {unitMode === 'cartons' ? 'CARTONES' : 'UNIDADES'} (
              {scenarioMode === '100' ? 'HSA+RACK 100%' : `HSA+RACK ${annual.config.altScenarioPct}%`})
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-sky-200 font-mono-num">
              <div className="flex items-center bg-white/10 border border-white/15 rounded-md p-0.5">
                <button
                  type="button"
                  onClick={() => handleStepTableMonth(-1)}
                  title="Mes anterior"
                  className="p-1 text-sky-200 hover:text-white hover:bg-white/15 rounded cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <span className="px-2 font-sans text-[11px] font-semibold text-white">
                  {focusedRow ? focusedRow.raw.monthName : 'Todos'}
                </span>
                <button
                  type="button"
                  onClick={() => handleStepTableMonth(1)}
                  title="Mes siguiente"
                  className="p-1 text-sky-200 hover:text-white hover:bg-white/15 rounded cursor-pointer"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
              {focusedRow && (
                <button
                  type="button"
                  onClick={() => onSelectMonthIndex('all')}
                  className="font-sans px-2.5 py-1 bg-white/15 hover:bg-white/25 text-white rounded-md text-[11px] font-medium cursor-pointer"
                >
                  Ver todos ({selectedYear})
                </button>
              )}
              <span>
                Cap: {formatInt(scenarioMode === '100' ? (focusedRow ?? yearRows[0])?.capBase ?? 0 : (focusedRow ?? yearRows[0])?.capAlt ?? 0)} · +Mzz:{' '}
                {formatInt((focusedRow ?? yearRows[0])?.capMzz ?? 0)}
              </span>
            </div>
          </div>

          <div className="overflow-x-auto kn-scroll">
            <table className="w-full text-right border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                  <th className="py-2.5 px-3 text-left">Mes</th>
                  <th className="py-2.5 px-2">Pérdida</th>
                  <th className="py-2.5 px-2">Ingreso Cap</th>
                  <th className="py-2.5 px-2">Capacidad</th>
                  <th className="py-2.5 px-2">Cap Mzz</th>
                  <th className="py-2.5 px-2">Total Cap</th>
                  <th className="py-2.5 px-2">Stock Inicial</th>
                  <th className="py-2.5 px-2">Ingresos</th>
                  <th className="py-2.5 px-2">Salidas</th>
                  <th className="py-2.5 px-2">Stock Final</th>
                  <th className="py-2.5 px-2">% Capacidad</th>
                  <th className="py-2.5 px-3">% Cap + Mzz</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono-num">
                {tableRows.map((r) => {
                  const capShown = scenarioMode === '100' ? r.capBase : r.capAlt;
                  const totalShown = scenarioMode === '100' ? r.totalCap100 : r.totalCapAlt;
                  const pctMain = scenarioMode === '100' ? r.pctCap100 : r.pctCapAlt;
                  const pctMzz = scenarioMode === '100' ? r.pctCapMzz100 : r.pctCapMzzAlt;
                  const isSel = r.raw.id === selectedRowId;

                  return (
                    <tr
                      key={r.raw.id}
                      onClick={() => setSelectedRowId(r.raw.id)}
                      className={`cursor-pointer transition-colors ${
                        isSel ? 'bg-sky-50/80' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="py-2 px-3 text-left font-sans font-semibold text-[#043366] whitespace-nowrap">
                        {r.raw.monthName}
                      </td>
                      <td className="py-2 px-2 text-slate-500">
                        {formatInt(unitMode === 'cartons' ? r.raw.lossCartons : r.raw.lossPcs)}
                      </td>
                      <td className="py-2 px-2 text-slate-500">
                        {formatInt(unitMode === 'cartons' ? r.raw.gainCartons : r.raw.gainPcs)}
                      </td>
                      <td className="py-2 px-2 text-slate-700">{formatInt(capShown)}</td>
                      <td className="py-2 px-2 text-slate-600">{formatInt(r.capMzz)}</td>
                      <td className="py-2 px-2 font-medium text-slate-800">
                        {formatInt(totalShown)}
                      </td>
                      <td className="py-2 px-2 bg-amber-50/60 text-slate-800">
                        {formatInt(r.initialStock)}
                      </td>
                      <td className="py-2 px-2 bg-emerald-50/60 text-slate-900">
                        {formatInt(r.inbound)}
                      </td>
                      <td className="py-2 px-2 bg-emerald-50/60 text-slate-900">
                        {formatInt(r.outbound)}
                      </td>
                      <td className="py-2 px-2 font-semibold text-slate-900">
                        {formatInt(r.endingStock)}
                      </td>
                      <td
                        className={`py-2 px-2 font-semibold ${
                          pctMain >= 100
                            ? 'bg-red-100 text-red-700'
                            : pctMain >= 85
                            ? 'bg-amber-50 text-amber-800'
                            : 'text-slate-700'
                        }`}
                      >
                        {formatPct(pctMain)}
                      </td>
                      <td
                        className={`py-2 px-3 font-semibold ${
                          pctMzz >= 100
                            ? 'bg-red-100 text-red-700'
                            : pctMzz >= 85
                            ? 'bg-amber-50 text-amber-800'
                            : 'text-[#043366]'
                        }`}
                      >
                        {formatPct(pctMzz)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </InteractiveCard>
      </div>
    </div>
  );
};
