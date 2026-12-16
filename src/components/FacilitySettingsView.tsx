import React, { useEffect, useState } from 'react';
import { CheckCircle2, ClipboardPaste, Download, History, RotateCcw, Save, Settings2 } from 'lucide-react';
import type {
  ComputedScenarioResult,
  DailyEntry,
  FacilitySettings,
  ForecastPlan,
  ForecastSnapshot,
} from '../types/forecast';
import { formatInt, formatPct } from '../utils/calculations';

interface Props {
  plan: ForecastPlan;
  days: DailyEntry[];
  settings: FacilitySettings;
  snapshots: ForecastSnapshot[];
  results: ComputedScenarioResult[];
  onSaveSettings: (patch: Partial<FacilitySettings>) => Promise<void>;
  onSavePlanMeta: (patch: Partial<ForecastPlan>) => Promise<void>;
  onBatchUpdateDays: (
    entries: Array<{
      dayNum: number;
      inboundPcs?: number;
      b2bPcs?: number;
      b2cPcs?: number;
    }>
  ) => Promise<void>;
  onRestoreSnapshot: (snapshotId: string) => Promise<void>;
  onExportCsv: () => void;
}

export const FacilitySettingsView: React.FC<Props> = ({
  plan,
  days,
  settings,
  snapshots,
  onSaveSettings,
  onSavePlanMeta,
  onBatchUpdateDays,
  onRestoreSnapshot,
  onExportCsv,
}) => {
  const [facilityName, setFacilityName] = useState(settings.facilityName);
  const [operatorName, setOperatorName] = useState(settings.operatorName);
  const [warningPct, setWarningPct] = useState(String(settings.warningThresholdPct));
  const [criticalPct, setCriticalPct] = useState(String(settings.criticalThresholdPct));
  const [palletPositions, setPalletPositions] = useState(String(settings.palletPositions));

  const [initialStock, setInitialStock] = useState(String(plan.initialStockPcs));
  const [baseCap, setBaseCap] = useState(String(plan.baseCapacityPcs));
  const [mzzCap, setMzzCap] = useState(String(plan.mezzanineCapacityPcs));
  const [cartonsCap, setCartonsCap] = useState(String(plan.cartonsCapacity));
  const [pcsPerCarton, setPcsPerCarton] = useState(String(plan.pcsPerCarton));

  const [pasteText, setPasteText] = useState('');
  const [pasteTarget, setPasteTarget] = useState<'horizontal' | 'vertical'>('horizontal');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setFacilityName(settings.facilityName);
    setOperatorName(settings.operatorName);
    setWarningPct(String(settings.warningThresholdPct));
    setCriticalPct(String(settings.criticalThresholdPct));
    setPalletPositions(String(settings.palletPositions));
  }, [settings]);

  useEffect(() => {
    setInitialStock(String(plan.initialStockPcs));
    setBaseCap(String(plan.baseCapacityPcs));
    setMzzCap(String(plan.mezzanineCapacityPcs));
    setCartonsCap(String(plan.cartonsCapacity));
    setPcsPerCarton(String(plan.pcsPerCarton));
  }, [plan]);

  const showNotice = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 3500);
  };

  const handleSaveAll = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const nextBase = Math.max(1, Number(baseCap) || plan.baseCapacityPcs);
      const nextMzz = Math.max(0, Number(mzzCap) || 0);
      const nextCartons = Math.max(1, Number(cartonsCap) || plan.cartonsCapacity);
      const nextRatio = Math.max(0.1, Number(pcsPerCarton) || plan.pcsPerCarton);

      await onSaveSettings({
        facilityName: facilityName.trim() || settings.facilityName,
        operatorName: operatorName.trim() || 'Planeación Operativa',
        warningThresholdPct: Number(warningPct) || 70,
        criticalThresholdPct: Number(criticalPct) || 85,
        palletPositions: Math.max(1, Number(palletPositions) || settings.palletPositions),
        baseCapacityPcs: nextBase,
        mezzanineCapacityPcs: nextMzz,
        cartonsCapacity: nextCartons,
        pcsPerCarton: nextRatio,
      });

      await onSavePlanMeta({
        initialStockPcs: Math.max(0, Number(initialStock) || 0),
        baseCapacityPcs: nextBase,
        mezzanineCapacityPcs: nextMzz,
        cartonsCapacity: nextCartons,
        pcsPerCarton: nextRatio,
      });

      showNotice('Parámetros guardados en la base de datos.');
    } finally {
      setSaving(false);
    }
  };

  const parseNum = (raw: string) => {
    const cleaned = raw.trim().replace(/\./g, '').replace(/,/g, '');
    const n = Number(cleaned);
    return Number.isFinite(n) && n >= 0 ? Math.round(n) : 0;
  };

  const handleImportPaste = async () => {
    const lines = pasteText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return;

    const updates: Array<{
      dayNum: number;
      inboundPcs?: number;
      b2bPcs?: number;
      b2cPcs?: number;
    }> = [];

    if (pasteTarget === 'horizontal') {
      // Expect 3 lines copied from Excel: row 1 = Ingreso, row 2 = B2B, row 3 = B2C across days 1..N
      const sep = lines[0].includes('\t') ? '\t' : /[,;]/;
      const inVals = (lines[0] ?? '').split(sep).map(parseNum);
      const b2bVals = (lines[1] ?? '').split(sep).map(parseNum);
      const b2cVals = (lines[2] ?? '').split(sep).map(parseNum);

      days.forEach((d, idx) => {
        updates.push({
          dayNum: d.dayNum,
          inboundPcs: inVals[idx] ?? d.inboundPcs,
          b2bPcs: lines[1] ? b2bVals[idx] ?? d.b2bPcs : d.b2bPcs,
          b2cPcs: lines[2] ? b2cVals[idx] ?? d.b2cPcs : d.b2cPcs,
        });
      });
    } else {
      // Vertical: each line is Day | Ingreso | B2B | B2C (or just Ingreso | B2B | B2C)
      const sep = lines[0].includes('\t') ? '\t' : /[,;]/;
      lines.forEach((line, idx) => {
        const cols = line.split(sep).map(parseNum);
        const dayNum = cols.length >= 4 && cols[0] >= 1 && cols[0] <= 31 ? cols[0] : idx + 1;
        if (dayNum <= days.length) {
          if (cols.length >= 4) {
            updates.push({
              dayNum,
              inboundPcs: cols[1],
              b2bPcs: cols[2],
              b2cPcs: cols[3],
            });
          } else if (cols.length >= 3) {
            updates.push({
              dayNum,
              inboundPcs: cols[0],
              b2bPcs: cols[1],
              b2cPcs: cols[2],
            });
          }
        }
      });
    }

    if (updates.length > 0) {
      await onBatchUpdateDays(updates);
      setPasteText('');
      showNotice(`Se actualizaron ${updates.length} días desde Excel.`);
    }
  };

  return (
    <div className="space-y-6">
      {feedback && (
        <div className="flex items-center gap-2 px-4 py-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-sm font-medium">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Capacidad y Parámetros de Bodega */}
      <form
        onSubmit={handleSaveAll}
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <Settings2 className="w-4 h-4 text-[#043366]" />
              Parámetros de Capacidad y Customización ({plan.name})
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Ajusta la capacidad física del almacén, umbrales de alerta y perfil de planeación
              sin necesidad de iniciar sesión con Gmail.
            </p>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#043366] hover:bg-[#022347] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Guardando...' : 'Guardar Cambios'}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Nombre de Operación / Bodega
            </label>
            <input
              type="text"
              value={facilityName}
              onChange={(e) => setFacilityName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:border-[#0099DA] outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Responsable / Área (Local)
            </label>
            <input
              type="text"
              value={operatorName}
              onChange={(e) => setOperatorName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:border-[#0099DA] outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Stock Inicial del Mes (Piezas)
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
              Capacidad Base Almacén (Piezas)
            </label>
            <input
              type="number"
              min={1}
              value={baseCap}
              onChange={(e) => setBaseCap(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono-num border border-slate-200 rounded-lg focus:border-[#0099DA] outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Capacidad Adicional +MZZ (Piezas)
            </label>
            <input
              type="number"
              min={0}
              value={mzzCap}
              onChange={(e) => setMzzCap(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono-num border border-slate-200 rounded-lg focus:border-[#0099DA] outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Capacidad Máxima Cartones
            </label>
            <input
              type="number"
              min={1}
              value={cartonsCap}
              onChange={(e) => setCartonsCap(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono-num border border-slate-200 rounded-lg focus:border-[#0099DA] outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Posiciones / Ubicaciones
            </label>
            <input
              type="number"
              min={1}
              value={palletPositions}
              onChange={(e) => setPalletPositions(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono-num border border-slate-200 rounded-lg focus:border-[#0099DA] outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Factor Conversión (Piezas / Cartón)
            </label>
            <input
              type="number"
              step="0.01"
              min={0.1}
              value={pcsPerCarton}
              onChange={(e) => setPcsPerCarton(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono-num border border-slate-200 rounded-lg focus:border-[#0099DA] outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Alerta (%)
              </label>
              <input
                type="number"
                min={10}
                max={99}
                value={warningPct}
                onChange={(e) => setWarningPct(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono-num border border-slate-200 rounded-lg focus:border-[#0099DA] outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Crítico (%)
              </label>
              <input
                type="number"
                min={20}
                max={100}
                value={criticalPct}
                onChange={(e) => setCriticalPct(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono-num border border-slate-200 rounded-lg focus:border-[#0099DA] outline-none"
              />
            </div>
          </div>
        </div>
      </form>

      {/* Import / Export Excel & Snapshots */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                <ClipboardPaste className="w-4 h-4 text-[#043366]" />
                Pegar Datos desde Excel
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Copia directamente las filas de Ingreso, B2B y B2C desde tu hoja de Excel y
                pégalas aquí para actualizar el mes entero en segundos.
              </p>
            </div>
            <button
              type="button"
              onClick={onExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#043366] bg-sky-50 border border-sky-200 hover:bg-sky-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Exportar CSV Excel
            </button>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-600 font-medium">Formato de pegado:</span>
            <button
              type="button"
              onClick={() => setPasteTarget('horizontal')}
              className={`px-2.5 py-1 rounded-md border cursor-pointer ${
                pasteTarget === 'horizontal'
                  ? 'bg-[#043366] text-white border-[#043366]'
                  : 'bg-white text-slate-600 border-slate-200'
              }`}
            >
              3 Filas Horizontales (Ingreso / B2B / B2C)
            </button>
            <button
              type="button"
              onClick={() => setPasteTarget('vertical')}
              className={`px-2.5 py-1 rounded-md border cursor-pointer ${
                pasteTarget === 'vertical'
                  ? 'bg-[#043366] text-white border-[#043366]'
                  : 'bg-white text-slate-600 border-slate-200'
              }`}
            >
              Columnas Verticales (Día · Ing · B2B · B2C)
            </button>
          </div>

          <textarea
            rows={4}
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            placeholder={
              pasteTarget === 'horizontal'
                ? 'Fila 1: 0\t51911\t0\t0\t57179...\nFila 2: 0\t40000\t50000\t50000...\nFila 3: 0\t5000\t5000\t5000...'
                : '1\t0\t0\t0\n2\t51911\t40000\t5000\n3\t0\t50000\t5000'
            }
            className="w-full p-3 text-xs font-mono-num border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:border-[#0099DA] outline-none"
          />

          <div className="flex justify-end">
            <button
              type="button"
              disabled={!pasteText.trim()}
              onClick={handleImportPaste}
              className="px-4 py-2 text-xs font-medium text-white bg-[#0099DA] hover:bg-[#0284C7] disabled:opacity-40 rounded-lg transition-colors cursor-pointer"
            >
              Aplicar Datos al Forecast
            </button>
          </div>
        </div>

        {/* Snapshots History */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
          <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2 mb-1">
            <History className="w-4 h-4 text-[#043366]" />
            Historial de Cortes Guardados
          </h3>
          <p className="text-xs text-slate-500 mb-4">
            Versiones almacenadas en SQLite para trazabilidad o restauración rápida.
          </p>

          {snapshots.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-center py-8 border border-dashed border-slate-200 rounded-lg">
              <div className="text-xs text-slate-500 max-w-[240px]">
                Aún no hay cortes guardados para {plan.name}. Usa el botón{' '}
                <strong className="text-slate-700">Guardar Corte</strong> en la barra superior.
              </div>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-60 overflow-y-auto kn-scroll">
              {snapshots.map((snap) => (
                <div key={snap.id} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-medium text-slate-900">{snap.label}</div>
                    <div className="text-[11px] text-slate-500 font-mono-num">
                      {new Date(snap.createdAt).toLocaleString('es-CO')} · {snap.author}
                    </div>
                    <div className="text-[11px] text-slate-600 font-mono-num mt-0.5">
                      Pico {formatPct(snap.summary.peakOccupancyPct)} · Cierre{' '}
                      {formatInt(snap.summary.endingStockPcs)} pcs
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRestoreSnapshot(snap.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#043366] bg-slate-100 hover:bg-sky-50 hover:text-[#0099DA] rounded-md transition-colors shrink-0 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Restaurar
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
