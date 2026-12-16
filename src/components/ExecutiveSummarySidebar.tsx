import React from 'react';
import { ArrowUpRight, Layers } from 'lucide-react';
import type { ComputedScenarioResult, FacilitySettings, ForecastPlan, UnitMode } from '../types/forecast';
import { formatInt, formatPct, toUnitNumber } from '../utils/calculations';
import { InteractiveCard } from './InteractiveCard';

interface Props {
  results: ComputedScenarioResult[];
  activeScenarioId: string;
  onSelectScenario: (id: string) => void;
  plan: ForecastPlan;
  settings: FacilitySettings;
  unitMode: UnitMode;
  onOpenSettings: () => void;
}

export const ExecutiveSummarySidebar: React.FC<Props> = ({
  results,
  activeScenarioId,
  onSelectScenario,
  plan,
  settings,
  unitMode,
  onOpenSettings,
}) => {
  const activeResult = results.find((r) => r.scenario.id === activeScenarioId) ?? results[0];
  if (!activeResult) return null;

  const s = activeResult.summary;
  const totalCapPcs = plan.baseCapacityPcs + plan.mezzanineCapacityPcs;
  const inboundWdCount = Math.max(
    1,
    activeResult.rows.filter((r) => r.inboundPcs > 0).length
  );

  return (
    <div className="space-y-4">
      {/* 1. Escenarios (Unidades & Cartones — igual al resumen superior del Excel) */}
      <InteractiveCard className="p-4">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-[#043366] transition-transform duration-200 group-hover:scale-110" />
              Resumen de Escenarios
            </h3>
            <p className="text-[11px] text-slate-500">
              Haz clic para cambiar escenario activo en las gráficas
            </p>
          </div>
          <span className="text-[11px] font-medium text-slate-500">{plan.monthLabel}</span>
        </div>

        <div className="space-y-2">
          {results.map((r) => {
            const isActive = r.scenario.id === activeResult.scenario.id;
            const occMain =
              unitMode === 'cartons'
                ? r.summary.avgCartonsOccupancyPct
                : r.summary.avgOccupancyPct;
            const occPeak =
              unitMode === 'cartons'
                ? r.summary.peakCartonsOccupancyPct
                : r.summary.peakOccupancyPct;
            const isCrit = occPeak >= settings.criticalThresholdPct;
            const isWarn = occPeak >= settings.warningThresholdPct && !isCrit;

            return (
              <button
                key={r.scenario.id}
                type="button"
                onClick={() => onSelectScenario(r.scenario.id)}
                className={`w-full text-left p-2.5 rounded-lg border transition-all duration-150 cursor-pointer group/item ${
                  isActive
                    ? 'bg-sky-50/80 border-[#0099DA] shadow-xs'
                    : 'bg-slate-50/60 border-slate-200/80 hover:bg-white hover:border-[#0099DA]/50 hover:translate-x-0.5'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-2 font-semibold text-slate-800">
                    <span
                      className="w-2.5 h-2.5 rounded-xs shrink-0 transition-transform duration-150 group-hover/item:scale-125"
                      style={{ backgroundColor: r.scenario.color }}
                    />
                    {r.scenario.name}
                  </span>
                  <div className="font-mono-num text-right">
                    <span className="font-bold text-slate-900">{formatPct(occMain)}</span>
                    <span className="text-slate-400 mx-1">·</span>
                    <span
                      className={
                        isCrit
                          ? 'text-red-600 font-semibold'
                          : isWarn
                          ? 'text-amber-600 font-semibold'
                          : 'text-emerald-700 font-medium'
                      }
                    >
                      Pico {formatPct(occPeak)}
                    </span>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="mt-2 h-1.5 w-full bg-slate-200/80 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.min(100, occMain)}%`,
                      backgroundColor: r.scenario.color,
                    }}
                  />
                </div>

                <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500 font-mono-num">
                  <span>Piezas: {formatPct(r.summary.avgOccupancyPct)}</span>
                  <span>Cartones: {formatPct(r.summary.avgCartonsOccupancyPct)}</span>
                </div>
              </button>
            );
          })}
        </div>
      </InteractiveCard>

      {/* 2. Cuadro Capacidad Operativa (INBOUND / B2B / B2C / Total Out) */}
      <InteractiveCard className="p-4">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Capacidad y Flujo ({plan.monthLabel})
            </h3>
            <p className="text-[11px] text-slate-500">
              Escenario activo: <strong className="text-slate-700">{activeResult.scenario.name}</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenSettings}
            className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[#0099DA] hover:text-[#043366] cursor-pointer"
          >
            Ajustar
            <ArrowUpRight className="w-3 h-3" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-[10px] font-semibold text-slate-500">
                <th className="py-1.5 pr-2">Proceso</th>
                <th className="py-1.5 px-1.5 text-right">WD</th>
                <th className="py-1.5 px-1.5 text-right">Cartones</th>
                <th className="py-1.5 px-1.5 text-right">Piezas</th>
                <th className="py-1.5 pl-1.5 text-right">x WD</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              <tr className="hover:bg-sky-50/50 transition-colors">
                <td className="py-2 pr-2 font-semibold text-[#043366]">INBOUND</td>
                <td className="py-2 px-1.5 text-right font-mono-num text-slate-600">
                  {inboundWdCount}
                </td>
                <td className="py-2 px-1.5 text-right font-mono-num text-slate-600">
                  {formatInt(s.totalInboundPcs / plan.pcsPerCarton)}
                </td>
                <td className="py-2 px-1.5 text-right font-mono-num font-semibold text-slate-900 bg-amber-50/70">
                  {formatInt(s.totalInboundPcs)}
                </td>
                <td className="py-2 pl-1.5 text-right font-mono-num text-slate-700">
                  {formatInt(
                    toUnitNumber(
                      Math.round(s.totalInboundPcs / inboundWdCount),
                      unitMode,
                      plan.pcsPerCarton
                    )
                  )}
                </td>
              </tr>

              <tr className="hover:bg-sky-50/50 transition-colors">
                <td className="py-2 pr-2 font-semibold text-[#0099DA]">B2B</td>
                <td className="py-2 px-1.5 text-right font-mono-num text-slate-600">
                  {s.workingDaysCount}
                </td>
                <td className="py-2 px-1.5 text-right font-mono-num text-slate-600">
                  {formatInt(s.totalB2BPcs / plan.pcsPerCarton)}
                </td>
                <td className="py-2 px-1.5 text-right font-mono-num font-medium text-slate-900">
                  {formatInt(s.totalB2BPcs)}
                </td>
                <td className="py-2 pl-1.5 text-right font-mono-num text-slate-700">
                  {formatInt(toUnitNumber(s.b2bPerWd, unitMode, plan.pcsPerCarton))}
                </td>
              </tr>

              <tr className="hover:bg-sky-50/50 transition-colors">
                <td className="py-2 pr-2 font-semibold text-teal-600">B2C</td>
                <td className="py-2 px-1.5 text-right font-mono-num text-slate-600">
                  {s.workingDaysCount}
                </td>
                <td className="py-2 px-1.5 text-right font-mono-num text-slate-600">
                  {formatInt(s.totalB2CPcs / plan.pcsPerCarton)}
                </td>
                <td className="py-2 px-1.5 text-right font-mono-num font-medium text-slate-900">
                  {formatInt(s.totalB2CPcs)}
                </td>
                <td className="py-2 pl-1.5 text-right font-mono-num text-slate-700">
                  {formatInt(toUnitNumber(s.b2cPerWd, unitMode, plan.pcsPerCarton))}
                </td>
              </tr>
            </tbody>
            <tfoot>
              <tr className="border-t border-slate-200 bg-slate-50/90 font-semibold">
                <td className="py-2 pr-2 text-slate-900">Total Out</td>
                <td className="py-2 px-1.5 text-right font-mono-num text-slate-400">—</td>
                <td className="py-2 px-1.5 text-right font-mono-num text-slate-700">
                  {formatInt(s.totalOutboundPcs / plan.pcsPerCarton)}
                </td>
                <td className="py-2 px-1.5 text-right font-mono-num text-slate-900">
                  {formatInt(s.totalOutboundPcs)}
                </td>
                <td className="py-2 pl-1.5 text-right font-mono-num text-slate-800">
                  {formatInt(
                    toUnitNumber(
                      Math.round(s.totalOutboundPcs / Math.max(1, s.workingDaysCount)),
                      unitMode,
                      plan.pcsPerCarton
                    )
                  )}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        {/* Capacidad instalada strip matching Excel top-right boxes */}
        <div className="mt-3 pt-3 border-t border-slate-100 grid grid-cols-3 gap-2 text-[11px]">
          <div className="bg-slate-50 rounded-lg px-2.5 py-1.5">
            <span className="text-slate-500 block">Cap. Base</span>
            <span className="font-mono-num font-semibold text-slate-900">
              {formatInt(plan.baseCapacityPcs)}
            </span>
          </div>
          <div className="bg-slate-50 rounded-lg px-2.5 py-1.5">
            <span className="text-slate-500 block">Total (+MZZ)</span>
            <span className="font-mono-num font-semibold text-[#043366]">
              {formatInt(totalCapPcs)}
            </span>
          </div>
          <div className="bg-slate-50 rounded-lg px-2.5 py-1.5">
            <span className="text-slate-500 block">Cartones</span>
            <span className="font-mono-num font-semibold text-slate-900">
              {formatInt(plan.cartonsCapacity)}
            </span>
          </div>
        </div>
      </InteractiveCard>
    </div>
  );
};
