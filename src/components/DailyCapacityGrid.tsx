import React, { useEffect, useState } from 'react';
import { Calendar, Check, LayoutGrid, ListFilter, Table2 } from 'lucide-react';
import type {
  ComputedScenarioResult,
  DailyEntry,
  ForecastPlan,
  UnitMode,
} from '../types/forecast';
import { formatInt, formatPct, toUnitNumber } from '../utils/calculations';

interface Props {
  plan: ForecastPlan;
  days: DailyEntry[];
  results: ComputedScenarioResult[];
  activeScenarioId: string;
  onSelectScenario: (id: string) => void;
  unitMode: UnitMode;
  selectedDayNum: number | null;
  onSelectDay: (dayNum: number | null) => void;
  onUpdateDay: (
    dayNum: number,
    patch: Partial<Pick<DailyEntry, 'isWorkingDay' | 'inboundPcs' | 'b2bPcs' | 'b2cPcs' | 'notes'>>
  ) => Promise<void>;
  onBulkShiftFactor?: (field: 'inboundPcs' | 'b2bPcs' | 'b2cPcs', pctDelta: number) => Promise<void>;
}

type GridLayout = 'matrix' | 'vertical' | 'stacked';

export const DailyCapacityGrid: React.FC<Props> = ({
  plan,
  days,
  results,
  activeScenarioId,
  onSelectScenario,
  unitMode,
  selectedDayNum,
  onSelectDay,
  onUpdateDay,
}) => {
  const [layout, setLayout] = useState<GridLayout>('vertical');
  const [onlyAlerts, setOnlyAlerts] = useState(false);
  const [editingCell, setEditingCell] = useState<{
    dayNum: number;
    field: 'inboundPcs' | 'b2bPcs' | 'b2cPcs' | 'notes';
    value: string;
  } | null>(null);

  const activeResult = results.find((r) => r.scenario.id === activeScenarioId) ?? results[0];

  useEffect(() => {
    setEditingCell(null);
  }, [plan.id]);

  const commitEdit = async () => {
    if (!editingCell) return;
    const { dayNum, field, value } = editingCell;
    setEditingCell(null);

    if (field === 'notes') {
      await onUpdateDay(dayNum, { notes: value });
      return;
    }

    const numeric = Number(value.replace(/[^0-9.-]/g, ''));
    if (Number.isNaN(numeric)) return;

    // If viewing in cartons, convert back to pieces so base database stays consistent in pieces
    const pcsValue =
      unitMode === 'cartons'
        ? Math.max(0, Math.round(numeric * plan.pcsPerCarton))
        : Math.max(0, Math.round(numeric));

    await onUpdateDay(dayNum, { [field]: pcsValue });
  };

  const renderEditableCell = (
    dayNum: number,
    field: 'inboundPcs' | 'b2bPcs' | 'b2cPcs',
    rawPcs: number,
    isBaseEditable: boolean
  ) => {
    const displayVal = toUnitNumber(rawPcs, unitMode, plan.pcsPerCarton);
    const isEditing =
      editingCell?.dayNum === dayNum && editingCell?.field === field;

    if (isEditing) {
      return (
        <input
          type="text"
          autoFocus
          value={editingCell.value}
          onChange={(e) => setEditingCell({ ...editingCell, value: e.target.value })}
          onBlur={commitEdit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commitEdit();
            if (e.key === 'Escape') setEditingCell(null);
          }}
          className="w-20 px-1.5 py-0.5 text-right text-xs font-mono-num bg-sky-50 border border-[#0099DA] rounded outline-none text-slate-900"
        />
      );
    }

    return (
      <button
        type="button"
        disabled={!isBaseEditable}
        onClick={() => {
          if (!isBaseEditable) return;
          setEditingCell({
            dayNum,
            field,
            value: String(displayVal),
          });
        }}
        title={
          isBaseEditable
            ? 'Clic para editar valor base (100%)'
            : 'Los valores proyectados derivan del plan base'
        }
        className={`w-full text-right font-mono-num text-xs px-1.5 py-1 rounded transition-colors ${
          isBaseEditable
            ? 'hover:bg-sky-50 hover:text-[#043366] cursor-text'
            : 'cursor-default text-slate-600'
        }`}
      >
        {formatInt(displayVal)}
      </button>
    );
  };

  const statusBadge = (status: 'nominal' | 'warning' | 'critical') => {
    if (status === 'critical') {
      return <span className="text-red-700 font-semibold">Crítico</span>;
    }
    if (status === 'warning') {
      return <span className="text-amber-700 font-semibold">Alerta</span>;
    }
    return <span className="text-emerald-700 font-medium">Óptimo</span>;
  };

  const isBase100 = activeResult?.scenario.outboundFactor === 1 && activeResult?.scenario.inboundFactor === 1;

  return (
    <div className="overflow-hidden">
      {/* Toolbar */}
      <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-semibold text-slate-900 tracking-tight">
            Matriz Diaria de Capacidad y Movimientos
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {isBase100
              ? 'Haz clic en cualquier celda de Ingreso, B2B o B2C para editar directamente en base de datos'
              : `Vista proyectada (${activeResult?.scenario.name}) · Cambia a Forecast 100% para editar valores base`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Scenario selector */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200/70">
            {results.map((r) => (
              <button
                key={r.scenario.id}
                type="button"
                onClick={() => onSelectScenario(r.scenario.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  r.scenario.id === activeResult?.scenario.id
                    ? 'bg-white text-[#043366] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {r.scenario.name}
              </button>
            ))}
          </div>

          {/* Layout mode switcher */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200/70">
            <button
              type="button"
              onClick={() => setLayout('matrix')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                layout === 'matrix'
                  ? 'bg-white text-[#043366] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Table2 className="w-3.5 h-3.5" />
              Matriz Excel
            </button>
            <button
              type="button"
              onClick={() => setLayout('vertical')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                layout === 'vertical'
                  ? 'bg-white text-[#043366] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              Lista Diaria
            </button>
            <button
              type="button"
              onClick={() => setLayout('stacked')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                layout === 'stacked'
                  ? 'bg-white text-[#043366] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              Multi-Escenario
            </button>
          </div>

          {layout === 'vertical' && (
            <button
              type="button"
              onClick={() => setOnlyAlerts((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                onlyAlerts
                  ? 'bg-amber-50 border-amber-300 text-amber-800'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <ListFilter className="w-3.5 h-3.5" />
              Solo alertas
            </button>
          )}
        </div>
      </div>

      {/* View 1: Excel-style Horizontal Matrix */}
      {(layout === 'matrix' || layout === 'stacked') && (
        <div className="divide-y divide-slate-200">
          {(layout === 'stacked' ? results : activeResult ? [activeResult] : []).map(
            (res) => {
              const editable =
                res.scenario.outboundFactor === 1 && res.scenario.inboundFactor === 1;
              return (
                <div key={res.scenario.id} className="overflow-x-auto kn-scroll">
                  <table className="w-max min-w-full border-collapse text-xs">
                    <thead>
                      <tr className="bg-[#043366] text-white">
                        <th className="sticky left-0 z-10 bg-[#043366] px-4 py-2 text-left font-semibold min-w-[175px] border-r border-white/15">
                          {res.scenario.name} · {plan.monthLabel}
                        </th>
                        {res.rows.map((r) => (
                          <th
                            key={r.dayNum}
                            onClick={() => onSelectDay(r.dayNum === selectedDayNum ? null : r.dayNum)}
                            className={`px-2.5 py-2 text-center font-medium min-w-[84px] border-r border-white/10 cursor-pointer transition-colors ${
                              selectedDayNum === r.dayNum ? 'bg-[#0099DA]' : 'hover:bg-white/10'
                            }`}
                          >
                            <div className="text-[10px] text-sky-200 leading-tight">{r.dayName}</div>
                            <div className="font-mono-num font-bold text-xs mt-0.5">
                              {String(r.dayNum).padStart(2, '0')}
                            </div>
                          </th>
                        ))}
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-slate-100">
                      {/* WD Row */}
                      <tr className="bg-slate-50/80">
                        <td className="sticky left-0 z-10 bg-slate-50 px-4 py-1.5 font-medium text-slate-600 border-r border-slate-200">
                          Día Hábil (WD)
                        </td>
                        {res.rows.map((r) => (
                          <td
                            key={r.dayNum}
                            className="px-2 py-1 text-center border-r border-slate-100"
                          >
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateDay(r.dayNum, { isWorkingDay: !r.isWorkingDay })
                              }
                              className={`px-2 py-0.5 rounded text-[10px] font-semibold transition-colors cursor-pointer ${
                                r.isWorkingDay
                                  ? 'bg-sky-100 text-[#043366] hover:bg-sky-200'
                                  : 'bg-slate-200/70 text-slate-500 hover:bg-slate-200'
                              }`}
                            >
                              {r.isWorkingDay ? 'WD' : 'OFF'}
                            </button>
                          </td>
                        ))}
                      </tr>

                      {/* Stock Inicial */}
                      <tr>
                        <td className="sticky left-0 z-10 bg-white px-4 py-1.5 font-medium text-slate-700 border-r border-slate-200">
                          Stock Inicial
                        </td>
                        {res.rows.map((r) => (
                          <td
                            key={r.dayNum}
                            className="px-2 py-1.5 text-right font-mono-num text-slate-600 border-r border-slate-100"
                          >
                            {formatInt(toUnitNumber(r.openingStockPcs, unitMode, plan.pcsPerCarton))}
                          </td>
                        ))}
                      </tr>

                      {/* Ingreso (Inbound) */}
                      <tr>
                        <td className="sticky left-0 z-10 bg-white px-4 py-1.5 font-medium text-[#043366] border-r border-slate-200">
                          Ingreso (Inbound)
                        </td>
                        {res.rows.map((r) => {
                          const baseDay = days.find((d) => d.dayNum === r.dayNum);
                          return (
                            <td
                              key={r.dayNum}
                              className="px-1 py-0.5 border-r border-slate-100"
                            >
                              {renderEditableCell(
                                r.dayNum,
                                'inboundPcs',
                                editable && baseDay ? baseDay.inboundPcs : r.inboundPcs,
                                editable
                              )}
                            </td>
                          );
                        })}
                      </tr>

                      {/* B2B */}
                      <tr>
                        <td className="sticky left-0 z-10 bg-white px-4 py-1.5 font-medium text-[#0099DA] border-r border-slate-200">
                          Salida B2B
                        </td>
                        {res.rows.map((r) => {
                          const baseDay = days.find((d) => d.dayNum === r.dayNum);
                          return (
                            <td
                              key={r.dayNum}
                              className="px-1 py-0.5 border-r border-slate-100"
                            >
                              {renderEditableCell(
                                r.dayNum,
                                'b2bPcs',
                                editable && baseDay ? baseDay.b2bPcs : r.b2bPcs,
                                editable
                              )}
                            </td>
                          );
                        })}
                      </tr>

                      {/* B2C */}
                      <tr>
                        <td className="sticky left-0 z-10 bg-white px-4 py-1.5 font-medium text-teal-700 border-r border-slate-200">
                          Salida B2C
                        </td>
                        {res.rows.map((r) => {
                          const baseDay = days.find((d) => d.dayNum === r.dayNum);
                          return (
                            <td
                              key={r.dayNum}
                              className="px-1 py-0.5 border-r border-slate-100"
                            >
                              {renderEditableCell(
                                r.dayNum,
                                'b2cPcs',
                                editable && baseDay ? baseDay.b2cPcs : r.b2cPcs,
                                editable
                              )}
                            </td>
                          );
                        })}
                      </tr>

                      {/* Disponibilidad Final */}
                      <tr className="bg-slate-50 font-semibold">
                        <td className="sticky left-0 z-10 bg-slate-50 px-4 py-2 text-slate-900 border-r border-slate-200">
                          Disponibilidad Final
                        </td>
                        {res.rows.map((r) => (
                          <td
                            key={r.dayNum}
                            className="px-2 py-2 text-right font-mono-num text-slate-900 border-r border-slate-100"
                          >
                            {formatInt(toUnitNumber(r.endingStockPcs, unitMode, plan.pcsPerCarton))}
                          </td>
                        ))}
                      </tr>

                      {/* % Ocupación */}
                      <tr>
                        <td className="sticky left-0 z-10 bg-white px-4 py-2 font-semibold text-slate-700 border-r border-slate-200">
                          % Ocupación ({unitMode === 'cartons' ? 'Cjs' : 'Pcs'})
                        </td>
                        {res.rows.map((r) => {
                          const occ =
                            unitMode === 'cartons' ? r.cartonsOccupancyPct : r.occupancyPct;
                          const colorClass =
                            r.status === 'critical'
                              ? 'bg-red-50 text-red-700 font-bold'
                              : r.status === 'warning'
                              ? 'bg-amber-50 text-amber-800 font-semibold'
                              : 'text-slate-600';
                          return (
                            <td
                              key={r.dayNum}
                              className={`px-2 py-2 text-right font-mono-num border-r border-slate-100 ${colorClass}`}
                            >
                              {formatPct(occ)}
                            </td>
                          );
                        })}
                      </tr>
                    </tbody>
                  </table>
                </div>
              );
            }
          )}
        </div>
      )}

      {/* View 2: Clean Vertical Table */}
      {layout === 'vertical' && activeResult && (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold">
                <th className="py-2.5 px-4">Día</th>
                <th className="py-2.5 px-3">WD</th>
                <th className="py-2.5 px-3 text-right">Stock Inicial</th>
                <th className="py-2.5 px-3 text-right">Ingreso</th>
                <th className="py-2.5 px-3 text-right">B2B</th>
                <th className="py-2.5 px-3 text-right">B2C</th>
                <th className="py-2.5 px-3 text-right">Disp. Final</th>
                <th className="py-2.5 px-3 text-right">% Ocupación</th>
                <th className="py-2.5 px-3">Estado</th>
                <th className="py-2.5 px-4">Observación</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {activeResult.rows
                .filter((r) => !onlyAlerts || r.status !== 'nominal')
                .map((r) => {
                  const baseDay = days.find((d) => d.dayNum === r.dayNum);
                  const occ =
                    unitMode === 'cartons' ? r.cartonsOccupancyPct : r.occupancyPct;
                  const isNoteEditing =
                    editingCell?.dayNum === r.dayNum && editingCell.field === 'notes';

                  return (
                    <tr
                      key={r.dayNum}
                      onClick={() => onSelectDay(r.dayNum)}
                      className={`transition-colors ${
                        selectedDayNum === r.dayNum ? 'bg-sky-50/60' : 'hover:bg-slate-50/80'
                      }`}
                    >
                      <td className="py-2 px-4 font-medium text-slate-900 whitespace-nowrap">
                        <span className="font-mono-num font-semibold mr-2 text-[#043366]">
                          {String(r.dayNum).padStart(2, '0')}
                        </span>
                        {r.dayName}
                      </td>
                      <td className="py-2 px-3">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onUpdateDay(r.dayNum, { isWorkingDay: !r.isWorkingDay });
                          }}
                          className={`px-2 py-0.5 rounded text-[10px] font-semibold cursor-pointer ${
                            r.isWorkingDay
                              ? 'bg-sky-100 text-[#043366]'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {r.isWorkingDay ? 'WD' : 'OFF'}
                        </button>
                      </td>
                      <td className="py-2 px-3 text-right font-mono-num text-slate-600">
                        {formatInt(toUnitNumber(r.openingStockPcs, unitMode, plan.pcsPerCarton))}
                      </td>
                      <td className="py-1 px-2 text-right">
                        {renderEditableCell(
                          r.dayNum,
                          'inboundPcs',
                          isBase100 && baseDay ? baseDay.inboundPcs : r.inboundPcs,
                          isBase100
                        )}
                      </td>
                      <td className="py-1 px-2 text-right">
                        {renderEditableCell(
                          r.dayNum,
                          'b2bPcs',
                          isBase100 && baseDay ? baseDay.b2bPcs : r.b2bPcs,
                          isBase100
                        )}
                      </td>
                      <td className="py-1 px-2 text-right">
                        {renderEditableCell(
                          r.dayNum,
                          'b2cPcs',
                          isBase100 && baseDay ? baseDay.b2cPcs : r.b2cPcs,
                          isBase100
                        )}
                      </td>
                      <td className="py-2 px-3 text-right font-mono-num font-semibold text-slate-900">
                        {formatInt(toUnitNumber(r.endingStockPcs, unitMode, plan.pcsPerCarton))}
                      </td>
                      <td className="py-2 px-3 text-right font-mono-num font-semibold">
                        {formatPct(occ)}
                      </td>
                      <td className="py-2 px-3 whitespace-nowrap">{statusBadge(r.status)}</td>
                      <td className="py-1.5 px-4 min-w-[160px]">
                        {isNoteEditing ? (
                          <div className="flex items-center gap-1">
                            <input
                              type="text"
                              autoFocus
                              value={editingCell.value}
                              onChange={(e) =>
                                setEditingCell({ ...editingCell, value: e.target.value })
                              }
                              onBlur={commitEdit}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') commitEdit();
                                if (e.key === 'Escape') setEditingCell(null);
                              }}
                              className="w-full px-2 py-0.5 text-xs bg-white border border-[#0099DA] rounded outline-none"
                            />
                            <button
                              type="button"
                              onClick={commitEdit}
                              className="p-1 text-emerald-700 hover:bg-emerald-50 rounded"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              setEditingCell({
                                dayNum: r.dayNum,
                                field: 'notes',
                                value: baseDay?.notes ?? '',
                              })
                            }
                            className="text-left text-slate-500 hover:text-slate-900 truncate max-w-[200px] block cursor-text"
                          >
                            {baseDay?.notes || 'Agregar nota...'}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
