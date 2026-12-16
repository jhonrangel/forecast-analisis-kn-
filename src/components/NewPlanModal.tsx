import React, { useState } from 'react';
import { X } from 'lucide-react';
import type { ForecastPlan } from '../types/forecast';

interface Props {
  plans: ForecastPlan[];
  onClose: () => void;
  onCreate: (input: {
    name: string;
    monthLabel: string;
    year: number;
    monthIndex: number;
    initialStockPcs: number;
    copyFromPlanId?: string;
  }) => Promise<void>;
}

const MONTHS = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

export const NewPlanModal: React.FC<Props> = ({ plans, onClose, onCreate }) => {
  const [monthIndex, setMonthIndex] = useState(1);
  const [year, setYear] = useState(2027);
  const [initialStock, setInitialStock] = useState('2050000');
  const [copyFrom, setCopyFrom] = useState(plans[0]?.id ?? '');
  const [submitting, setSubmitting] = useState(false);

  const monthLabel = MONTHS[monthIndex - 1] ?? 'Enero';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await onCreate({
        name: `${monthLabel} ${year}`,
        monthLabel,
        year,
        monthIndex,
        initialStockPcs: Math.max(0, Number(initialStock) || 0),
        copyFromPlanId: copyFrom || undefined,
      });
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4">
      <div className="bg-white border border-slate-200 rounded-xl shadow-xl w-full max-w-md overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 bg-[#043366] text-white">
          <h3 className="text-sm font-semibold">Crear Nuevo Período de Forecast</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-md text-white/80 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Mes</label>
              <select
                value={monthIndex}
                onChange={(e) => setMonthIndex(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:border-[#0099DA] outline-none bg-white"
              >
                {MONTHS.map((m, idx) => (
                  <option key={m} value={idx + 1}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Año</label>
              <input
                type="number"
                min={2024}
                max={2035}
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono-num border border-slate-200 rounded-lg focus:border-[#0099DA] outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Stock Inicial de Apertura (Piezas)
            </label>
            <input
              type="number"
              min={0}
              value={initialStock}
              onChange={(e) => setInitialStock(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono-num border border-slate-200 rounded-lg focus:border-[#0099DA] outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Copiar estructura base de escenarios desde
            </label>
            <select
              value={copyFrom}
              onChange={(e) => setCopyFrom(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:border-[#0099DA] outline-none bg-white"
            >
              <option value="">Plantilla estándar (100% / 90% / 80%)</option>
              {plans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-xs font-medium text-white bg-[#043366] hover:bg-[#022347] rounded-lg cursor-pointer"
            >
              {submitting ? 'Creando...' : `Crear ${monthLabel} ${year}`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
