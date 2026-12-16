import React, { useState } from 'react';
import type { ComputedScenarioResult, FacilitySettings, ForecastPlan, UnitMode } from '../types/forecast';
import { formatInt, formatPct, toUnitNumber } from '../utils/calculations';

interface Props {
  activeResult: ComputedScenarioResult | undefined;
  plan: ForecastPlan;
  settings: FacilitySettings;
  unitMode: UnitMode;
  selectedDayNum: number | null;
  onSelectDay: (dayNum: number) => void;
}

export const DailyHeatmap: React.FC<Props> = ({
  activeResult,
  plan,
  settings,
  unitMode,
  selectedDayNum,
  onSelectDay,
}) => {
  const [hoverDay, setHoverDay] = useState<number | null>(null);
  if (!activeResult) return null;

  const inspectDay = hoverDay ?? selectedDayNum;
  const inspectRow = activeResult.rows.find((r) => r.dayNum === inspectDay) ?? activeResult.rows[0];

  const getTileStyle = (occ: number, isSelected: boolean, isHovered: boolean, isNeighbor: boolean) => {
    if (occ >= settings.criticalThresholdPct) {
      return isSelected || isHovered
        ? 'bg-red-600 text-white border-red-700 shadow-lg shadow-red-600/30'
        : isNeighbor
        ? 'bg-red-200 text-red-950 border-red-300'
        : 'bg-red-100 text-red-900 border-red-200';
    }
    if (occ >= settings.warningThresholdPct) {
      return isSelected || isHovered
        ? 'bg-amber-500 text-white border-amber-600 shadow-lg shadow-amber-500/30'
        : isNeighbor
        ? 'bg-amber-200 text-amber-950 border-amber-300'
        : 'bg-amber-100 text-amber-900 border-amber-200';
    }
    if (occ >= 58) {
      return isSelected || isHovered
        ? 'bg-[#043366] text-white border-[#043366] shadow-lg shadow-[#043366]/35'
        : isNeighbor
        ? 'bg-[#043366]/25 text-[#043366] border-[#043366]/40'
        : 'bg-[#043366]/12 text-[#043366] border-[#043366]/20';
    }
    return isSelected || isHovered
      ? 'bg-[#0099DA] text-white border-[#0099DA] shadow-lg shadow-[#0099DA]/35'
      : isNeighbor
      ? 'bg-sky-100 text-[#043366] border-[#0099DA]/50'
      : 'bg-sky-50 text-[#043366] border-sky-200/80';
  };

  return (
    <div className="p-5 flex flex-col justify-between h-full">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h3 className="text-base font-semibold text-slate-900 tracking-tight">
              Mapa de Calor Diario · Ocupación
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Pasa el mouse o haz clic en cualquier día para inspeccionar y editar
            </p>
          </div>
          <div className="flex items-center gap-2 text-[10px] text-slate-500">
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-xs bg-sky-100 border border-sky-300" />
              Normal
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-xs bg-amber-200 border border-amber-300" />
              Alerta
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-xs bg-red-200 border border-red-300" />
              Crítico
            </span>
          </div>
        </div>

        <div className="grid grid-cols-6 sm:grid-cols-8 md:grid-cols-10 gap-1.5">
          {activeResult.rows.map((r) => {
            const occ = unitMode === 'cartons' ? r.cartonsOccupancyPct : r.occupancyPct;
            const isSelected = selectedDayNum === r.dayNum;
            const isHovered = hoverDay === r.dayNum;
            const isNeighbor =
              hoverDay !== null && Math.abs(hoverDay - r.dayNum) === 1;
            const hasActivity = r.inboundPcs > 0 || r.b2bPcs > 0 || r.b2cPcs > 0;

            return (
              <button
                key={r.dayNum}
                type="button"
                onClick={() => onSelectDay(r.dayNum)}
                onMouseEnter={() => setHoverDay(r.dayNum)}
                onMouseLeave={() => setHoverDay(null)}
                className={`relative border rounded-lg py-2 px-1 text-center transition-all duration-150 ease-out cursor-pointer ${
                  isHovered
                    ? 'scale-112 -translate-y-1 z-20'
                    : isNeighbor
                    ? 'scale-103 z-10'
                    : isSelected
                    ? 'ring-2 ring-[#0099DA] z-10'
                    : ''
                } ${getTileStyle(occ, isSelected, isHovered, isNeighbor)}`}
              >
                <div className="text-[10px] opacity-75 leading-none">
                  {r.dayName.slice(0, 3)}
                </div>
                <div className="font-mono-num text-xs font-bold mt-1">
                  {String(r.dayNum).padStart(2, '0')}
                </div>
                <div className="font-mono-num text-[10px] mt-0.5 opacity-95">
                  {occ.toFixed(0)}%
                </div>
                {hasActivity && (
                  <span
                    aria-hidden="true"
                    className="block w-1 h-1 rounded-full bg-current mx-auto mt-1 opacity-60"
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {inspectRow && (
        <div className="mt-4 px-3.5 py-2.5 bg-slate-50 border border-slate-200/80 rounded-lg flex flex-wrap items-center justify-between gap-3 text-xs transition-colors duration-150">
          <div>
            <span className="font-semibold text-[#043366]">
              Día {String(inspectRow.dayNum).padStart(2, '0')} · {inspectRow.dayName}
            </span>
            <span className="text-slate-400 mx-1.5">·</span>
            <span className="text-slate-600">
              {inspectRow.isWorkingDay ? 'Día hábil' : 'No hábil'}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-4 font-mono-num">
            <span className="text-slate-600">
              In: <strong className="text-slate-900">{formatInt(toUnitNumber(inspectRow.inboundPcs, unitMode, plan.pcsPerCarton))}</strong>
            </span>
            <span className="text-slate-600">
              Out: <strong className="text-slate-900">{formatInt(toUnitNumber(inspectRow.totalOutboundPcs, unitMode, plan.pcsPerCarton))}</strong>
            </span>
            <span className="text-[#043366] font-semibold">
              {formatPct(
                unitMode === 'cartons'
                  ? inspectRow.cartonsOccupancyPct
                  : inspectRow.occupancyPct
              )}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
