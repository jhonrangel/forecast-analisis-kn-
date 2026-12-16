import type {
  ComputedDayRow,
  ComputedScenarioResult,
  DailyEntry,
  FacilitySettings,
  ForecastPlan,
  ForecastScenario,
  UnitMode,
} from '../types/forecast';

const intFormatter = new Intl.NumberFormat('es-CO', {
  maximumFractionDigits: 0,
});

const pctFormatter = new Intl.NumberFormat('es-CO', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

export function formatInt(value: number): string {
  return intFormatter.format(Math.round(value));
}

export function formatPct(value: number): string {
  return `${pctFormatter.format(value)}%`;
}

export function formatUnitValue(
  pcsValue: number,
  unitMode: UnitMode,
  pcsPerCarton: number
): string {
  if (unitMode === 'cartons') {
    const cartons = pcsPerCarton > 0 ? Math.round(pcsValue / pcsPerCarton) : 0;
    return formatInt(cartons);
  }
  return formatInt(pcsValue);
}

export function toUnitNumber(
  pcsValue: number,
  unitMode: UnitMode,
  pcsPerCarton: number
): number {
  if (unitMode === 'cartons') {
    return pcsPerCarton > 0 ? Math.round(pcsValue / pcsPerCarton) : 0;
  }
  return Math.round(pcsValue);
}

export function computeScenario(
  plan: ForecastPlan,
  scenario: ForecastScenario,
  days: DailyEntry[],
  settings: FacilitySettings
): ComputedScenarioResult {
  const totalCapacityPcs = plan.baseCapacityPcs + plan.mezzanineCapacityPcs;
  const sortedDays = [...days].sort((a, b) => a.dayNum - b.dayNum);

  let currentStock =
    scenario.initialStockOverride !== null && scenario.initialStockOverride !== undefined
      ? scenario.initialStockOverride
      : plan.initialStockPcs;

  const rows: ComputedDayRow[] = [];
  let sumOcc = 0;
  let sumCartonOcc = 0;
  let peakOcc = 0;
  let peakDayNum = 1;
  let minOcc = Infinity;
  let peakCartonOcc = 0;
  let totalIn = 0;
  let totalB2B = 0;
  let totalB2C = 0;
  let workingDays = 0;

  for (const d of sortedDays) {
    const openingStockPcs = currentStock;
    const inboundPcs = Math.round(d.inboundPcs * scenario.inboundFactor);
    const b2bPcs = Math.round(d.b2bPcs * scenario.outboundFactor);
    const b2cPcs = Math.round(d.b2cPcs * scenario.outboundFactor);
    const totalOutboundPcs = b2bPcs + b2cPcs;
    const endingStockPcs = Math.max(0, openingStockPcs + inboundPcs - totalOutboundPcs);

    const occupancyPct = totalCapacityPcs > 0 ? (endingStockPcs / totalCapacityPcs) * 100 : 0;
    const cartonsEnding =
      plan.pcsPerCarton > 0 ? Math.round(endingStockPcs / plan.pcsPerCarton) : 0;
    const cartonsOccupancyPct =
      plan.cartonsCapacity > 0 ? (cartonsEnding / plan.cartonsCapacity) * 100 : 0;

    let status: ComputedDayRow['status'] = 'nominal';
    if (occupancyPct >= settings.criticalThresholdPct) {
      status = 'critical';
    } else if (occupancyPct >= settings.warningThresholdPct) {
      status = 'warning';
    }

    rows.push({
      dayNum: d.dayNum,
      dayName: d.dayName,
      isWorkingDay: d.isWorkingDay,
      openingStockPcs,
      inboundPcs,
      b2bPcs,
      b2cPcs,
      totalOutboundPcs,
      endingStockPcs,
      occupancyPct,
      cartonsEnding,
      cartonsOccupancyPct,
      status,
    });

    sumOcc += occupancyPct;
    sumCartonOcc += cartonsOccupancyPct;
    if (occupancyPct > peakOcc) {
      peakOcc = occupancyPct;
      peakDayNum = d.dayNum;
    }
    if (occupancyPct < minOcc) minOcc = occupancyPct;
    if (cartonsOccupancyPct > peakCartonOcc) peakCartonOcc = cartonsOccupancyPct;

    totalIn += inboundPcs;
    totalB2B += b2bPcs;
    totalB2C += b2cPcs;
    if (d.isWorkingDay) workingDays += 1;

    currentStock = endingStockPcs;
  }

  const n = Math.max(1, rows.length);
  const wdDiv = Math.max(1, workingDays);

  return {
    scenario,
    rows,
    summary: {
      avgOccupancyPct: sumOcc / n,
      peakOccupancyPct: peakOcc,
      peakDayNum,
      minOccupancyPct: minOcc === Infinity ? 0 : minOcc,
      endingStockPcs: rows.length > 0 ? rows[rows.length - 1].endingStockPcs : currentStock,
      totalInboundPcs: totalIn,
      totalB2BPcs: totalB2B,
      totalB2CPcs: totalB2C,
      totalOutboundPcs: totalB2B + totalB2C,
      avgCartonsOccupancyPct: sumCartonOcc / n,
      peakCartonsOccupancyPct: peakCartonOcc,
      workingDaysCount: workingDays,
      inboundPerWd: Math.round(totalIn / wdDiv),
      b2bPerWd: Math.round(totalB2B / wdDiv),
      b2cPerWd: Math.round(totalB2C / wdDiv),
    },
  };
}
