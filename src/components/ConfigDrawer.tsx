import React, { useState } from 'react';
import { Sliders, Settings2, X } from 'lucide-react';
import type {
  ComputedScenarioResult,
  DailyEntry,
  FacilitySettings,
  ForecastPlan,
  ForecastScenario,
  ForecastSnapshot,
} from '../types/forecast';
import { FacilitySettingsView } from './FacilitySettingsView';
import { ScenarioManager } from './ScenarioManager';

interface Props {
  open: boolean;
  onClose: () => void;
  plan: ForecastPlan;
  days: DailyEntry[];
  settings: FacilitySettings;
  scenarios: ForecastScenario[];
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
  onUpsertScenario: (scenario: Partial<ForecastScenario> & { id?: string }) => Promise<void>;
  onDeleteScenario: (scenarioId: string) => Promise<void>;
  onRestoreSnapshot: (snapshotId: string) => Promise<void>;
  onExportCsv: () => void;
}

export const ConfigDrawer: React.FC<Props> = ({
  open,
  onClose,
  plan,
  days,
  settings,
  scenarios,
  snapshots,
  results,
  onSaveSettings,
  onSavePlanMeta,
  onBatchUpdateDays,
  onUpsertScenario,
  onDeleteScenario,
  onRestoreSnapshot,
  onExportCsv,
}) => {
  const [section, setSection] = useState<'capacity' | 'scenarios'>('capacity');

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/45 backdrop-blur-[2px]">
      <div className="w-full max-w-4xl bg-slate-50 h-full shadow-2xl flex flex-col border-l border-slate-200">
        {/* Drawer Header */}
        <div className="bg-[#043366] text-white px-6 py-4 flex items-center justify-between gap-4 shrink-0">
          <div>
            <h2 className="text-base font-semibold">Personalización del Dashboard</h2>
            <p className="text-xs text-sky-200 mt-0.5">
              Capacidad del almacén, escenarios, pegado desde Excel e historial de cortes
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Drawer Sub-tabs */}
        <div className="bg-white border-b border-slate-200 px-6 py-2.5 flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setSection('capacity')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
              section === 'capacity'
                ? 'bg-[#043366] text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Settings2 className="w-3.5 h-3.5" />
            Capacidad, Excel e Historial
          </button>
          <button
            type="button"
            onClick={() => setSection('scenarios')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
              section === 'scenarios'
                ? 'bg-[#043366] text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            Escenarios de Forecast
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto p-6 kn-scroll">
          {section === 'capacity' ? (
            <FacilitySettingsView
              plan={plan}
              days={days}
              settings={settings}
              snapshots={snapshots}
              results={results}
              onSaveSettings={onSaveSettings}
              onSavePlanMeta={onSavePlanMeta}
              onBatchUpdateDays={onBatchUpdateDays}
              onRestoreSnapshot={onRestoreSnapshot}
              onExportCsv={onExportCsv}
            />
          ) : (
            <ScenarioManager
              plan={plan}
              scenarios={scenarios}
              onUpsertScenario={onUpsertScenario}
              onDeleteScenario={onDeleteScenario}
            />
          )}
        </div>
      </div>
    </div>
  );
};
