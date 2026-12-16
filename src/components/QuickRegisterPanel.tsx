import React, { useEffect, useState } from 'react';
import { CalendarCheck2, Check, PlusCircle } from 'lucide-react';
import type {
  ComputedScenarioResult,
  DailyEntry,
  FacilitySettings,
  ForecastPlan,
  UnitMode,
} from '../types/forecast';
import { formatInt, formatPct, toUnitNumber } from '../utils/calculations';
import { InteractiveCard } from './InteractiveCard';

interface Props {
  plan: ForecastPlan;
  days: DailyEntry[];
  activeResult: ComputedScenarioResult | undefined;
  settings: FacilitySettings;
  unitMode: UnitMode;
  selectedDayNum: number | null;
  onSelectDay: (dayNum: number) => void;
  onSaveDay: (
    dayNum: number,
    patch: Partial<Pick<DailyEntry, 'isWorkingDay' | 'inboundPcs' | 'b2bPcs' | 'b2cPcs' | 'notes'>>
  ) => Promise<void>;
}

export const QuickRegisterPanel: React.FC<Props> = ({
  plan,
  days,
  activeResult,
  settings,
  unitMode,
  selectedDayNum,
  onSelectDay,
  onSaveDay,
}) => {
  const activeDay = selectedDayNum ?? days[0]?.dayNum ?? 1;
  const currentEntry = days.find((d) => d.dayNum === activeDay) ?? days[0];
  const computedRow = activeResult?.rows.find((r) => r.dayNum === activeDay);

  const [inboundInput, setInboundInput] = useState('0');
  const [b2bInput, setB2bInput] = useState('0');
  const [b2cInput, setB2cInput] = useState('0');
  const [isWd, setIsWd] = useState(true);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);

  useEffect(() => {
    if (!currentEntry) return;
    setInboundInput(String(toUnitNumber(currentEntry.inboundPcs, unitMode, plan.pcsPerCarton)));
    setB2bInput(String(toUnitNumber(currentEntry.b2bPcs, unitMode, plan.pcsPerCarton)));
    setB2cInput(String(toUnitNumber(currentEntry.b2cPcs, unitMode, plan.pcsPerCarton)));
    setIsWd(currentEntry.isWorkingDay);
    setNotes(currentEntry.notes ?? '');
  }, [currentEntry, unitMode, plan.pcsPerCarton]);

  if (!currentEntry) return null;

  const parseInputToPcs = (raw: string) => {
    const val = Math.max(0, Number(raw.replace(/[^0-9.]/g, '')) || 0);
    return unitMode === 'cartons' ? Math.round(val * plan.pcsPerCarton) : Math.round(val);
  };

  const previewInPcs = parseInputToPcs(inboundInput);
  const previewB2bPcs = parseInputToPcs(b2bInput);
  const previewB2cPcs = parseInputToPcs(b2cInput);

  const openingStockPcs = computedRow?.openingStockPcs ?? plan.initialStockPcs;
  const factorOut = activeResult?.scenario.outboundFactor ?? 1;
  const factorIn = activeResult?.scenario.inboundFactor ?? 1;

  const previewEndingPcs = Math.max(
    0,
    openingStockPcs +
      Math.round(previewInPcs * factorIn) -
      Math.round((previewB2bPcs + previewB2cPcs) * factorOut)
  );
  const totalCapPcs = plan.baseCapacityPcs + plan.mezzanineCapacityPcs;
  const previewOccPct =
    unitMode === 'cartons'
      ? plan.cartonsCapacity > 0
        ? (previewEndingPcs / plan.pcsPerCarton / plan.cartonsCapacity) * 100
        : 0
      : totalCapPcs > 0
      ? (previewEndingPcs / totalCapPcs) * 100
      : 0;

  const isCrit = previewOccPct >= settings.criticalThresholdPct;
  const isWarn = previewOccPct >= settings.warningThresholdPct && !isCrit;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveDay(activeDay, {
        inboundPcs: previewInPcs,
        b2bPcs: previewB2bPcs,
        b2cPcs: previewB2cPcs,
        isWorkingDay: isWd,
        notes: notes.trim(),
      });
      setSavedFlash(true);
      setTimeout(() => setSavedFlash(false), 1800);
    } finally {
      setSaving(false);
    }
  };

  return (
    <InteractiveCard className="p-4">
      <div className="flex items-center justify-between gap-2 mb-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
            <PlusCircle className="w-4 h-4 text-[#0099DA] transition-transform duration-200 group-hover:rotate-90" />
            Registro Diario de Forecast
          </h3>
          <p className="text-[11px] text-slate-500">
            Registra o actualiza movimientos en {unitMode === 'cartons' ? 'cartones' : 'piezas'} (base 100%)
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsWd((v) => !v)}
          className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-colors cursor-pointer ${
            isWd
              ? 'bg-sky-50 border-sky-200 text-[#043366]'
              : 'bg-slate-100 border-slate-200 text-slate-500'
          }`}
        >
          {isWd ? 'Día Hábil (WD)' : 'No Hábil'}
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        {/* Day Selector */}
        <div className="grid grid-cols-12 gap-2 items-center">
          <div className="col-span-7">
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Seleccionar Día
            </label>
            <select
              value={activeDay}
              onChange={(e) => onSelectDay(Number(e.target.value))}
              className="w-full px-2.5 py-1.5 text-xs font-medium border border-slate-200 rounded-lg bg-white focus:border-[#0099DA] outline-none"
            >
              {days.map((d) => (
                <option key={d.dayNum} value={d.dayNum}>
                  Día {String(d.dayNum).padStart(2, '0')} · {d.dayName} ({d.isWorkingDay ? 'WD' : 'OFF'})
                </option>
              ))}
            </select>
          </div>
          <div className="col-span-5">
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Stock Inicial
            </label>
            <div className="px-2.5 py-1.5 text-xs font-mono-num bg-slate-50 border border-slate-200 rounded-lg text-slate-700 text-right">
              {formatInt(toUnitNumber(openingStockPcs, unitMode, plan.pcsPerCarton))}
            </div>
          </div>
        </div>

        {/* Inputs: Ingreso, B2B, B2C */}
        <div className="grid grid-cols-3 gap-2">
          <div>
            <label className="block text-[11px] font-medium text-[#043366] mb-1">
              Ingreso
            </label>
            <input
              type="number"
              min={0}
              value={inboundInput}
              onChange={(e) => setInboundInput(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs font-mono-num text-right border border-slate-200 rounded-lg focus:border-[#0099DA] focus:ring-2 focus:ring-[#0099DA]/15 outline-none transition-shadow"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-[#0099DA] mb-1">
              Salida B2B
            </label>
            <input
              type="number"
              min={0}
              value={b2bInput}
              onChange={(e) => setB2bInput(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs font-mono-num text-right border border-slate-200 rounded-lg focus:border-[#0099DA] focus:ring-2 focus:ring-[#0099DA]/15 outline-none transition-shadow"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-teal-700 mb-1">
              Salida B2C
            </label>
            <input
              type="number"
              min={0}
              value={b2cInput}
              onChange={(e) => setB2cInput(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs font-mono-num text-right border border-slate-200 rounded-lg focus:border-[#0099DA] focus:ring-2 focus:ring-[#0099DA]/15 outline-none transition-shadow"
            />
          </div>
        </div>

        <div>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Nota operativa (ej. Contenedor, Black Friday, Festivo)..."
            className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg focus:border-[#0099DA] outline-none"
          />
        </div>

        {/* Live Calculation Preview */}
        <div className="px-3 py-2 bg-slate-50 border border-slate-200/80 rounded-lg flex items-center justify-between text-xs">
          <div>
            <span className="text-slate-500 block text-[10px]">Disponibilidad Proyectada</span>
            <span className="font-mono-num font-bold text-slate-900">
              {formatInt(toUnitNumber(previewEndingPcs, unitMode, plan.pcsPerCarton))}{' '}
              {unitMode === 'cartons' ? 'cjs' : 'pcs'}
            </span>
          </div>
          <div className="text-right">
            <span className="text-slate-500 block text-[10px]">% Ocupación</span>
            <span
              className={`font-mono-num font-bold ${
                isCrit ? 'text-red-600' : isWarn ? 'text-amber-600' : 'text-emerald-700'
              }`}
            >
              {formatPct(previewOccPct)}
            </span>
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#043366] hover:bg-[#022347] active:scale-[0.99] disabled:opacity-50 rounded-lg transition-all cursor-pointer"
        >
          {savedFlash ? (
            <>
              <Check className="w-4 h-4 text-emerald-300" />
              Registro Guardado
            </>
          ) : (
            <>
              <CalendarCheck2 className="w-4 h-4" />
              {saving ? 'Guardando...' : `Guardar Día ${String(activeDay).padStart(2, '0')}`}
            </>
          )}
        </button>
      </form>
    </InteractiveCard>
  );
};
