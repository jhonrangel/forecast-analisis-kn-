import React, { useState } from 'react';
import type { ComputedScenarioResult, ForecastPlan, UnitMode } from '../types/forecast';
import { formatInt, toUnitNumber } from '../utils/calculations';

interface Props {
  result: ComputedScenarioResult | undefined;
  plan: ForecastPlan;
  unitMode: UnitMode;
  selectedDayNum: number | null;
  onSelectDay?: (dayNum: number) => void;
}

export const DailyFlowChart: React.FC<Props> = ({
  result,
  plan,
  unitMode,
  selectedDayNum,
  onSelectDay,
}) => {
  const [hoverDay, setHoverDay] = useState<number | null>(null);

  if (!result) return null;
  const rows = result.rows;

  const width = 920;
  const height = 260;
  const pad = { top: 28, right: 20, bottom: 32, left: 58 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const maxDaily = rows.reduce((acc, r) => {
    const inVal = toUnitNumber(r.inboundPcs, unitMode, plan.pcsPerCarton);
    const outVal = toUnitNumber(r.totalOutboundPcs, unitMode, plan.pcsPerCarton);
    return Math.max(acc, inVal, outVal);
  }, 1000);

  const yMax = Math.ceil((maxDaily * 1.18) / 10000) * 10000 || maxDaily * 1.18;
  const groupW = plotW / Math.max(1, rows.length);
  const barW = Math.max(5, Math.min(12, groupW * 0.35));

  const yPos = (val: number) => pad.top + plotH - (val / yMax) * plotH;
  const activeDay = hoverDay ?? selectedDayNum;
  const activeIdx = activeDay ? rows.findIndex((r) => r.dayNum === activeDay) : -1;
  const activeRow = activeIdx >= 0 ? rows[activeIdx] : null;

  return (
    <div className="p-5">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
        <div>
          <h3 className="text-base font-semibold text-slate-900 tracking-tight">
            Flujo Diario: Ingresos vs Salidas ({result.scenario.name})
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Pasa el mouse sobre cualquier día para resaltar sus barras y ver el flujo neto
          </p>
        </div>

        <div className="flex items-center gap-4 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-[#043366]" />
            Ingreso (Inbound)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-[#0099DA]" />
            Salida B2B
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-[#14B8A6]" />
            Salida B2C
          </span>
        </div>
      </div>

      <div className="relative w-full overflow-hidden">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto select-none"
          onMouseLeave={() => setHoverDay(null)}
        >
          <defs>
            <filter id="barGlow" x="-25%" y="-25%" width="150%" height="150%">
              <feDropShadow dx="0" dy="2" stdDeviation="3.5" floodColor="#0099DA" floodOpacity="0.4" />
            </filter>
            <linearGradient id="barSpotlight" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0099DA" stopOpacity="0.14" />
              <stop offset="100%" stopColor="#0099DA" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {[0, 0.25, 0.5, 0.75, 1].map((frac, idx) => {
            const val = yMax * frac;
            const y = yPos(val);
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
                  {val >= 1000 ? `${Math.round(val / 1000)}k` : Math.round(val)}
                </text>
              </g>
            );
          })}

          {rows.map((r, idx) => {
            const cx = pad.left + idx * groupW + groupW / 2;
            const inVal = toUnitNumber(r.inboundPcs, unitMode, plan.pcsPerCarton);
            const b2bVal = toUnitNumber(r.b2bPcs, unitMode, plan.pcsPerCarton);
            const b2cVal = toUnitNumber(r.b2cPcs, unitMode, plan.pcsPerCarton);
            const outTotal = b2bVal + b2cVal;

            const inH = (inVal / yMax) * plotH;
            const b2bH = (b2bVal / yMax) * plotH;
            const b2cH = (b2cVal / yMax) * plotH;

            const isActive = activeDay === r.dayNum;
            const isDimmed = hoverDay !== null && hoverDay !== r.dayNum;

            return (
              <g
                key={r.dayNum}
                className="cursor-pointer transition-opacity duration-150"
                opacity={isDimmed ? 0.38 : 1}
                onMouseEnter={() => setHoverDay(r.dayNum)}
                onClick={() => onSelectDay?.(r.dayNum)}
              >
                {isActive && (
                  <rect
                    x={pad.left + idx * groupW + 1}
                    y={pad.top}
                    width={Math.max(6, groupW - 2)}
                    height={plotH}
                    fill="url(#barSpotlight)"
                    rx={5}
                  />
                )}

                <g
                  style={{
                    transformOrigin: `${cx}px ${pad.top + plotH}px`,
                    transform: isActive ? 'scaleY(1.04) scaleX(1.12)' : 'scale(1)',
                    transition: 'transform 180ms cubic-bezier(0.16, 1, 0.3, 1)',
                    filter: isActive ? 'url(#barGlow)' : undefined,
                  }}
                >
                  {/* Inbound Bar */}
                  <rect
                    x={cx - barW - 1}
                    y={pad.top + plotH - inH}
                    width={barW}
                    height={Math.max(0, inH)}
                    fill="#043366"
                    rx={2}
                  />

                  {/* B2B Bar */}
                  <rect
                    x={cx + 1}
                    y={pad.top + plotH - b2bH}
                    width={barW}
                    height={Math.max(0, b2bH)}
                    fill="#0099DA"
                    rx={2}
                  />

                  {/* B2C Bar */}
                  <rect
                    x={cx + 1}
                    y={pad.top + plotH - b2bH - b2cH}
                    width={barW}
                    height={Math.max(0, b2cH)}
                    fill="#14B8A6"
                    rx={2}
                  />
                </g>

                {/* Live value tags right above hovered bars */}
                {isActive && inVal > 0 && (
                  <text
                    x={cx - barW / 2 - 1}
                    y={Math.max(12, pad.top + plotH - inH - 7)}
                    textAnchor="middle"
                    className="fill-[#043366] text-[9px] font-mono-num font-bold"
                  >
                    {inVal >= 1000 ? `${(inVal / 1000).toFixed(0)}k` : inVal}
                  </text>
                )}
                {isActive && outTotal > 0 && (
                  <text
                    x={cx + barW / 2 + 1}
                    y={Math.max(12, pad.top + plotH - b2bH - b2cH - 7)}
                    textAnchor="middle"
                    className="fill-[#0099DA] text-[9px] font-mono-num font-bold"
                  >
                    {outTotal >= 1000 ? `${(outTotal / 1000).toFixed(0)}k` : outTotal}
                  </text>
                )}

                {(isActive || rows.length <= 16 || idx === 0 || idx === rows.length - 1 || r.dayNum % 2 === 1) && (
                  <g>
                    {isActive && (
                      <rect
                        x={cx - 10}
                        y={height - 21}
                        width={20}
                        height={15}
                        rx={4}
                        fill="#043366"
                      />
                    )}
                    <text
                      x={cx}
                      y={height - 10}
                      textAnchor="middle"
                      className={`text-[10px] font-mono-num ${
                        isActive ? 'fill-white font-bold' : 'fill-slate-400'
                      }`}
                    >
                      {String(r.dayNum).padStart(2, '0')}
                    </text>
                  </g>
                )}
              </g>
            );
          })}
        </svg>

        {/* Floating Tooltip when hovering bars */}
        {hoverDay !== null && activeRow && activeIdx >= 0 && (
          <div
            className="pointer-events-none absolute top-1 z-20 bg-[#043366]/95 backdrop-blur-xs text-white rounded-xl px-3.5 py-2 shadow-xl border border-[#0099DA]/40 text-xs transition-all duration-150 ease-out"
            style={{
              left:
                activeIdx > rows.length * 0.62
                  ? `calc(${(((pad.left + activeIdx * groupW) / width) * 100).toFixed(1)}% - 195px)`
                  : `calc(${(((pad.left + activeIdx * groupW + groupW) / width) * 100).toFixed(1)}% + 8px)`,
            }}
          >
            <div className="font-semibold border-b border-white/15 pb-1 mb-1">
              Día {String(activeRow.dayNum).padStart(2, '0')} · {activeRow.dayName}
            </div>
            <div className="space-y-0.5 font-mono-num text-[11px]">
              <div className="flex justify-between gap-4">
                <span className="text-sky-200">Ingreso:</span>
                <strong>{formatInt(toUnitNumber(activeRow.inboundPcs, unitMode, plan.pcsPerCarton))}</strong>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-sky-200">B2B:</span>
                <strong>{formatInt(toUnitNumber(activeRow.b2bPcs, unitMode, plan.pcsPerCarton))}</strong>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-sky-200">B2C:</span>
                <strong>{formatInt(toUnitNumber(activeRow.b2cPcs, unitMode, plan.pcsPerCarton))}</strong>
              </div>
            </div>
          </div>
        )}

        {activeRow && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-4 px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs">
            <div className="font-medium text-slate-800">
              Día {String(activeRow.dayNum).padStart(2, '0')} · {activeRow.dayName}{' '}
              <span className="text-slate-400">·</span>{' '}
              <span className="text-slate-600">
                {activeRow.isWorkingDay ? 'Día hábil (WD)' : 'Día no hábil'}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-5 font-mono-num">
              <span className="text-[#043366]">
                Ingreso: <strong>{formatInt(toUnitNumber(activeRow.inboundPcs, unitMode, plan.pcsPerCarton))}</strong>
              </span>
              <span className="text-[#0099DA]">
                B2B: <strong>{formatInt(toUnitNumber(activeRow.b2bPcs, unitMode, plan.pcsPerCarton))}</strong>
              </span>
              <span className="text-teal-600">
                B2C: <strong>{formatInt(toUnitNumber(activeRow.b2cPcs, unitMode, plan.pcsPerCarton))}</strong>
              </span>
              <span
                className={
                  activeRow.inboundPcs - activeRow.totalOutboundPcs >= 0
                    ? 'text-amber-700 font-semibold'
                    : 'text-emerald-700 font-semibold'
                }
              >
                Flujo Neto:{' '}
                {activeRow.inboundPcs - activeRow.totalOutboundPcs >= 0 ? '+' : ''}
                {formatInt(
                  toUnitNumber(
                    activeRow.inboundPcs - activeRow.totalOutboundPcs,
                    unitMode,
                    plan.pcsPerCarton
                  )
                )}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
