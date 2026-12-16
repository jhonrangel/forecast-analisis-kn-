import React, { useState } from 'react';
import { CalendarDays, TrendingUp } from 'lucide-react';
import type { FacilitySettings, MonthlyPlanSummary, UnitMode } from '../types/forecast';
import { formatInt, formatPct, toUnitNumber } from '../utils/calculations';

interface Props {
  summaries: MonthlyPlanSummary[];
  activePlanId: string;
  onSelectPlan: (planId: string) => void;
  unitMode: UnitMode;
  pcsPerCarton: number;
  settings: FacilitySettings;
  onCreateNewPlan: () => void;
}

export const MonthlyComparisonPanel: React.FC<Props> = ({
  summaries,
  activePlanId,
  onSelectPlan,
  unitMode,
  pcsPerCarton,
  settings,
  onCreateNewPlan,
}) => {
  const [hoverPlanId, setHoverPlanId] = useState<string | null>(null);

  if (summaries.length === 0) return null;

  const width = 560;
  const height = 225;
  const pad = { top: 28, right: 20, bottom: 34, left: 52 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const maxFlow = summaries.reduce((acc, m) => {
    const inU = toUnitNumber(m.totalInboundPcs, unitMode, pcsPerCarton);
    const outU = toUnitNumber(m.totalOutboundPcs, unitMode, pcsPerCarton);
    return Math.max(acc, inU, outU);
  }, 10000);
  const yMax = Math.ceil((maxFlow * 1.18) / 100000) * 100000 || maxFlow * 1.15;

  const groupW = plotW / Math.max(1, summaries.length);
  const barW = Math.max(16, Math.min(36, groupW * 0.28));

  const hoveredMonth = hoverPlanId
    ? summaries.find((m) => m.planId === hoverPlanId) ?? null
    : null;

  return (
    <div className="p-5">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
        <div>
          <h3 className="text-base font-semibold text-slate-900 tracking-tight flex items-center gap-2">
            <CalendarDays className="w-4 h-4 text-[#043366]" />
            Resumen Comparativo Mes a Mes
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Consolidado automático de todos tus meses registrados · Pasa el mouse o haz clic para abrir un mes
          </p>
        </div>

        <button
          type="button"
          onClick={onCreateNewPlan}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#043366] bg-sky-50 border border-sky-200 hover:bg-[#043366] hover:text-white rounded-lg transition-colors cursor-pointer"
        >
          + Agregar Nuevo Mes
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        {/* Left 5 cols: Interactive Month-by-Month Bar Chart */}
        <div className="lg:col-span-5 relative bg-slate-50/70 border border-slate-200/80 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs mb-2">
            <span className="font-semibold text-slate-700 flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5 text-[#0099DA]" />
              Inbound vs Outbound Mensual
            </span>
            <div className="flex items-center gap-3 text-[11px] text-slate-500">
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-xs bg-[#043366]" /> Inbound
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-xs bg-[#0099DA]" /> Outbound
              </span>
            </div>
          </div>

          <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto select-none">
            <defs>
              <filter id="monthGlow" x="-20%" y="-20%" width="140%" height="140%">
                <feDropShadow dx="0" dy="3" stdDeviation="4" floodColor="#0099DA" floodOpacity="0.38" />
              </filter>
            </defs>

            {[0, 0.25, 0.5, 0.75, 1].map((frac, idx) => {
              const val = yMax * frac;
              const y = pad.top + plotH - frac * plotH;
              return (
                <g key={idx}>
                  <line
                    x1={pad.left}
                    y1={y}
                    x2={width - pad.right}
                    y2={y}
                    stroke="#E2E8F0"
                    strokeDasharray={idx === 0 ? undefined : '3 3'}
                  />
                  <text
                    x={pad.left - 8}
                    y={y + 4}
                    textAnchor="end"
                    className="fill-slate-400 text-[10px] font-mono-num"
                  >
                    {val >= 1000000
                      ? `${(val / 1000000).toFixed(1)}M`
                      : `${Math.round(val / 1000)}k`}
                  </text>
                </g>
              );
            })}

            {summaries.map((m, idx) => {
              const cx = pad.left + idx * groupW + groupW / 2;
              const inVal = toUnitNumber(m.totalInboundPcs, unitMode, pcsPerCarton);
              const outVal = toUnitNumber(m.totalOutboundPcs, unitMode, pcsPerCarton);
              const inH = (inVal / yMax) * plotH;
              const outH = (outVal / yMax) * plotH;
              const isSelected = m.planId === activePlanId;
              const isHover = hoverPlanId === m.planId;
              const isDimmed = hoverPlanId !== null && hoverPlanId !== m.planId;

              return (
                <g
                  key={m.planId}
                  className="cursor-pointer transition-opacity duration-150"
                  opacity={isDimmed ? 0.42 : 1}
                  onMouseEnter={() => setHoverPlanId(m.planId)}
                  onMouseLeave={() => setHoverPlanId(null)}
                  onClick={() => onSelectPlan(m.planId)}
                >
                  {(isSelected || isHover) && (
                    <rect
                      x={cx - barW - 12}
                      y={pad.top}
                      width={barW * 2 + 24}
                      height={plotH}
                      rx={8}
                      fill="#0099DA"
                      opacity={isHover ? 0.11 : 0.06}
                    />
                  )}

                  <g
                    style={{
                      transformOrigin: `${cx}px ${pad.top + plotH}px`,
                      transform: isHover ? 'scaleY(1.04) scaleX(1.06)' : 'scale(1)',
                      transition: 'transform 180ms cubic-bezier(0.16, 1, 0.3, 1)',
                      filter: isHover ? 'url(#monthGlow)' : undefined,
                    }}
                  >
                    <rect
                      x={cx - barW - 2}
                      y={pad.top + plotH - inH}
                      width={barW}
                      height={Math.max(2, inH)}
                      rx={4}
                      fill="#043366"
                    />

                    <rect
                      x={cx + 2}
                      y={pad.top + plotH - outH}
                      width={barW}
                      height={Math.max(2, outH)}
                      rx={4}
                      fill="#0099DA"
                    />
                  </g>

                  {isHover && (
                    <>
                      <text
                        x={cx - barW / 2 - 2}
                        y={Math.max(14, pad.top + plotH - inH - 8)}
                        textAnchor="middle"
                        className="fill-[#043366] text-[9.5px] font-mono-num font-bold"
                      >
                        {inVal >= 1000000
                          ? `${(inVal / 1000000).toFixed(2)}M`
                          : `${Math.round(inVal / 1000)}k`}
                      </text>
                      <text
                        x={cx + barW / 2 + 2}
                        y={Math.max(14, pad.top + plotH - outH - 8)}
                        textAnchor="middle"
                        className="fill-[#0099DA] text-[9.5px] font-mono-num font-bold"
                      >
                        {outVal >= 1000000
                          ? `${(outVal / 1000000).toFixed(2)}M`
                          : `${Math.round(outVal / 1000)}k`}
                      </text>
                    </>
                  )}

                  <text
                    x={cx}
                    y={height - 12}
                    textAnchor="middle"
                    className={`text-[11px] font-medium ${
                      isSelected || isHover ? 'fill-[#043366] font-bold' : 'fill-slate-600'
                    }`}
                  >
                    {m.monthLabel.slice(0, 3)} {String(m.year).slice(-2)}
                  </text>
                </g>
              );
            })}
          </svg>

          {hoveredMonth && (
            <div className="mt-2 px-3 py-1.5 bg-[#043366] text-white rounded-lg text-[11px] flex items-center justify-between gap-3">
              <span className="font-semibold">{hoveredMonth.name}</span>
              <span className="font-mono-num">
                Prom {formatPct(hoveredMonth.avgOccupancyPct)} · Pico{' '}
                {formatPct(hoveredMonth.peakOccupancyPct)}
              </span>
            </div>
          )}
        </div>

        {/* Right 7 cols: Clean Month-by-Month Executive Ledger */}
        <div className="lg:col-span-7 overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-semibold text-slate-500">
                <th className="py-2.5 pr-3">Mes</th>
                <th className="py-2.5 px-2 text-right">Días Reg.</th>
                <th className="py-2.5 px-2 text-right">Inbound</th>
                <th className="py-2.5 px-2 text-right">Outbound</th>
                <th className="py-2.5 px-2 text-right">Stock Cierre</th>
                <th className="py-2.5 px-2 text-right">Ocup. Prom</th>
                <th className="py-2.5 pl-2 text-right">Pico Máx</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {summaries.map((m) => {
                const isSelected = m.planId === activePlanId;
                const isHover = hoverPlanId === m.planId;
                const occProm =
                  unitMode === 'cartons' ? m.avgCartonsOccupancyPct : m.avgOccupancyPct;
                const isCrit = m.peakOccupancyPct >= settings.criticalThresholdPct;
                const isWarn = m.peakOccupancyPct >= settings.warningThresholdPct && !isCrit;

                return (
                  <tr
                    key={m.planId}
                    onClick={() => onSelectPlan(m.planId)}
                    onMouseEnter={() => setHoverPlanId(m.planId)}
                    onMouseLeave={() => setHoverPlanId(null)}
                    className={`cursor-pointer transition-all duration-150 ${
                      isSelected
                        ? 'bg-sky-50/90 font-medium'
                        : isHover
                        ? 'bg-slate-50 translate-x-1'
                        : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="py-3 pr-3 whitespace-nowrap">
                      <span className="font-semibold text-[#043366]">{m.name}</span>
                      {isSelected && (
                        <span className="ml-2 text-[10px] font-semibold text-[#0099DA]">
                          Activo
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-2 text-right font-mono-num text-slate-600">
                      {m.loggedDaysCount}/{m.totalDaysCount}
                    </td>
                    <td className="py-3 px-2 text-right font-mono-num text-slate-800">
                      {formatInt(toUnitNumber(m.totalInboundPcs, unitMode, pcsPerCarton))}
                    </td>
                    <td className="py-3 px-2 text-right font-mono-num text-[#0099DA] font-medium">
                      {formatInt(toUnitNumber(m.totalOutboundPcs, unitMode, pcsPerCarton))}
                    </td>
                    <td className="py-3 px-2 text-right font-mono-num font-semibold text-slate-900">
                      {formatInt(toUnitNumber(m.endingStockPcs, unitMode, pcsPerCarton))}
                    </td>
                    <td className="py-3 px-2 text-right font-mono-num text-slate-800">
                      {formatPct(occProm)}
                    </td>
                    <td
                      className={`py-3 pl-2 text-right font-mono-num font-semibold ${
                        isCrit
                          ? 'text-red-600'
                          : isWarn
                          ? 'text-amber-600'
                          : 'text-emerald-700'
                      }`}
                    >
                      {formatPct(m.peakOccupancyPct)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
