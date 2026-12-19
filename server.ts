import express from 'express';
import fs from 'fs';
import path from 'path';
import {
  createPlan,
  deletePlan,
  deleteScenario,
  getAllPlansSummaries,
  getAnnualProjection,
  getPlanBundle,
  getSettings,
  initDatabase,
  listPlans,
  restoreSnapshot,
  saveSnapshot,
  updateAnnualConfig,
  updateAnnualRow,
  updateDailyEntries,
  updatePlanMeta,
  updateSettings,
  upsertScenario,
} from './server/db.ts';

async function startServer() {
  initDatabase();

  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '5mb' }));

  // Health & settings
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, database: 'sqlite' });
  });

  app.get('/api/settings', (_req, res) => {
    res.json(getSettings());
  });

  app.put('/api/settings', (req, res) => {
    try {
      const updated = updateSettings(req.body ?? {});
      res.json(updated);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid settings payload' });
    }
  });

  // Plans CRUD & Month-by-Month Summary
  app.get('/api/plans', (_req, res) => {
    res.json(listPlans());
  });

  app.get('/api/plans-summary', (_req, res) => {
    res.json(getAllPlansSummaries());
  });

  app.post('/api/plans', (req, res) => {
    try {
      const { name, monthLabel, year, monthIndex, initialStockPcs, copyFromPlanId } = req.body ?? {};
      if (!name || !monthLabel || !year || !monthIndex) {
        return res.status(400).json({ error: 'Missing required plan fields' });
      }
      const created = createPlan({
        name: String(name),
        monthLabel: String(monthLabel),
        year: Number(year),
        monthIndex: Number(monthIndex),
        initialStockPcs: Number(initialStockPcs ?? 2000000),
        copyFromPlanId: copyFromPlanId ? String(copyFromPlanId) : undefined,
      });
      res.status(201).json(created);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to create plan' });
    }
  });

  app.get('/api/plans/:id', (req, res) => {
    const bundle = getPlanBundle(req.params.id);
    if (!bundle) return res.status(404).json({ error: 'Plan not found' });
    res.json(bundle);
  });

  app.put('/api/plans/:id', (req, res) => {
    const updated = updatePlanMeta(req.params.id, req.body ?? {});
    if (!updated) return res.status(404).json({ error: 'Plan not found' });
    res.json(updated);
  });

  app.delete('/api/plans/:id', (req, res) => {
    const deleted = deletePlan(req.params.id);
    if (!deleted) return res.status(400).json({ error: 'Cannot delete the only remaining plan' });
    res.json({ deleted: true });
  });

  // Daily entries batch/single update
  app.put('/api/plans/:id/days', (req, res) => {
    const entries = Array.isArray(req.body?.entries) ? req.body.entries : [];
    const updated = updateDailyEntries(req.params.id, entries);
    if (!updated) return res.status(404).json({ error: 'Plan not found' });
    res.json(updated);
  });

  // Scenarios CRUD
  app.post('/api/plans/:id/scenarios', (req, res) => {
    const updated = upsertScenario(req.params.id, req.body ?? {});
    if (!updated) return res.status(404).json({ error: 'Plan not found' });
    res.json(updated);
  });

  app.put('/api/plans/:id/scenarios/:scenarioId', (req, res) => {
    const updated = upsertScenario(req.params.id, { ...(req.body ?? {}), id: req.params.scenarioId });
    if (!updated) return res.status(404).json({ error: 'Plan not found' });
    res.json(updated);
  });

  app.delete('/api/plans/:id/scenarios/:scenarioId', (req, res) => {
    const updated = deleteScenario(req.params.id, req.params.scenarioId);
    if (!updated) return res.status(404).json({ error: 'Plan not found' });
    res.json(updated);
  });

  // Snapshots (Version history)
  app.post('/api/plans/:id/snapshots', (req, res) => {
    const { label, author, summary } = req.body ?? {};
    const updated = saveSnapshot(req.params.id, String(label ?? ''), String(author ?? 'Planeación'), summary);
    if (!updated) return res.status(404).json({ error: 'Plan not found' });
    res.status(201).json(updated);
  });

  app.post('/api/plans/:id/snapshots/:snapshotId/restore', (req, res) => {
    const restored = restoreSnapshot(req.params.id, req.params.snapshotId);
    if (!restored) return res.status(404).json({ error: 'Snapshot not found' });
    res.json(restored);
  });

  // Annual Projection 2026 API
  app.get('/api/annual', (_req, res) => {
    res.json(getAnnualProjection());
  });

  app.put('/api/annual/config', (req, res) => {
    try {
      res.json(updateAnnualConfig(req.body ?? {}));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid annual config' });
    }
  });

  app.put('/api/annual/rows/:id', (req, res) => {
    const updated = updateAnnualRow(req.params.id, req.body ?? {});
    if (!updated) return res.status(404).json({ error: 'Annual row not found' });
    res.json(updated);
  });

  // Serve public assets explicitly so favicon and uploaded logos always resolve
  const publicDir = path.resolve(process.cwd(), 'public');
  if (fs.existsSync(publicDir)) {
    app.use(express.static(publicDir));
  }

  // Vite dev middleware or static dist serving
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(path.resolve(process.cwd(), 'dist'));
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`KN Capacity Forecast server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
