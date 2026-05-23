import express from 'express';
import { OrderRepository } from './repository.js';

export function createApp(db) {
  const app = express();
  app.use(express.json());
  const repo = new OrderRepository(db);

   

  // POST /api/purchase-orders
  app.post('/api/purchase-orders', (req, res) => {
    const { supplier, items, note } = req.body;
    if (!supplier) return res.status(400).json({ error: 'supplier is required' });
    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'items must be a non-empty array' });
    }
    for (const item of items) {
      if (!item.name || !item.qty || item.qty <= 0 || !item.unitPrice || item.unitPrice <= 0) {
        return res.status(400).json({ error: 'each item must have name, qty > 0, unitPrice > 0' });
      }
    }
    const order = repo.create(supplier, items, note);
    res.status(201).json(order);
  });

  // GET /api/purchase-orders/:id
  app.get('/api/purchase-orders/:id', (req, res) => {
    const order = repo.findById(req.params.id);
    if (!order) return res.status(404).json({ error: 'not found' });
    res.json(order);
  });

  // GET /api/purchase-orders
  app.get('/api/purchase-orders', (req, res) => {
    const { status, page, pageSize } = req.query;
    const result = repo.findAll({
      status: status || undefined,
      page: page ? parseInt(page) : 1,
      pageSize: pageSize ? parseInt(pageSize) : 20,
    });
    res.json(result);
  });

  // PUT /api/purchase-orders/:id
  app.put('/api/purchase-orders/:id', (req, res) => {
    const { supplier, items, note } = req.body;
    const result = repo.update(req.params.id, { supplier, items, note });
    if (!result) return res.status(404).json({ error: 'not found' });
    if (result.conflict) return res.status(409).json({ error: 'only draft orders can be updated' });
    res.json(result);
  });

  // DELETE /api/purchase-orders/:id
  app.delete('/api/purchase-orders/:id', (req, res) => {
    const result = repo.softDelete(req.params.id);
    if (!result) return res.status(404).json({ error: 'not found' });
    if (result.conflict) return res.status(409).json({ error: 'only draft orders can be deleted' });
    res.status(204).send();
  });

  // PATCH /api/purchase-orders/:id/status
  app.patch('/api/purchase-orders/:id/status', (req, res) => {
    const { action } = req.body;
    if (!action) return res.status(400).json({ error: 'action is required' });
    const result = repo.updateStatus(req.params.id, action);
    if (!result) return res.status(404).json({ error: 'not found' });
    if (result.conflict) return res.status(409).json({ error: 'illegal state transition' });
    res.json(result);
  });

  return app;
}
