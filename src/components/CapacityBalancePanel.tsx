import React from 'react';
import type { ComputedScenarioResult, FacilitySettings, ForecastPlan, UnitMode } from '../types/forecast';
import { formatInt, formatPct, toUnitNumber } from '../utils/calculations';

interface Props {
  results: ComputedScenarioResult[];
  activeResult: ComputedScenarioResult | undefined;
  plan: ForecastPlan;
  settings: FacilitySettings;
  unitMode: UnitMode;
}

export const CapacityBalancePanel: React.FC<Props> = ({
  results,
  activeResult,
  plan,
  settings,
  unitMode,
}) => {
  if (!activeResult) return null;
  const s = activeResult.summary;
  const totalCapPcs = plan.baseCapacityPcs + plan.mezzanineCapacityPcs;
  const netFlowPcs = s.totalInboundPcs - s.totalOutboundPcs;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Left: Capacidad & Flujo por Proceso (Reemplaza tabla superior de Excel) */}
      <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex items-center justify-between gap-4 mb-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900 tracking-tight">
              Resumen Operativo del Mes ({plan.monthLabel})
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Capacidad diaria promedio por día hábil (WD) · Escenario {activeResult.scenario.name}
            </p>
          </div>
          <span className="text-xs text-slate-500 font-mono-num">
            {s.workingDaysCount} WD activos
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-semibold text-slate-500">
                <th className="py-2 pr-3">Operación</th>
                <th className="py-2 px-3 text-right">WD&apos;s</th>
                <th className="py-2 px-3 text-right">Cartones</th>
                <th className="py-2 px-3 text-right">Piezas</th>
                <th className="py-2 pl-3 text-right">
                  {unitMode === 'cartons' ? 'Cartones x WD' : 'Piezas x WD'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              <tr className="hover:bg-slate-50/70">
                <td className="py-2.5 pr-3 font-medium text-[#043366]">INBOUND</td>
                <td className="py-2.5 px-3 text-right font-mono-num text-slate-600">
                  {activeResult.rows.filter((r) => r.inboundPcs > 0).length}
                </td>
                <td className="py-2.5 px-3 text-right font-mono-num text-slate-700">
                  {formatInt(s.totalInboundPcs / plan.pcsPerCarton)}
                </td>
                <td className="py-2.5 px-3 text-right font-mono-num font-semibold text-slate-900 bg-amber-50/70">
                  {formatInt(s.totalInboundPcs)}
                </td>
                <td className="py-2.5 pl-3 text-right font-mono-num text-slate-700">
                  {formatInt(
                    toUnitNumber(
                      Math.round(
                        s.totalInboundPcs /
                          Math.max(1, activeResult.rows.filter((r) => r.inboundPcs > 0).length)
                      ),
                      unitMode,
                      plan.pcsPerCarton
                    )
                  )}
                </td>
              </tr>

              <tr className="hover:bg-slate-50/70">
                <td className="py-2.5 pr-3 font-medium text-[#0099DA]">B2B</td>
                <td className="py-2.5 px-3 text-right font-mono-num text-slate-600">
                  {s.workingDaysCount}
                </td>
                <td className="py-2.5 px-3 text-right font-mono-num text-slate-700">
                  {formatInt(s.totalB2BPcs / plan.pcsPerCarton)}
                </td>
                <td className="py-2.5 px-3 text-right font-mono-num font-medium text-slate-900">
                  {formatInt(s.totalB2BPcs)}
                </td>
                <td className="py-2.5 pl-3 text-right font-mono-num text-slate-700">
                  {formatInt(toUnitNumber(s.b2bPerWd, unitMode, plan.pcsPerCarton))}
                </td>
              </tr>

              <tr className="hover:bg-slate-50/70">
                <td className="py-2.5 pr-3 font-medium text-teal-600">B2C</td>
                <td className="py-2.5 px-3 text-right font-mono-num text-slate-600">
                  {s.workingDaysCount}
                </td>
                <td className="py-2.5 px-3 text-right font-mono-num text-slate-700">
                  {formatInt(s.totalB2CPcs / plan.pcsPerCarton)}
                </td>
                <td className="py-2.5 px-3 text-right font-mono-num font-medium text-slate-900">
                  {formatInt(s.totalB2CPcs)}
                </td>
                <td className="py-2.5 pl-3 text-right font-mono-num text-slate-700">
                  {formatInt(toUnitNumber(s.b2cPerWd, unitMode, plan.pcsPerCarton))}
                </td>
              </tr>
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-slate-200 bg-slate-50/80 text-sm font-semibold">
                <td className="py-2.5 pr-3 text-slate-900">Total Outbound</td>
                <td className="py-2.5 px-3 text-right font-mono-num text-slate-500">—</td>
                <td className="py-2.5 px-3 text-right font-mono-num text-slate-800">
                  {formatInt(s.totalOutboundPcs / plan.pcsPerCarton)}
                </td>
                <td className="py-2.5 px-3 text-right font-mono-num text-slate-900">
                  {formatInt(s.totalOutboundPcs)}
                </td>
                <td className="py-2.5 pl-3 text-right font-mono-num text-slate-800">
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

        <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
          <div>
            Capacidad base: <strong className="font-mono-num text-slate-900">{formatInt(plan.baseCapacityPcs)}</strong> pcs
            <span className="mx-2 text-slate-300">|</span>
            +MZZ: <strong className="font-mono-num text-slate-900">{formatInt(plan.mezzanineCapacityPcs)}</strong> pcs
            <span className="mx-2 text-slate-300">|</span>
            Total: <strong className="font-mono-num text-[#043366]">{formatInt(totalCapPcs)}</strong> pcs
          </div>
          <div className="font-mono-num">
            Balance neto:{' '}
            <strong className={netFlowPcs > 0 ? 'text-amber-700' : 'text-emerald-700'}>
              {netFlowPcs > 0 ? '+' : ''}
              {formatInt(toUnitNumber(netFlowPcs, unitMode, plan.pcsPerCarton))}{' '}
              {unitMode === 'cartons' ? 'cartones' : 'pcs'}
            </strong>
          </div>
        </div>
      </div>

      {/* Right: Escenarios Comparativos (Piezas & Cartones) */}
      <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
        <div>
          <h3 className="text-base font-semibold text-slate-900 tracking-tight">
            Matriz de Escenarios
          </h3>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">
            Ocupación promedio vs pico máximo en Unidades y Cartones
          </p>

          <div className="space-y-4">
            {results.map((r) => {
              const occ =
                unitMode === 'cartons' ? r.summary.avgCartonsOccupancyPct : r.summary.avgOccupancyPct;
              const peak =
                unitMode === 'cartons' ? r.summary.peakCartonsOccupancyPct : r.summary.peakOccupancyPct;
              const isCrit = peak >= settings.criticalThresholdPct;
              const isWarn = peak >= settings.warningThresholdPct && !isCrit;

              return (
                <div key={r.scenario.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-2 font-medium text-slate-800">
                      <span
                        className="w-2.5 h-2.5 rounded-xs"
                        style={{ backgroundColor: r.scenario.color }}
                      />
                      {r.scenario.name}
                      <span className="text-slate-400 font-normal">
                        ({Math.round(r.scenario.outboundFactor * 100)}% Out)
                      </span>
                    </span>
                    <span className="font-mono-num text-slate-700">
                      Prom <strong className="text-slate-900">{formatPct(occ)}</strong>
                      <span className="mx-1.5 text-slate-300">·</span>
                      Pico{' '}
                      <strong
                        className={
                          isCrit
                            ? 'text-red-600'
                            : isWarn
                            ? 'text-amber-600'
                            : 'text-emerald-700'
                        }
                      >
                        {formatPct(peak)}
                      </strong>
                    </span>
                  </div>

                  {/* Bar with warning/critical tick */}
                  <div className="relative h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${Math.min(100, peak)}%`,
                        backgroundColor: r.scenario.color,
                        opacity: 0.25,
                      }}
                    />
                    <div
                      className="absolute top-0 left-0 h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${Math.min(100, occ)}%`,
                        backgroundColor: r.scenario.color,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="mt-5 pt-3 border-t border-slate-100 grid grid-cols-2 gap-3 text-xs">
          <div className="bg-slate-50 rounded-lg px-3 py-2">
            <span className="text-slate-500 block">Capacidad Cartones</span>
            <span className="font-mono-num font-semibold text-slate-900 text-sm">
              {formatInt(plan.cartonsCapacity)}
            </span>
          </div>
          <div className="bg-slate-50 rounded-lg px-3 py-2">
            <span className="text-slate-500 block">Ratio Promedio</span>
            <span className="font-mono-num font-semibold text-slate-900 text-sm">
              {plan.pcsPerCarton.toFixed(2)} pcs/cj
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
