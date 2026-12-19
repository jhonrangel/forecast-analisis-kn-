export type UnitMode = 'pcs' | 'cartons';

export interface FacilitySettings {
  id: number;
  companyName: string;
  facilityName: string;
  baseCapacityPcs: number;
  mezzanineCapacityPcs: number;
  cartonsCapacity: number;
  palletPositions: number;
  pcsPerCarton: number;
  warningThresholdPct: number;
  criticalThresholdPct: number;
  operatorName: string;
  updatedAt: string;
}

export interface ForecastScenario {
  id: string;
  planId: string;
  name: string;
  outboundFactor: number; // e.g., 1.0 = 100%, 0.9 = 90%, 0.8 = 80%
  inboundFactor: number;  // e.g., 1.0 = 100%
  initialStockOverride: number | null;
  color: string;
  sortOrder: number;
  isVisible: boolean;
}

export interface DailyEntry {
  id: string;
  planId: string;
  dayNum: number;
  dayName: string;
  isWorkingDay: boolean;
  inboundPcs: number;
  b2bPcs: number;
  b2cPcs: number;
  notes: string;
}

export interface ForecastPlan {
  id: string;
  name: string;
  monthLabel: string;
  year: number;
  monthIndex: number;
  referenceDate: string;
  initialStockPcs: number;
  baseCapacityPcs: number;
  mezzanineCapacityPcs: number;
  cartonsCapacity: number;
  pcsPerCarton: number;
  createdAt: string;
  updatedAt: string;
}

export interface ForecastSnapshot {
  id: string;
  planId: string;
  label: string;
  author: string;
  summary: {
    peakOccupancyPct: number;
    avgOccupancyPct: number;
    endingStockPcs: number;
    totalInboundPcs: number;
    totalOutboundPcs: number;
  };
  createdAt: string;
}

export interface PlanBundle {
  plan: ForecastPlan;
  scenarios: ForecastScenario[];
  days: DailyEntry[];
  snapshots: ForecastSnapshot[];
}

export interface ComputedDayRow {
  dayNum: number;
  dayName: string;
  isWorkingDay: boolean;
  openingStockPcs: number;
  inboundPcs: number;
  b2bPcs: number;
  b2cPcs: number;
  totalOutboundPcs: number;
  endingStockPcs: number;
  occupancyPct: number;
  cartonsEnding: number;
  cartonsOccupancyPct: number;
  status: 'nominal' | 'warning' | 'critical';
}

export interface ComputedScenarioResult {
  scenario: ForecastScenario;
  rows: ComputedDayRow[];
  summary: {
    avgOccupancyPct: number;
    peakOccupancyPct: number;
    peakDayNum: number;
    minOccupancyPct: number;
    endingStockPcs: number;
    totalInboundPcs: number;
    totalB2BPcs: number;
    totalB2CPcs: number;
    totalOutboundPcs: number;
    avgCartonsOccupancyPct: number;
    peakCartonsOccupancyPct: number;
    workingDaysCount: number;
    inboundPerWd: number;
    b2bPerWd: number;
    b2cPerWd: number;
  };
}

export interface MonthlyPlanSummary {
  planId: string;
  name: string;
  monthLabel: string;
  year: number;
  monthIndex: number;
  workingDaysCount: number;
  totalCapacityPcs: number;
  initialStockPcs: number;
  endingStockPcs: number;
  totalInboundPcs: number;
  totalB2BPcs: number;
  totalB2CPcs: number;
  totalOutboundPcs: number;
  avgOccupancyPct: number;
  peakOccupancyPct: number;
  avgCartonsOccupancyPct: number;
  loggedDaysCount: number;
  totalDaysCount: number;
}

export interface AnnualProjectionConfig {
  id: number;
  yearLabel: string;
  baseCapPcs: number;
  mzzCapPcs: number;
  baseCapCartons: number;
  mzzCapCartons: number;
  altScenarioPct: number; // default 85%
  updatedAt: string;
}

export interface AnnualProjectionRow {
  id: string;
  sortOrder: number;
  monthName: string;
  sourceLabel: string; // e.g., DECEMBER, JANUARY...
  lossPcs: number;
  gainPcs: number;
  lossCartons: number;
  gainCartons: number;
  initialStockOverridePcs: number | null;
  inboundPcs: number;
  outboundPcs: number;
  initialStockOverrideCartons: number | null;
  inboundCartons: number;
  outboundCartons: number;
}

export interface AnnualProjectionBundle {
  config: AnnualProjectionConfig;
  rows: AnnualProjectionRow[];
}


