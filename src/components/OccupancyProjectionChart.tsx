import React, { useMemo, useState } from 'react';
import type { ComputedScenarioResult, FacilitySettings, ForecastPlan, UnitMode } from '../types/forecast';
import { formatInt, formatPct, toUnitNumber } from '../utils/calculations';

interface Props {
  results: ComputedScenarioResult[];
  plan: ForecastPlan;
  settings: FacilitySettings;
  unitMode: UnitMode;
  selectedDayNum: number | null;
  onSelectDay?: (dayNum: number) => void;
}

type ChartMetric = 'occupancy' | 'volume';

export const OccupancyProjectionChart: React.FC<Props> = ({
  results,
  plan,
  settings,
  unitMode,
  selectedDayNum,
  onSelectDay,
}) => {
  const [metric, setMetric] = useState<ChartMetric>('occupancy');
  const [hoverDay, setHoverDay] = useState<number | null>(null);
  const [hoverScenarioId, setHoverScenarioId] = useState<string | null>(null);

  const visibleResults = useMemo(
    () => results.filter((r) => r.scenario.isVisible),
    [results]
  );

  const days = visibleResults[0]?.rows ?? [];
  const totalCapacityPcs = plan.baseCapacityPcs + plan.mezzanineCapacityPcs;
  const maxCapacityUnit =
    unitMode === 'cartons' ? plan.cartonsCapacity : totalCapacityPcs;

  const width = 920;
  const height = 320;
  const pad = { top: 26, right: 24, bottom: 34, left: 66 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const yDomain = useMemo(() => {
    if (metric === 'occupancy') {
      const maxData = visibleResults.reduce(
        (acc, r) => Math.max(acc, r.summary.peakOccupancyPct),
        0
      );
      const upper = Math.max(100, Math.ceil((maxData + 8) / 10) * 10);
      return { min: 0, max: Math.min(130, upper) };
    } else {
      const maxData = visibleResults.reduce((acc, r) => {
        const scMax = r.rows.reduce(
          (m, row) => Math.max(m, toUnitNumber(row.endingStockPcs, unitMode, plan.pcsPerCarton)),
          0
        );
        return Math.max(acc, scMax);
      }, maxCapacityUnit);
      const upper = Math.ceil((maxData * 1.1) / 100000) * 100000 || maxData * 1.1;
      return { min: 0, max: upper };
    }
  }, [metric, visibleResults, unitMode, plan.pcsPerCarton, maxCapacityUnit]);

  const xPos = (idx: number) => {
    if (days.length <= 1) return pad.left + plotW / 2;
    return pad.left + (idx / (days.length - 1)) * plotW;
  };

  const yPos = (val: number) => {
    const ratio = (val - yDomain.min) / (yDomain.max - yDomain.min || 1);
    return pad.top + plotH - Math.max(0, Math.min(1.05, ratio)) * plotH;
  };

  const buildSmoothPath = (points: Array<{ x: number; y: number }>) => {
    if (points.length === 0) return '';
    if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
    let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[i];
      const p1 = points[i + 1];
      const midX = (p0.x + p1.x) / 2;
      d += ` C ${midX.toFixed(1)} ${p0.y.toFixed(1)}, ${midX.toFixed(1)} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
    }
    return d;
  };

  const activeDay = hoverDay ?? selectedDayNum;
  const activeIdx = activeDay ? days.findIndex((d) => d.dayNum === activeDay) : -1;

  const yTicks = useMemo(() => {
    const count = 5;
    const ticks: number[] = [];
    for (let i = 0; i <= count; i++) {
      ticks.push(yDomain.min + ((yDomain.max - yDomain.min) * i) / count);
    }
    return ticks;
  }, [yDomain]);

  const primarySeries =
    visibleResults.find((r) => r.scenario.id === hoverScenarioId) ?? visibleResults[0];

  const activePrimaryVal =
    activeIdx >= 0 && primarySeries?.rows[activeIdx]
      ? metric === 'occupancy'
        ? unitMode === 'cartons'
          ? primarySeries.rows[activeIdx].cartonsOccupancyPct
          : primarySeries.rows[activeIdx].occupancyPct
        : toUnitNumber(
            primarySeries.rows[activeIdx].endingStockPcs,
            unitMode,
            plan.pcsPerCarton
          )
      : null;

  return (
    <div className="p-5">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
        <div>
          <h3 className="text-base font-semibold text-slate-900 tracking-tight">
            Curva de Ocupación y Proyección de Stock
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Pasa el mouse sobre la gráfica o sobre cualquier escenario para aislar su curva
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Interactive Hover Legend */}
          <div className="hidden lg:flex items-center gap-2 text-xs text-slate-600 mr-1">
            {visibleResults.map((r) => {
              const isIsolated = hoverScenarioId === r.scenario.id;
              return (
                <span
                  key={r.scenario.id}
                  onMouseEnter={() => setHoverScenarioId(r.scenario.id)}
                  onMouseLeave={() => setHoverScenarioId(null)}
                  className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md transition-all cursor-pointer whitespace-nowrap ${
                    isIsolated
                      ? 'bg-sky-50 text-[#043366] ring-1 ring-[#0099DA]/40 scale-105'
                      : 'hover:bg-slate-100'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-sm inline-block"
                    style={{ backgroundColor: r.scenario.color }}
                  />
                  <span className="font-medium text-slate-700">{r.scenario.name}</span>
                </span>
              );
            })}
          </div>

          {/* Metric Segmented Switch */}
          <div className="flex items-center p-0.5 bg-slate-100 rounded-lg border border-slate-200/80">
            <button
              type="button"
              onClick={() => setMetric('occupancy')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                metric === 'occupancy'
                  ? 'bg-white text-[#043366] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              % Ocupación
            </button>
            <button
              type="button"
              onClick={() => setMetric('volume')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                metric === 'volume'
                  ? 'bg-white text-[#043366] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Volumen ({unitMode === 'cartons' ? 'Cartones' : 'Piezas'})
            </button>
          </div>
        </div>
      </div>

      {/* SVG Canvas */}
      <div className="relative w-full overflow-hidden">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto select-none"
          onMouseLeave={() => setHoverDay(null)}
        >
          <defs>
            {visibleResults.map((r, i) => (
              <linearGradient
                key={r.scenario.id}
                id={`grad-${i}`}
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop offset="0%" stopColor={r.scenario.color} stopOpacity={0.22} />
                <stop offset="100%" stopColor={r.scenario.color} stopOpacity={0} />
              </linearGradient>
            ))}
            <linearGradient id="hoverBeam" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0099DA" stopOpacity="0.14" />
              <stop offset="50%" stopColor="#0099DA" stopOpacity="0.06" />
              <stop offset="100%" stopColor="#0099DA" stopOpacity="0.01" />
            </linearGradient>
            <filter id="lineGlow" x="-15%" y="-15%" width="130%" height="130%">
              <feDropShadow dx="0" dy="2" stdDeviation="3" floodColor="#0099DA" floodOpacity="0.35" />
            </filter>
          </defs>

          {/* Horizontal Grid Lines */}
          {yTicks.map((t, idx) => {
            const y = yPos(t);
            return (
              <g key={idx}>
                <line
                  x1={pad.left}
                  y1={y}
                  x2={width - pad.right}
                  y2={y}
                  stroke="#E2E8F0"
                  strokeDasharray={idx === 0 ? undefined : '3 3'}
                  strokeWidth={1}
                />
                <text
                  x={pad.left - 10}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-400 text-[10px] font-mono-num"
                >
                  {metric === 'occupancy'
                    ? `${Math.round(t)}%`
                    : t >= 1000000
                    ? `${(t / 1000000).toFixed(1)}M`
                    : `${Math.round(t / 1000)}k`}
                </text>
              </g>
            );
          })}

          {/* Vertical Laser Spotlight Band for Hovered Day */}
          {activeIdx >= 0 && (
            <rect
              x={xPos(activeIdx) - 16}
              y={pad.top}
              width={32}
              height={plotH}
              rx={6}
              fill="url(#hoverBeam)"
            />
          )}

          {/* Threshold Reference Lines */}
          {metric === 'occupancy' ? (
            <>
              <line
                x1={pad.left}
                y1={yPos(settings.warningThresholdPct)}
                x2={width - pad.right}
                y2={yPos(settings.warningThresholdPct)}
                stroke="#D97706"
                strokeDasharray="5 4"
                strokeWidth={1.2}
                opacity={0.65}
              />
              <text
                x={width - pad.right - 4}
                y={yPos(settings.warningThresholdPct) - 5}
                textAnchor="end"
                className="fill-amber-600 text-[10px] font-medium"
              >
                Alerta {settings.warningThresholdPct}%
              </text>

              <line
                x1={pad.left}
                y1={yPos(100)}
                x2={width - pad.right}
                y2={yPos(100)}
                stroke="#DC2626"
                strokeDasharray="6 4"
                strokeWidth={1.4}
                opacity={0.75}
              />
              <text
                x={width - pad.right - 4}
                y={yPos(100) - 5}
                textAnchor="end"
                className="fill-red-600 text-[10px] font-semibold"
              >
                Capacidad Máx 100%
              </text>
            </>
          ) : (
            <>
              <line
                x1={pad.left}
                y1={yPos(maxCapacityUnit)}
                x2={width - pad.right}
                y2={yPos(maxCapacityUnit)}
                stroke="#DC2626"
                strokeDasharray="6 4"
                strokeWidth={1.4}
                opacity={0.75}
              />
              <text
                x={width - pad.right - 4}
                y={yPos(maxCapacityUnit) - 5}
                textAnchor="end"
                className="fill-red-600 text-[10px] font-semibold"
              >
                Techo: {formatInt(maxCapacityUnit)}
              </text>
            </>
          )}

          {/* Area fill for primary or hovered scenario */}
          {primarySeries && primarySeries.rows.length > 1 && (
            <path
              d={`${buildSmoothPath(
                primarySeries.rows.map((row, i) => ({
                  x: xPos(i),
                  y: yPos(
                    metric === 'occupancy'
                      ? unitMode === 'cartons'
                        ? row.cartonsOccupancyPct
                        : row.occupancyPct
                      : toUnitNumber(row.endingStockPcs, unitMode, plan.pcsPerCarton)
                  ),
                }))
              )} L ${xPos(primarySeries.rows.length - 1)} ${pad.top + plotH} L ${xPos(0)} ${pad.top + plotH} Z`}
              fill={`url(#grad-${Math.max(0, visibleResults.findIndex((r) => r.scenario.id === primarySeries.scenario.id))})`}
              className="transition-opacity duration-200"
            />
          )}

          {/* Horizontal Laser Crosshair to Y-axis */}
          {activeIdx >= 0 && activePrimaryVal !== null && (
            <g>
              <line
                x1={pad.left}
                y1={yPos(activePrimaryVal)}
                x2={xPos(activeIdx)}
                y2={yPos(activePrimaryVal)}
                stroke="#0099DA"
                strokeWidth={1}
                strokeDasharray="3 3"
                opacity={0.65}
              />
              <rect
                x={4}
                y={yPos(activePrimaryVal) - 9}
                width={pad.left - 10}
                height={18}
                rx={4}
                fill="#043366"
              />
              <text
                x={pad.left - 11}
                y={yPos(activePrimaryVal) + 3.5}
                textAnchor="end"
                className="fill-white text-[9.5px] font-mono-num font-semibold"
              >
                {metric === 'occupancy'
                  ? formatPct(activePrimaryVal)
                  : activePrimaryVal >= 1000000
                  ? `${(activePrimaryVal / 1000000).toFixed(2)}M`
                  : `${Math.round(activePrimaryVal / 1000)}k`}
              </text>
            </g>
          )}

          {/* Vertical Laser Crosshair */}
          {activeIdx >= 0 && (
            <line
              x1={xPos(activeIdx)}
              y1={pad.top}
              x2={xPos(activeIdx)}
              y2={pad.top + plotH}
              stroke="#0099DA"
              strokeWidth={1.4}
              strokeDasharray="4 3"
              opacity={0.85}
            />
          )}

          {/* Scenario Curves + Glowing Halos */}
          {visibleResults.map((res, sIdx) => {
            const isDimmed = hoverScenarioId !== null && hoverScenarioId !== res.scenario.id;
            const isFocused = hoverScenarioId === res.scenario.id;
            const pts = res.rows.map((row, i) => ({
              x: xPos(i),
              y: yPos(
                metric === 'occupancy'
                  ? unitMode === 'cartons'
                    ? row.cartonsOccupancyPct
                    : row.occupancyPct
                  : toUnitNumber(row.endingStockPcs, unitMode, plan.pcsPerCarton)
              ),
            }));
            const pathD = buildSmoothPath(pts);

            return (
              <g
                key={res.scenario.id}
                opacity={isDimmed ? 0.25 : 1}
                className="transition-opacity duration-200"
              >
                <path
                  d={pathD}
                  fill="none"
                  stroke={res.scenario.color}
                  strokeWidth={isFocused ? 3.5 : sIdx === 0 ? 2.8 : 2.1}
                  strokeLinecap="round"
                  strokeDasharray={sIdx > 2 ? '5 3' : undefined}
                  style={isFocused || activeIdx >= 0 ? { filter: 'url(#lineGlow)' } : undefined}
                />

                {pts.map((pt, idx) => {
                  const isHighlighted = activeIdx === idx;
                  return (
                    <g key={idx}>
                      {isHighlighted && (
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r={10}
                          fill={res.scenario.color}
                          opacity={0.22}
                        />
                      )}
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isHighlighted ? 5.2 : isFocused ? 3.2 : 2.2}
                        fill={isHighlighted ? '#FFFFFF' : res.scenario.color}
                        stroke={res.scenario.color}
                        strokeWidth={isHighlighted ? 2.8 : 0}
                      />
                    </g>
                  );
                })}
              </g>
            );
          })}

          {/* X Axis Day Labels */}
          {days.map((d, idx) => {
            const isActive = activeIdx === idx;
            const showLabel =
              isActive ||
              days.length <= 16 ||
              idx === 0 ||
              idx === days.length - 1 ||
              d.dayNum % 2 === 1;
            if (!showLabel) return null;
            return (
              <g key={d.dayNum}>
                {isActive && (
                  <rect
                    x={xPos(idx) - 11}
                    y={height - 22}
                    width={22}
                    height={16}
                    rx={4}
                    fill="#043366"
                  />
                )}
                <text
                  x={xPos(idx)}
                  y={height - 10}
                  textAnchor="middle"
                  className={`text-[10px] font-mono-num ${
                    isActive ? 'fill-white font-bold' : 'fill-slate-400'
                  }`}
                >
                  {String(d.dayNum).padStart(2, '0')}
                </text>
              </g>
            );
          })}

          {/* Invisible Interactive Columns */}
          {days.map((d, idx) => {
            const colW = plotW / Math.max(1, days.length - 1);
            const xStart = idx === 0 ? pad.left : xPos(idx) - colW / 2;
            return (
              <rect
                key={d.dayNum}
                x={xStart}
                y={pad.top}
                width={colW}
                height={plotH}
                fill="transparent"
                className="cursor-crosshair"
                onMouseEnter={() => setHoverDay(d.dayNum)}
                onClick={() => onSelectDay?.(d.dayNum)}
              />
            );
          })}
        </svg>

        {/* Floating Corporate Readout Tooltip */}
        {activeIdx >= 0 && days[activeIdx] && (
          <div
            className="pointer-events-none absolute top-2 z-20 bg-[#043366]/95 backdrop-blur-xs text-white rounded-xl px-3.5 py-2.5 shadow-xl border border-[#0099DA]/40 min-w-[235px] transition-all duration-150 ease-out"
            style={{
              left:
                activeIdx > days.length * 0.6
                  ? `calc(${((xPos(activeIdx) / width) * 100).toFixed(1)}% - 250px)`
                  : `calc(${((xPos(activeIdx) / width) * 100).toFixed(1)}% + 16px)`,
            }}
          >
            <div className="flex items-center justify-between text-[11px] text-sky-200 border-b border-white/15 pb-1.5 mb-1.5">
              <span className="font-semibold text-white">
                Día {String(days[activeIdx].dayNum).padStart(2, '0')} · {days[activeIdx].dayName}
              </span>
              <span className="font-mono-num">
                {days[activeIdx].isWorkingDay ? 'WD' : 'No WD'}
              </span>
            </div>
            <div className="space-y-1">
              {visibleResults.map((r) => {
                const row = r.rows[activeIdx];
                if (!row) return null;
                const occ =
                  unitMode === 'cartons' ? row.cartonsOccupancyPct : row.occupancyPct;
                const vol = toUnitNumber(row.endingStockPcs, unitMode, plan.pcsPerCarton);
                return (
                  <div key={r.scenario.id} className="flex items-center justify-between gap-4 text-xs">
                    <span className="inline-flex items-center gap-1.5 text-slate-200">
                      <span
                        className="w-2 h-2 rounded-xs"
                        style={{ backgroundColor: r.scenario.color }}
                      />
                      {r.scenario.name}
                    </span>
                    <span className="font-mono-num font-semibold text-white">
                      {formatInt(vol)} · {formatPct(occ)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
