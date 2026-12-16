import React, { useState } from 'react';
import type { ComputedScenarioResult, ForecastPlan, UnitMode } from '../types/forecast';
import { formatInt, formatPct, toUnitNumber } from '../utils/calculations';

interface Props {
  activeResult: ComputedScenarioResult | undefined;
  plan: ForecastPlan;
  unitMode: UnitMode;
}

export const OutboundMixDonut: React.FC<Props> = ({ activeResult, plan, unitMode }) => {
  const [hoveredKey, setHoveredKey] = useState<'inbound' | 'b2b' | 'b2c' | null>(null);

  if (!activeResult) return null;
  const { totalInboundPcs, totalB2BPcs, totalB2CPcs } = activeResult.summary;
  const totalVol = Math.max(1, totalInboundPcs + totalB2BPcs + totalB2CPcs);

  const slices = [
    {
      key: 'inbound' as const,
      label: 'Inbound (Ingresos)',
      pcs: totalInboundPcs,
      color: '#043366',
      pct: (totalInboundPcs / totalVol) * 100,
    },
    {
      key: 'b2b' as const,
      label: 'Salida B2B',
      pcs: totalB2BPcs,
      color: '#0099DA',
      pct: (totalB2BPcs / totalVol) * 100,
    },
    {
      key: 'b2c' as const,
      label: 'Salida B2C',
      pcs: totalB2CPcs,
      color: '#14B8A6',
      pct: (totalB2CPcs / totalVol) * 100,
    },
  ];

  const r = 56;
  const circ = 2 * Math.PI * r;
  let cumulativePct = 0;

  const focusedSlice = hoveredKey ? slices.find((s) => s.key === hoveredKey) : null;

  return (
    <div className="p-5">
      <div className="mb-4">
        <h3 className="text-base font-semibold text-slate-900 tracking-tight">
          Participación de Movimientos ({activeResult.scenario.name})
        </h3>
        <p className="text-xs text-slate-500 mt-0.5">
          Pasa el mouse sobre el anillo o las tarjetas para resaltar cada operación
        </p>
      </div>

      <div className="flex flex-col sm:flex-row items-center gap-6">
        {/* Interactive Donut SVG with Glow & Pop-out */}
        <div className="relative w-48 h-48 shrink-0 flex items-center justify-center">
          <svg
            viewBox="0 0 156 156"
            className="w-full h-full -rotate-90 overflow-visible"
          >
            <defs>
              <filter id="donutGlow" x="-25%" y="-25%" width="150%" height="150%">
                <feDropShadow dx="0" dy="0" stdDeviation="4" floodColor="#0099DA" floodOpacity="0.45" />
              </filter>
            </defs>

            {/* Inner reactive tracking ring */}
            <circle
              cx={78}
              cy={78}
              r={41}
              fill="none"
              stroke={focusedSlice ? focusedSlice.color : '#E2E8F0'}
              strokeWidth={focusedSlice ? 2.5 : 1}
              opacity={focusedSlice ? 0.45 : 0.7}
              className="transition-all duration-200"
            />

            {slices.map((sl) => {
              const segLen = (sl.pct / 100) * circ;
              const offset = -(cumulativePct / 100) * circ;
              cumulativePct += sl.pct;
              const isHover = hoveredKey === sl.key;
              return (
                <circle
                  key={sl.key}
                  cx={78}
                  cy={78}
                  r={isHover ? r + 2 : r}
                  fill="none"
                  stroke={sl.color}
                  strokeWidth={isHover ? 24 : 17}
                  strokeDasharray={`${Math.max(0, segLen - 2)} ${circ}`}
                  strokeDashoffset={offset}
                  className="transition-all duration-200 ease-out cursor-pointer"
                  opacity={hoveredKey && !isHover ? 0.36 : 1}
                  style={isHover ? { filter: 'url(#donutGlow)' } : undefined}
                  onMouseEnter={() => setHoveredKey(sl.key)}
                  onMouseLeave={() => setHoveredKey(null)}
                />
              );
            })}
          </svg>

          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-4 transition-transform duration-200">
            <span className="text-[10px] font-medium text-slate-500">
              {focusedSlice ? focusedSlice.label : 'Volumen Total'}
            </span>
            <span
              className="text-lg font-bold font-mono-num mt-0.5 transition-colors duration-150"
              style={{ color: focusedSlice ? focusedSlice.color : '#043366' }}
            >
              {focusedSlice
                ? formatPct(focusedSlice.pct)
                : formatInt(toUnitNumber(totalVol, unitMode, plan.pcsPerCarton))}
            </span>
            <span className="text-[10px] font-mono-num text-slate-500">
              {focusedSlice
                ? `${formatInt(toUnitNumber(focusedSlice.pcs, unitMode, plan.pcsPerCarton))} ${
                    unitMode === 'cartons' ? 'cjs' : 'pcs'
                  }`
                : unitMode === 'cartons'
                ? 'cartones mov.'
                : 'piezas mov.'}
            </span>
          </div>
        </div>

        {/* Interactive Legend */}
        <div className="flex-1 w-full space-y-2.5">
          {slices.map((sl) => {
            const isHover = hoveredKey === sl.key;
            return (
              <div
                key={sl.key}
                onMouseEnter={() => setHoveredKey(sl.key)}
                onMouseLeave={() => setHoveredKey(null)}
                className={`p-2.5 rounded-lg border transition-all duration-200 ease-out cursor-pointer ${
                  isHover
                    ? 'bg-sky-50/90 border-[#0099DA] translate-x-1.5 shadow-sm'
                    : 'bg-slate-50/70 border-slate-200/80 hover:bg-white'
                }`}
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-2 font-medium text-slate-800">
                    <span
                      className={`w-2.5 h-2.5 rounded-xs transition-transform duration-200 ${
                        isHover ? 'scale-125' : ''
                      }`}
                      style={{ backgroundColor: sl.color }}
                    />
                    {sl.label}
                  </span>
                  <span className="font-mono-num font-semibold text-slate-900">
                    {formatPct(sl.pct)}
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500 font-mono-num">
                  <span>
                    {formatInt(toUnitNumber(sl.pcs, unitMode, plan.pcsPerCarton))}{' '}
                    {unitMode === 'cartons' ? 'cartones' : 'piezas'}
                  </span>
                  <span>
                    {formatInt(
                      toUnitNumber(
                        Math.round(sl.pcs / Math.max(1, activeResult.summary.workingDaysCount)),
                        unitMode,
                        plan.pcsPerCarton
                      )
                    )}{' '}
                    / WD
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
