import React, { useState } from 'react';
import { Eye, EyeOff, Plus, Sliders, Trash2 } from 'lucide-react';
import type { ForecastPlan, ForecastScenario } from '../types/forecast';
import { formatInt } from '../utils/calculations';

interface Props {
  plan: ForecastPlan;
  scenarios: ForecastScenario[];
  onUpsertScenario: (scenario: Partial<ForecastScenario> & { id?: string }) => Promise<void>;
  onDeleteScenario: (scenarioId: string) => Promise<void>;
}

const COLOR_PRESETS = ['#043366', '#0099DA', '#D97706', '#0F766E', '#DC2626', '#4F46E5'];

export const ScenarioManager: React.FC<Props> = ({
  plan,
  scenarios,
  onUpsertScenario,
  onDeleteScenario,
}) => {
  const [newName, setNewName] = useState('');
  const [newOutPct, setNewOutPct] = useState('110');
  const [newInPct, setNewInPct] = useState('100');
  const [newColor, setNewColor] = useState('#4F46E5');
  const [saving, setSaving] = useState(false);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setSaving(true);
    try {
      await onUpsertScenario({
        name: newName.trim(),
        outboundFactor: Math.max(0.05, Number(newOutPct) / 100),
        inboundFactor: Math.max(0.05, Number(newInPct) / 100),
        initialStockOverride: null,
        color: newColor,
        isVisible: true,
      });
      setNewName('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex items-start justify-between gap-4 mb-5">
          <div>
            <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <Sliders className="w-4 h-4 text-[#043366]" />
              Configuración de Escenarios — {plan.name}
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Personaliza los multiplicadores de salida (B2B + B2C) e ingreso (Inbound) para simular
              picos de demanda o variaciones de forecast.
            </p>
          </div>
        </div>

        <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
          {scenarios.map((sc) => (
            <div
              key={sc.id}
              className="p-4 flex flex-wrap items-center justify-between gap-4 bg-white hover:bg-slate-50/70"
            >
              <div className="flex items-center gap-3 min-w-[200px]">
                <input
                  type="color"
                  value={sc.color}
                  onChange={(e) => onUpsertScenario({ id: sc.id, color: e.target.value })}
                  className="w-7 h-7 rounded border border-slate-200 cursor-pointer bg-transparent p-0.5"
                  title="Cambiar color de línea"
                />
                <div>
                  <input
                    type="text"
                    defaultValue={sc.name}
                    onBlur={(e) => {
                      const val = e.target.value.trim();
                      if (val && val !== sc.name) {
                        onUpsertScenario({ id: sc.id, name: val });
                      }
                    }}
                    className="text-sm font-semibold text-slate-900 bg-transparent border-b border-transparent hover:border-slate-300 focus:border-[#0099DA] outline-none"
                  />
                  <div className="text-[11px] text-slate-500 font-mono-num">
                    Stock inicial:{' '}
                    {formatInt(sc.initialStockOverride ?? plan.initialStockPcs)} pcs
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs">
                <label className="flex items-center gap-2 text-slate-600">
                  <span>Factor Outbound (%):</span>
                  <input
                    type="number"
                    min={10}
                    max={250}
                    step={5}
                    defaultValue={Math.round(sc.outboundFactor * 100)}
                    onBlur={(e) => {
                      const pct = Number(e.target.value);
                      if (!Number.isNaN(pct) && pct > 0) {
                        onUpsertScenario({ id: sc.id, outboundFactor: pct / 100 });
                      }
                    }}
                    className="w-20 px-2 py-1 text-right font-mono-num border border-slate-200 rounded-md focus:border-[#0099DA] outline-none"
                  />
                </label>

                <label className="flex items-center gap-2 text-slate-600">
                  <span>Factor Inbound (%):</span>
                  <input
                    type="number"
                    min={10}
                    max={250}
                    step={5}
                    defaultValue={Math.round(sc.inboundFactor * 100)}
                    onBlur={(e) => {
                      const pct = Number(e.target.value);
                      if (!Number.isNaN(pct) && pct > 0) {
                        onUpsertScenario({ id: sc.id, inboundFactor: pct / 100 });
                      }
                    }}
                    className="w-20 px-2 py-1 text-right font-mono-num border border-slate-200 rounded-md focus:border-[#0099DA] outline-none"
                  />
                </label>

                <button
                  type="button"
                  onClick={() => onUpsertScenario({ id: sc.id, isVisible: !sc.isVisible })}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-medium cursor-pointer ${
                    sc.isVisible
                      ? 'bg-sky-50 border-sky-200 text-[#043366]'
                      : 'bg-slate-100 border-slate-200 text-slate-500'
                  }`}
                >
                  {sc.isVisible ? (
                    <>
                      <Eye className="w-3.5 h-3.5" /> Visible
                    </>
                  ) : (
                    <>
                      <EyeOff className="w-3.5 h-3.5" /> Oculto
                    </>
                  )}
                </button>

                {scenarios.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onDeleteScenario(sc.id)}
                    className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md cursor-pointer"
                    title="Eliminar escenario"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Create New Scenario Form */}
        <form
          onSubmit={handleAdd}
          className="mt-5 pt-5 border-t border-slate-200 flex flex-wrap items-end gap-4"
        >
          <div className="flex-1 min-w-[200px]">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Nombre del nuevo escenario
            </label>
            <input
              type="text"
              placeholder="Ej: Forecast Pico 115%"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:border-[#0099DA] outline-none"
            />
          </div>

          <div className="w-32">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Outbound (%)
            </label>
            <input
              type="number"
              min={10}
              max={250}
              value={newOutPct}
              onChange={(e) => setNewOutPct(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono-num border border-slate-200 rounded-lg focus:border-[#0099DA] outline-none"
            />
          </div>

          <div className="w-32">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Inbound (%)
            </label>
            <input
              type="number"
              min={10}
              max={250}
              value={newInPct}
              onChange={(e) => setNewInPct(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono-num border border-slate-200 rounded-lg focus:border-[#0099DA] outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Color</label>
            <div className="flex items-center gap-1.5 py-1.5">
              {COLOR_PRESETS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setNewColor(c)}
                  className={`w-6 h-6 rounded-md cursor-pointer transition-transform ${
                    newColor === c ? 'ring-2 ring-offset-1 ring-slate-900 scale-110' : ''
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={saving || !newName.trim()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#043366] hover:bg-[#022347] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Agregar escenario
          </button>
        </form>
      </div>
    </div>
  );
};
