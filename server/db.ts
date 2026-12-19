import Database from 'better-sqlite3';
import path from 'path';
import type {
  AnnualProjectionBundle,
  AnnualProjectionConfig,
  AnnualProjectionRow,
  DailyEntry,
  FacilitySettings,
  ForecastPlan,
  ForecastScenario,
  ForecastSnapshot,
  MonthlyPlanSummary,
  PlanBundle,
} from '../src/types/forecast.ts';

const DB_PATH = path.resolve(process.cwd(), 'forecast.db');
const db = new Database(DB_PATH);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      company_name TEXT NOT NULL,
      facility_name TEXT NOT NULL,
      base_capacity_pcs INTEGER NOT NULL,
      mezzanine_capacity_pcs INTEGER NOT NULL,
      cartons_capacity INTEGER NOT NULL,
      pallet_positions INTEGER NOT NULL,
      pcs_per_carton REAL NOT NULL,
      warning_threshold_pct REAL NOT NULL,
      critical_threshold_pct REAL NOT NULL,
      operator_name TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS plans (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      month_label TEXT NOT NULL,
      year INTEGER NOT NULL,
      month_index INTEGER NOT NULL,
      reference_date TEXT NOT NULL,
      initial_stock_pcs INTEGER NOT NULL,
      base_capacity_pcs INTEGER NOT NULL,
      mezzanine_capacity_pcs INTEGER NOT NULL,
      cartons_capacity INTEGER NOT NULL,
      pcs_per_carton REAL NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS scenarios (
      id TEXT PRIMARY KEY,
      plan_id TEXT NOT NULL REFERENCES plans(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      outbound_factor REAL NOT NULL,
      inbound_factor REAL NOT NULL DEFAULT 1.0,
      initial_stock_override INTEGER,
      color TEXT NOT NULL,
      sort_order INTEGER NOT NULL,
      is_visible INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS daily_entries (
      id TEXT PRIMARY KEY,
      plan_id TEXT NOT NULL REFERENCES plans(id) ON DELETE CASCADE,
      day_num INTEGER NOT NULL,
      day_name TEXT NOT NULL,
      is_working_day INTEGER NOT NULL,
      inbound_pcs INTEGER NOT NULL,
      b2b_pcs INTEGER NOT NULL,
      b2c_pcs INTEGER NOT NULL,
      notes TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS snapshots (
      id TEXT PRIMARY KEY,
      plan_id TEXT NOT NULL REFERENCES plans(id) ON DELETE CASCADE,
      label TEXT NOT NULL,
      author TEXT NOT NULL,
      summary_json TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS annual_config (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      year_label TEXT NOT NULL,
      base_cap_pcs INTEGER NOT NULL,
      mzz_cap_pcs INTEGER NOT NULL,
      base_cap_cartons INTEGER NOT NULL,
      mzz_cap_cartons INTEGER NOT NULL,
      alt_scenario_pct INTEGER NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS annual_rows (
      id TEXT PRIMARY KEY,
      sort_order INTEGER NOT NULL,
      month_name TEXT NOT NULL,
      source_label TEXT NOT NULL,
      loss_pcs INTEGER NOT NULL DEFAULT 0,
      gain_pcs INTEGER NOT NULL DEFAULT 0,
      loss_cartons INTEGER NOT NULL DEFAULT 0,
      gain_cartons INTEGER NOT NULL DEFAULT 0,
      initial_stock_override_pcs INTEGER,
      inbound_pcs INTEGER NOT NULL DEFAULT 0,
      outbound_pcs INTEGER NOT NULL DEFAULT 0,
      initial_stock_override_cartons INTEGER,
      inbound_cartons INTEGER NOT NULL DEFAULT 0,
      outbound_cartons INTEGER NOT NULL DEFAULT 0
    );
  `);

  const existingSettings = db.prepare('SELECT id FROM settings WHERE id = 1').get();
  const now = new Date().toISOString();

  if (!existingSettings) {
    db.prepare(`
      INSERT INTO settings (
        id, company_name, facility_name, base_capacity_pcs, mezzanine_capacity_pcs,
        cartons_capacity, pallet_positions, pcs_per_carton, warning_threshold_pct,
        critical_threshold_pct, operator_name, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      1,
      'KUEHNE+NAGEL',
      'CAPACIDAD PCS (+MZZ) — Centro HS + RK + MZ',
      3452000,
      248000,
      185943,
      4656,
      13.13,
      70.0,
      85.0,
      'Planeación Operativa',
      now
    );
  }

  const planCount = (db.prepare('SELECT COUNT(*) as cnt FROM plans').get() as { cnt: number }).cnt;
  if (planCount === 0) {
    seedInitialPlans();
  }

  const annualCount = (db.prepare('SELECT COUNT(*) as cnt FROM annual_rows').get() as { cnt: number }).cnt;
  if (annualCount === 0) {
    seedAnnualProjection();
  }
}

function seedAnnualProjection() {
  const now = new Date().toISOString();
  db.prepare(`
    INSERT OR REPLACE INTO annual_config (
      id, year_label, base_cap_pcs, mzz_cap_pcs, base_cap_cartons,
      mzz_cap_cartons, alt_scenario_pct, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(1, '2026', 3500000, 730162, 185500, 50706, 85, now);

  const rows: Array<{
    id: string;
    order: number;
    month: string;
    source: string;
    initPcs: number | null;
    inPcs: number;
    outPcs: number;
    initCart: number | null;
    inCart: number;
    outCart: number;
  }> = [
    { id: 'ann-01', order: 1, month: 'Enero', source: 'DECEMBER', initPcs: 1800644, inPcs: 1661478, outPcs: 1117374, initCart: 125045, inCart: 115380, outCart: 77595 },
    { id: 'ann-02', order: 2, month: 'Febrero', source: 'JANUARY', initPcs: null, inPcs: 1670811, outPcs: 795526, initCart: null, inCart: 116029, outCart: 55245 },
    { id: 'ann-03', order: 3, month: 'Marzo', source: 'FEBRUARY', initPcs: null, inPcs: 674804, outPcs: 882097, initCart: null, inCart: 46861, outCart: 61257 },
    { id: 'ann-04', order: 4, month: 'Abril', source: 'MARCH', initPcs: null, inPcs: 653631, outPcs: 854239, initCart: null, inCart: 44269, outCart: 59322 },
    { id: 'ann-05', order: 5, month: 'Mayo', source: 'APRIL', initPcs: null, inPcs: 508291, outPcs: 769857, initCart: 195287, inCart: 31901, outCart: 55787 },
    { id: 'ann-06', order: 6, month: 'Junio', source: 'MAY', initPcs: null, inPcs: 1142731, outPcs: 748521, initCart: 177123, inCart: 83164, outCart: 53466 },
    { id: 'ann-07', order: 7, month: 'Julio', source: 'JUNE', initPcs: 2038637, inPcs: 1379734, outPcs: 945642, initCart: 141572, inCart: 77699, outCart: 67546 },
    { id: 'ann-08', order: 8, month: 'Agosto', source: 'JULY', initPcs: 2391038, inPcs: 0, outPcs: 0, initCart: 166044, inCart: 0, outCart: 0 },
    { id: 'ann-09', order: 9, month: 'Septiembre', source: 'AUGUST', initPcs: null, inPcs: 0, outPcs: 0, initCart: null, inCart: 0, outCart: 0 },
    { id: 'ann-10', order: 10, month: 'Octubre', source: 'SEPTEMBER', initPcs: null, inPcs: 0, outPcs: 0, initCart: null, inCart: 0, outCart: 0 },
    { id: 'ann-11', order: 11, month: 'Noviembre', source: 'OCTOBER', initPcs: null, inPcs: 0, outPcs: 0, initCart: null, inCart: 0, outCart: 0 },
    { id: 'ann-12', order: 12, month: 'Diciembre', source: 'NOVEMBER', initPcs: null, inPcs: 0, outPcs: 0, initCart: null, inCart: 0, outCart: 0 },
    { id: 'ann-13', order: 13, month: 'Enero 27', source: 'DECEMBER 26', initPcs: null, inPcs: 0, outPcs: 0, initCart: null, inCart: 0, outCart: 0 },
    { id: 'ann-14', order: 14, month: 'Febrero 27', source: 'JANUARY 27', initPcs: null, inPcs: 0, outPcs: 0, initCart: null, inCart: 0, outCart: 0 },
  ];

  const ins = db.prepare(`
    INSERT INTO annual_rows (
      id, sort_order, month_name, source_label,
      loss_pcs, gain_pcs, loss_cartons, gain_cartons,
      initial_stock_override_pcs, inbound_pcs, outbound_pcs,
      initial_stock_override_cartons, inbound_cartons, outbound_cartons
    ) VALUES (?, ?, ?, ?, 0, 0, 0, 0, ?, ?, ?, ?, ?, ?)
  `);

  for (const r of rows) {
    ins.run(
      r.id,
      r.order,
      r.month,
      r.source,
      r.initPcs,
      r.inPcs,
      r.outPcs,
      r.initCart,
      r.inCart,
      r.outCart
    );
  }
}

function seedInitialPlans() {
  const now = new Date().toISOString();
  const planId = 'nov-2026';

  db.prepare(`
    INSERT INTO plans (
      id, name, month_label, year, month_index, reference_date,
      initial_stock_pcs, base_capacity_pcs, mezzanine_capacity_pcs,
      cartons_capacity, pcs_per_carton, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    planId,
    'Noviembre 2026',
    'Noviembre',
    2026,
    11,
    '2026-12-15',
    2087387,
    3452000,
    248000,
    185943,
    13.13,
    now,
    now
  );

  const insertScenario = db.prepare(`
    INSERT INTO scenarios (
      id, plan_id, name, outbound_factor, inbound_factor,
      initial_stock_override, color, sort_order, is_visible
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertScenario.run('nov-2026-sc100', planId, 'Forecast 100%', 1.0, 1.0, 2087387, '#003369', 1, 1);
  insertScenario.run('nov-2026-sc90', planId, 'Forecast 90%', 0.9, 1.0, 2091117, '#0099DA', 2, 1);
  insertScenario.run('nov-2026-sc80', planId, 'Forecast 80%', 0.8, 1.0, 2094847, '#D97706', 3, 1);

  // Exact daily figures from user's Excel screenshot (Days 1-25) + Days 26-30 balanced to Excel summary totals:
  // Inbound Total: 1,161,445 | B2B Total: 797,445 | B2C Total: 403,445
  const novDays: Array<{
    day: number;
    name: string;
    wd: number;
    inPcs: number;
    b2b: number;
    b2c: number;
    note?: string;
  }> = [
    { day: 1, name: 'Domingo', wd: 0, inPcs: 0, b2b: 0, b2c: 0, note: 'Corte inicial inventario' },
    { day: 2, name: 'Lunes', wd: 1, inPcs: 51911, b2b: 40000, b2c: 5000 },
    { day: 3, name: 'Martes', wd: 1, inPcs: 0, b2b: 50000, b2c: 5000 },
    { day: 4, name: 'Miércoles', wd: 1, inPcs: 0, b2b: 50000, b2c: 5000 },
    { day: 5, name: 'Jueves', wd: 1, inPcs: 57179, b2b: 50000, b2c: 5000 },
    { day: 6, name: 'Viernes', wd: 1, inPcs: 55896, b2b: 50000, b2c: 5000 },
    { day: 7, name: 'Sábado', wd: 1, inPcs: 10133, b2b: 40000, b2c: 5000 },
    { day: 8, name: 'Domingo', wd: 0, inPcs: 0, b2b: 0, b2c: 0 },
    { day: 9, name: 'Lunes', wd: 1, inPcs: 70411, b2b: 50000, b2c: 6000 },
    { day: 10, name: 'Martes', wd: 1, inPcs: 51199, b2b: 50000, b2c: 6000 },
    { day: 11, name: 'Miércoles', wd: 1, inPcs: 42312, b2b: 50000, b2c: 6000 },
    { day: 12, name: 'Jueves', wd: 1, inPcs: 104186, b2b: 50000, b2c: 6000, note: 'Pico Inbound contenedor' },
    { day: 13, name: 'Viernes', wd: 1, inPcs: 59525, b2b: 50000, b2c: 6000 },
    { day: 14, name: 'Sábado', wd: 1, inPcs: 44474, b2b: 40000, b2c: 5000 },
    { day: 15, name: 'Domingo', wd: 0, inPcs: 0, b2b: 0, b2c: 0 },
    { day: 16, name: 'Lunes', wd: 1, inPcs: 0, b2b: 0, b2c: 20000, note: 'Festivo · Operación B2C' },
    { day: 17, name: 'Martes', wd: 1, inPcs: 51733, b2b: 45000, b2c: 6000 },
    { day: 18, name: 'Miércoles', wd: 1, inPcs: 71343, b2b: 45000, b2c: 6000 },
    { day: 19, name: 'Jueves', wd: 1, inPcs: 101986, b2b: 45000, b2c: 6000 },
    { day: 20, name: 'Viernes', wd: 1, inPcs: 60537, b2b: 45000, b2c: 6000 },
    { day: 21, name: 'Sábado', wd: 1, inPcs: 32285, b2b: 10000, b2c: 20000 },
    { day: 22, name: 'Domingo', wd: 1, inPcs: 0, b2b: 0, b2c: 20000 },
    { day: 23, name: 'Lunes', wd: 1, inPcs: 72097, b2b: 0, b2c: 30000, note: 'Semana Black / Alta B2C' },
    { day: 24, name: 'Martes', wd: 1, inPcs: 57700, b2b: 0, b2c: 30000 },
    { day: 25, name: 'Miércoles', wd: 1, inPcs: 55438, b2b: 0, b2c: 30000 },
    { day: 26, name: 'Jueves', wd: 1, inPcs: 38400, b2b: 12445, b2c: 35000 },
    { day: 27, name: 'Viernes', wd: 1, inPcs: 42700, b2b: 15000, b2c: 45000, note: 'Black Friday B2C' },
    { day: 28, name: 'Sábado', wd: 1, inPcs: 30000, b2b: 15000, b2c: 40000 },
    { day: 29, name: 'Domingo', wd: 0, inPcs: 0, b2b: 0, b2c: 20000 },
    { day: 30, name: 'Lunes', wd: 1, inPcs: 0, b2b: 0, b2c: 29445, note: 'Cierre de mes' },
  ];

  const insertDay = db.prepare(`
    INSERT INTO daily_entries (
      id, plan_id, day_num, day_name, is_working_day,
      inbound_pcs, b2b_pcs, b2c_pcs, notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const d of novDays) {
    insertDay.run(
      `${planId}-d${d.day}`,
      planId,
      d.day,
      d.name,
      d.wd,
      d.inPcs,
      d.b2b,
      d.b2c,
      d.note ?? ''
    );
  }

  // Also seed Diciembre 2026 so the user sees multi-period tracking immediately
  const decId = 'dic-2026';
  db.prepare(`
    INSERT INTO plans (
      id, name, month_label, year, month_index, reference_date,
      initial_stock_pcs, base_capacity_pcs, mezzanine_capacity_pcs,
      cartons_capacity, pcs_per_carton, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    decId,
    'Diciembre 2026',
    'Diciembre',
    2026,
    12,
    '2026-12-15',
    2052942,
    3452000,
    248000,
    185943,
    13.13,
    now,
    now
  );

  insertScenario.run('dic-2026-sc100', decId, 'Forecast 100%', 1.0, 1.0, 2052942, '#003369', 1, 1);
  insertScenario.run('dic-2026-sc90', decId, 'Forecast 90%', 0.9, 1.0, 2172631, '#0099DA', 2, 1);
  insertScenario.run('dic-2026-sc80', decId, 'Forecast 80%', 0.8, 1.0, 2292320, '#D97706', 3, 1);

  const dayNames = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
  // Dec 1, 2026 is Tuesday (index 2)
  for (let d = 1; d <= 31; d++) {
    const dow = (2 + (d - 1)) % 7;
    const dayName = dayNames[dow];
    const isSunday = dow === 0;
    const isHoliday = d === 8 || d === 25;
    const wd = !isSunday && !isHoliday ? 1 : 0;
    const inPcs = wd && d <= 23 ? (d % 2 === 0 ? 64500 : 48200) : 0;
    const b2b = wd ? (d <= 18 ? 42000 : 28000) : 0;
    const b2c = !isHoliday ? (d <= 20 ? 18000 : 9500) : 0;

    insertDay.run(
      `${decId}-d${d}`,
      decId,
      d,
      dayName,
      wd,
      inPcs,
      b2b,
      b2c,
      d === 25 ? 'Navidad' : ''
    );
  }
}

export function getSettings(): FacilitySettings {
  const row = db.prepare('SELECT * FROM settings WHERE id = 1').get() as Record<string, unknown>;
  return {
    id: Number(row.id),
    companyName: String(row.company_name),
    facilityName: String(row.facility_name),
    baseCapacityPcs: Number(row.base_capacity_pcs),
    mezzanineCapacityPcs: Number(row.mezzanine_capacity_pcs),
    cartonsCapacity: Number(row.cartons_capacity),
    palletPositions: Number(row.pallet_positions),
    pcsPerCarton: Number(row.pcs_per_carton),
    warningThresholdPct: Number(row.warning_threshold_pct),
    criticalThresholdPct: Number(row.critical_threshold_pct),
    operatorName: String(row.operator_name),
    updatedAt: String(row.updated_at),
  };
}

export function updateSettings(patch: Partial<FacilitySettings>): FacilitySettings {
  const current = getSettings();
  const next: FacilitySettings = {
    ...current,
    ...patch,
    updatedAt: new Date().toISOString(),
  };

  db.prepare(`
    UPDATE settings SET
      company_name = ?,
      facility_name = ?,
      base_capacity_pcs = ?,
      mezzanine_capacity_pcs = ?,
      cartons_capacity = ?,
      pallet_positions = ?,
      pcs_per_carton = ?,
      warning_threshold_pct = ?,
      critical_threshold_pct = ?,
      operator_name = ?,
      updated_at = ?
    WHERE id = 1
  `).run(
    next.companyName,
    next.facilityName,
    Math.max(1, Math.round(next.baseCapacityPcs)),
    Math.max(0, Math.round(next.mezzanineCapacityPcs)),
    Math.max(1, Math.round(next.cartonsCapacity)),
    Math.max(1, Math.round(next.palletPositions)),
    Math.max(0.1, Number(next.pcsPerCarton)),
    Math.min(99, Math.max(10, Number(next.warningThresholdPct))),
    Math.min(100, Math.max(20, Number(next.criticalThresholdPct))),
    next.operatorName.trim() || 'Planeación Operativa',
    next.updatedAt
  );

  return getSettings();
}

function mapPlan(row: Record<string, unknown>): ForecastPlan {
  return {
    id: String(row.id),
    name: String(row.name),
    monthLabel: String(row.month_label),
    year: Number(row.year),
    monthIndex: Number(row.month_index),
    referenceDate: String(row.reference_date),
    initialStockPcs: Number(row.initial_stock_pcs),
    baseCapacityPcs: Number(row.base_capacity_pcs),
    mezzanineCapacityPcs: Number(row.mezzanine_capacity_pcs),
    cartonsCapacity: Number(row.cartons_capacity),
    pcsPerCarton: Number(row.pcs_per_carton),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function mapScenario(row: Record<string, unknown>): ForecastScenario {
  return {
    id: String(row.id),
    planId: String(row.plan_id),
    name: String(row.name),
    outboundFactor: Number(row.outbound_factor),
    inboundFactor: Number(row.inbound_factor),
    initialStockOverride:
      row.initial_stock_override === null || row.initial_stock_override === undefined
        ? null
        : Number(row.initial_stock_override),
    color: String(row.color),
    sortOrder: Number(row.sort_order),
    isVisible: Boolean(row.is_visible),
  };
}

function mapDay(row: Record<string, unknown>): DailyEntry {
  return {
    id: String(row.id),
    planId: String(row.plan_id),
    dayNum: Number(row.day_num),
    dayName: String(row.day_name),
    isWorkingDay: Boolean(row.is_working_day),
    inboundPcs: Number(row.inbound_pcs),
    b2bPcs: Number(row.b2b_pcs),
    b2cPcs: Number(row.b2c_pcs),
    notes: String(row.notes ?? ''),
  };
}

export function listPlans(): ForecastPlan[] {
  const rows = db
    .prepare('SELECT * FROM plans ORDER BY year ASC, month_index ASC, created_at ASC')
    .all() as Array<Record<string, unknown>>;
  return rows.map(mapPlan);
}

export function getAllPlansSummaries(): MonthlyPlanSummary[] {
  const plans = listPlans();
  return plans.map((plan) => {
    const bundle = getPlanBundle(plan.id);
    const days = bundle?.days ?? [];
    const primarySc =
      bundle?.scenarios.find((s) => s.outboundFactor === 1 && s.inboundFactor === 1) ??
      bundle?.scenarios[0];

    const outFactor = primarySc?.outboundFactor ?? 1;
    const inFactor = primarySc?.inboundFactor ?? 1;
    const totalCapPcs = plan.baseCapacityPcs + plan.mezzanineCapacityPcs;

    let currentStock =
      primarySc?.initialStockOverride !== null && primarySc?.initialStockOverride !== undefined
        ? primarySc.initialStockOverride
        : plan.initialStockPcs;

    let sumOcc = 0;
    let sumCartonOcc = 0;
    let peakOcc = 0;
    let totalIn = 0;
    let totalB2B = 0;
    let totalB2C = 0;
    let wdCount = 0;
    let loggedCount = 0;

    for (const d of days) {
      const inPcs = Math.round(d.inboundPcs * inFactor);
      const b2b = Math.round(d.b2bPcs * outFactor);
      const b2c = Math.round(d.b2cPcs * outFactor);
      currentStock = Math.max(0, currentStock + inPcs - (b2b + b2c));

      const occ = totalCapPcs > 0 ? (currentStock / totalCapPcs) * 100 : 0;
      const cartons = plan.pcsPerCarton > 0 ? currentStock / plan.pcsPerCarton : 0;
      const cartonOcc = plan.cartonsCapacity > 0 ? (cartons / plan.cartonsCapacity) * 100 : 0;

      sumOcc += occ;
      sumCartonOcc += cartonOcc;
      if (occ > peakOcc) peakOcc = occ;
      totalIn += inPcs;
      totalB2B += b2b;
      totalB2C += b2c;
      if (d.isWorkingDay) wdCount += 1;
      if (d.inboundPcs > 0 || d.b2bPcs > 0 || d.b2cPcs > 0) loggedCount += 1;
    }

    const n = Math.max(1, days.length);
    return {
      planId: plan.id,
      name: plan.name,
      monthLabel: plan.monthLabel,
      year: plan.year,
      monthIndex: plan.monthIndex,
      workingDaysCount: wdCount,
      totalCapacityPcs: totalCapPcs,
      initialStockPcs: primarySc?.initialStockOverride ?? plan.initialStockPcs,
      endingStockPcs: currentStock,
      totalInboundPcs: totalIn,
      totalB2BPcs: totalB2B,
      totalB2CPcs: totalB2C,
      totalOutboundPcs: totalB2B + totalB2C,
      avgOccupancyPct: sumOcc / n,
      peakOccupancyPct: peakOcc,
      avgCartonsOccupancyPct: sumCartonOcc / n,
      loggedDaysCount: loggedCount,
      totalDaysCount: days.length,
    };
  });
}

export function getPlanBundle(planId: string): PlanBundle | null {
  const planRow = db.prepare('SELECT * FROM plans WHERE id = ?').get(planId) as
    | Record<string, unknown>
    | undefined;
  if (!planRow) return null;

  const scenarioRows = db
    .prepare('SELECT * FROM scenarios WHERE plan_id = ? ORDER BY sort_order ASC')
    .all(planId) as Array<Record<string, unknown>>;
  const dayRows = db
    .prepare('SELECT * FROM daily_entries WHERE plan_id = ? ORDER BY day_num ASC')
    .all(planId) as Array<Record<string, unknown>>;
  const snapshotRows = db
    .prepare('SELECT * FROM snapshots WHERE plan_id = ? ORDER BY created_at DESC LIMIT 20')
    .all(planId) as Array<Record<string, unknown>>;

  const snapshots: ForecastSnapshot[] = snapshotRows.map((r) => ({
    id: String(r.id),
    planId: String(r.plan_id),
    label: String(r.label),
    author: String(r.author),
    summary: JSON.parse(String(r.summary_json)),
    createdAt: String(r.created_at),
  }));

  return {
    plan: mapPlan(planRow),
    scenarios: scenarioRows.map(mapScenario),
    days: dayRows.map(mapDay),
    snapshots,
  };
}

export function createPlan(input: {
  name: string;
  monthLabel: string;
  year: number;
  monthIndex: number;
  initialStockPcs: number;
  copyFromPlanId?: string;
}): PlanBundle {
  const settings = getSettings();
  const now = new Date().toISOString();
  const id = `${input.monthLabel.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 6)}-${input.year}-${Date.now().toString(36)}`;
  const daysInMonth = new Date(input.year, input.monthIndex, 0).getDate();
  const dayNames = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

  const tx = db.transaction(() => {
    db.prepare(`
      INSERT INTO plans (
        id, name, month_label, year, month_index, reference_date,
        initial_stock_pcs, base_capacity_pcs, mezzanine_capacity_pcs,
        cartons_capacity, pcs_per_carton, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      input.name,
      input.monthLabel,
      input.year,
      input.monthIndex,
      now.slice(0, 10),
      Math.max(0, Math.round(input.initialStockPcs)),
      settings.baseCapacityPcs,
      settings.mezzanineCapacityPcs,
      settings.cartonsCapacity,
      settings.pcsPerCarton,
      now,
      now
    );

    const sourceBundle = input.copyFromPlanId ? getPlanBundle(input.copyFromPlanId) : null;

    if (sourceBundle && sourceBundle.scenarios.length > 0) {
      const insSc = db.prepare(`
        INSERT INTO scenarios (
          id, plan_id, name, outbound_factor, inbound_factor,
          initial_stock_override, color, sort_order, is_visible
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      sourceBundle.scenarios.forEach((sc, idx) => {
        insSc.run(
          `${id}-sc${idx + 1}`,
          id,
          sc.name,
          sc.outboundFactor,
          sc.inboundFactor,
          null,
          sc.color,
          sc.sortOrder,
          sc.isVisible ? 1 : 0
        );
      });
    } else {
      const insSc = db.prepare(`
        INSERT INTO scenarios (
          id, plan_id, name, outbound_factor, inbound_factor,
          initial_stock_override, color, sort_order, is_visible
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      insSc.run(`${id}-sc100`, id, 'Forecast 100%', 1.0, 1.0, null, '#003369', 1, 1);
      insSc.run(`${id}-sc90`, id, 'Forecast 90%', 0.9, 1.0, null, '#0099DA', 2, 1);
      insSc.run(`${id}-sc80`, id, 'Forecast 80%', 0.8, 1.0, null, '#D97706', 3, 1);
    }

    const insDay = db.prepare(`
      INSERT INTO daily_entries (
        id, plan_id, day_num, day_name, is_working_day,
        inbound_pcs, b2b_pcs, b2c_pcs, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (let d = 1; d <= daysInMonth; d++) {
      const dateObj = new Date(input.year, input.monthIndex - 1, d);
      const dow = dateObj.getDay();
      const dayName = dayNames[dow];
      const sourceDay = sourceBundle?.days.find((sd) => sd.dayNum === d);
      insDay.run(
        `${id}-d${d}`,
        id,
        d,
        dayName,
        sourceDay ? (sourceDay.isWorkingDay ? 1 : 0) : dow === 0 ? 0 : 1,
        sourceDay ? sourceDay.inboundPcs : dow === 0 ? 0 : 45000,
        sourceDay ? sourceDay.b2bPcs : dow === 0 ? 0 : 35000,
        sourceDay ? sourceDay.b2cPcs : dow === 0 ? 0 : 12000,
        ''
      );
    }
  });

  tx();
  return getPlanBundle(id)!;
}

export function updatePlanMeta(planId: string, patch: Partial<ForecastPlan>): PlanBundle | null {
  const bundle = getPlanBundle(planId);
  if (!bundle) return null;

  const p = { ...bundle.plan, ...patch, updatedAt: new Date().toISOString() };
  db.prepare(`
    UPDATE plans SET
      name = ?,
      month_label = ?,
      reference_date = ?,
      initial_stock_pcs = ?,
      base_capacity_pcs = ?,
      mezzanine_capacity_pcs = ?,
      cartons_capacity = ?,
      pcs_per_carton = ?,
      updated_at = ?
    WHERE id = ?
  `).run(
    p.name,
    p.monthLabel,
    p.referenceDate,
    Math.max(0, Math.round(p.initialStockPcs)),
    Math.max(1, Math.round(p.baseCapacityPcs)),
    Math.max(0, Math.round(p.mezzanineCapacityPcs)),
    Math.max(1, Math.round(p.cartonsCapacity)),
    Math.max(0.1, Number(p.pcsPerCarton)),
    p.updatedAt,
    planId
  );

  return getPlanBundle(planId);
}

export function deletePlan(planId: string): boolean {
  const count = (db.prepare('SELECT COUNT(*) as cnt FROM plans').get() as { cnt: number }).cnt;
  if (count <= 1) return false;
  const info = db.prepare('DELETE FROM plans WHERE id = ?').run(planId);
  return info.changes > 0;
}

export function updateDailyEntries(
  planId: string,
  entries: Array<{
    dayNum: number;
    isWorkingDay?: boolean;
    inboundPcs?: number;
    b2bPcs?: number;
    b2cPcs?: number;
    notes?: string;
  }>
): PlanBundle | null {
  const existing = getPlanBundle(planId);
  if (!existing) return null;

  const stmt = db.prepare(`
    UPDATE daily_entries SET
      is_working_day = COALESCE(?, is_working_day),
      inbound_pcs = COALESCE(?, inbound_pcs),
      b2b_pcs = COALESCE(?, b2b_pcs),
      b2c_pcs = COALESCE(?, b2c_pcs),
      notes = COALESCE(?, notes)
    WHERE plan_id = ? AND day_num = ?
  `);

  const tx = db.transaction(() => {
    for (const item of entries) {
      stmt.run(
        item.isWorkingDay === undefined ? null : item.isWorkingDay ? 1 : 0,
        item.inboundPcs === undefined ? null : Math.max(0, Math.round(item.inboundPcs)),
        item.b2bPcs === undefined ? null : Math.max(0, Math.round(item.b2bPcs)),
        item.b2cPcs === undefined ? null : Math.max(0, Math.round(item.b2cPcs)),
        item.notes === undefined ? null : item.notes,
        planId,
        item.dayNum
      );
    }
    db.prepare('UPDATE plans SET updated_at = ? WHERE id = ?').run(new Date().toISOString(), planId);
  });

  tx();
  return getPlanBundle(planId);
}

export function upsertScenario(
  planId: string,
  scenario: Partial<ForecastScenario> & { id?: string }
): PlanBundle | null {
  const bundle = getPlanBundle(planId);
  if (!bundle) return null;

  if (scenario.id && bundle.scenarios.some((s) => s.id === scenario.id)) {
    const curr = bundle.scenarios.find((s) => s.id === scenario.id)!;
    const next = { ...curr, ...scenario };
    db.prepare(`
      UPDATE scenarios SET
        name = ?,
        outbound_factor = ?,
        inbound_factor = ?,
        initial_stock_override = ?,
        color = ?,
        sort_order = ?,
        is_visible = ?
      WHERE id = ? AND plan_id = ?
    `).run(
      next.name,
      Math.max(0.05, Math.min(3.0, Number(next.outboundFactor))),
      Math.max(0.05, Math.min(3.0, Number(next.inboundFactor))),
      next.initialStockOverride === null ? null : Math.max(0, Math.round(next.initialStockOverride)),
      next.color,
      next.sortOrder,
      next.isVisible ? 1 : 0,
      next.id,
      planId
    );
  } else {
    const newId = `${planId}-sc-${Date.now().toString(36)}`;
    const maxSort = bundle.scenarios.reduce((acc, s) => Math.max(acc, s.sortOrder), 0);
    db.prepare(`
      INSERT INTO scenarios (
        id, plan_id, name, outbound_factor, inbound_factor,
        initial_stock_override, color, sort_order, is_visible
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      newId,
      planId,
      scenario.name || 'Nuevo Escenario',
      Math.max(0.05, Math.min(3.0, Number(scenario.outboundFactor ?? 0.85))),
      Math.max(0.05, Math.min(3.0, Number(scenario.inboundFactor ?? 1.0))),
      scenario.initialStockOverride ?? null,
      scenario.color || '#0F766E',
      maxSort + 1,
      1
    );
  }

  return getPlanBundle(planId);
}

export function deleteScenario(planId: string, scenarioId: string): PlanBundle | null {
  const bundle = getPlanBundle(planId);
  if (!bundle || bundle.scenarios.length <= 1) return bundle;
  db.prepare('DELETE FROM scenarios WHERE id = ? AND plan_id = ?').run(scenarioId, planId);
  return getPlanBundle(planId);
}

export function saveSnapshot(
  planId: string,
  label: string,
  author: string,
  summary: ForecastSnapshot['summary']
): PlanBundle | null {
  const bundle = getPlanBundle(planId);
  if (!bundle) return null;

  const snapId = `snap-${Date.now().toString(36)}`;
  db.prepare(`
    INSERT INTO snapshots (id, plan_id, label, author, summary_json, payload_json, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    snapId,
    planId,
    label.trim() || `Corte ${new Date().toLocaleDateString('es-CO')}`,
    author.trim() || 'Planeación',
    JSON.stringify(summary),
    JSON.stringify({ plan: bundle.plan, scenarios: bundle.scenarios, days: bundle.days }),
    new Date().toISOString()
  );

  return getPlanBundle(planId);
}

export function restoreSnapshot(planId: string, snapshotId: string): PlanBundle | null {
  const row = db
    .prepare('SELECT payload_json FROM snapshots WHERE id = ? AND plan_id = ?')
    .get(snapshotId, planId) as { payload_json: string } | undefined;
  if (!row) return null;

  const payload = JSON.parse(row.payload_json) as {
    plan: ForecastPlan;
    scenarios: ForecastScenario[];
    days: DailyEntry[];
  };

  const tx = db.transaction(() => {
    updatePlanMeta(planId, payload.plan);
    db.prepare('DELETE FROM daily_entries WHERE plan_id = ?').run(planId);
    const insDay = db.prepare(`
      INSERT INTO daily_entries (
        id, plan_id, day_num, day_name, is_working_day,
        inbound_pcs, b2b_pcs, b2c_pcs, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const d of payload.days) {
      insDay.run(
        `${planId}-d${d.dayNum}`,
        planId,
        d.dayNum,
        d.dayName,
        d.isWorkingDay ? 1 : 0,
        d.inboundPcs,
        d.b2bPcs,
        d.b2cPcs,
        d.notes ?? ''
      );
    }
  });

  tx();
  return getPlanBundle(planId);
}

export function getAnnualProjection(): AnnualProjectionBundle {
  const cfgRow = db.prepare('SELECT * FROM annual_config WHERE id = 1').get() as Record<string, unknown>;
  const rowList = db
    .prepare('SELECT * FROM annual_rows ORDER BY sort_order ASC')
    .all() as Array<Record<string, unknown>>;

  const config: AnnualProjectionConfig = {
    id: Number(cfgRow.id),
    yearLabel: String(cfgRow.year_label),
    baseCapPcs: Number(cfgRow.base_cap_pcs),
    mzzCapPcs: Number(cfgRow.mzz_cap_pcs),
    baseCapCartons: Number(cfgRow.base_cap_cartons),
    mzzCapCartons: Number(cfgRow.mzz_cap_cartons),
    altScenarioPct: Number(cfgRow.alt_scenario_pct),
    updatedAt: String(cfgRow.updated_at),
  };

  const rows: AnnualProjectionRow[] = rowList.map((r) => ({
    id: String(r.id),
    sortOrder: Number(r.sort_order),
    monthName: String(r.month_name),
    sourceLabel: String(r.source_label),
    lossPcs: Number(r.loss_pcs),
    gainPcs: Number(r.gain_pcs),
    lossCartons: Number(r.loss_cartons),
    gainCartons: Number(r.gain_cartons),
    initialStockOverridePcs:
      r.initial_stock_override_pcs === null || r.initial_stock_override_pcs === undefined
        ? null
        : Number(r.initial_stock_override_pcs),
    inboundPcs: Number(r.inbound_pcs),
    outboundPcs: Number(r.outbound_pcs),
    initialStockOverrideCartons:
      r.initial_stock_override_cartons === null || r.initial_stock_override_cartons === undefined
        ? null
        : Number(r.initial_stock_override_cartons),
    inboundCartons: Number(r.inbound_cartons),
    outboundCartons: Number(r.outbound_cartons),
  }));

  return { config, rows };
}

export function updateAnnualConfig(
  patch: Partial<AnnualProjectionConfig>
): AnnualProjectionBundle {
  const current = getAnnualProjection().config;
  const next = {
    ...current,
    ...patch,
    updatedAt: new Date().toISOString(),
  };

  db.prepare(`
    UPDATE annual_config SET
      year_label = ?,
      base_cap_pcs = ?,
      mzz_cap_pcs = ?,
      base_cap_cartons = ?,
      mzz_cap_cartons = ?,
      alt_scenario_pct = ?,
      updated_at = ?
    WHERE id = 1
  `).run(
    next.yearLabel,
    Math.max(1, Math.round(next.baseCapPcs)),
    Math.max(0, Math.round(next.mzzCapPcs)),
    Math.max(1, Math.round(next.baseCapCartons)),
    Math.max(0, Math.round(next.mzzCapCartons)),
    Math.min(100, Math.max(10, Math.round(next.altScenarioPct))),
    next.updatedAt
  );

  return getAnnualProjection();
}

export function updateAnnualRow(
  rowId: string,
  patch: Partial<AnnualProjectionRow>
): AnnualProjectionBundle | null {
  const bundle = getAnnualProjection();
  const curr = bundle.rows.find((r) => r.id === rowId);
  if (!curr) return null;

  const next: AnnualProjectionRow = {
    ...curr,
    ...patch,
  };

  db.prepare(`
    UPDATE annual_rows SET
      loss_pcs = ?,
      gain_pcs = ?,
      loss_cartons = ?,
      gain_cartons = ?,
      initial_stock_override_pcs = ?,
      inbound_pcs = ?,
      outbound_pcs = ?,
      initial_stock_override_cartons = ?,
      inbound_cartons = ?,
      outbound_cartons = ?
    WHERE id = ?
  `).run(
    Math.max(0, Math.round(next.lossPcs)),
    Math.max(0, Math.round(next.gainPcs)),
    Math.max(0, Math.round(next.lossCartons)),
    Math.max(0, Math.round(next.gainCartons)),
    next.initialStockOverridePcs === null ? null : Math.max(0, Math.round(next.initialStockOverridePcs)),
    Math.max(0, Math.round(next.inboundPcs)),
    Math.max(0, Math.round(next.outboundPcs)),
    next.initialStockOverrideCartons === null
      ? null
      : Math.max(0, Math.round(next.initialStockOverrideCartons)),
    Math.max(0, Math.round(next.inboundCartons)),
    Math.max(0, Math.round(next.outboundCartons)),
    rowId
  );

  return getAnnualProjection();
}
