import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { createDb } from '../../src/db.js';

let app, db;

beforeAll(() => {
  db = createDb(':memory:');
  app = createApp(db);
});

afterAll(() => {
  db.close();
});

describe('采购订单管理 CRUD + 状态机', () => {
  let createdId;

  // TC-PO-001
  it('should create order with valid input', async () => {
    const res = await request(app)
      .post('/api/purchase-orders')
      .send({
        supplier: '供应商A',
        items: [
          { name: '物料1', spec: '型号X', qty: 10, unitPrice: 100 },
          { name: '物料2', spec: '型号Y', qty: 5, unitPrice: 200 },
        ],
      });

    expect(res.status).toBe(201);
    expect(res.body.id).toMatch(/^PO-\d{8}-\d{4}$/);
    expect(res.body.status).toBe('draft');
    expect(res.body.total_amount).toBe(2000); // 10*100 + 5*200
    expect(res.body.items).toHaveLength(2);
    createdId = res.body.id;
  });

  // TC-PO-002
  it('should reject empty items', async () => {
    const res = await request(app)
      .post('/api/purchase-orders')
      .send({ supplier: '供应商A', items: [] });

    expect(res.status).toBe(400);
    expect(res.body.error).toContain('items');
  });

  // TC-PO-003
  it('should get order by id', async () => {
    const res = await request(app).get(`/api/purchase-orders/${createdId}`);

    expect(res.status).toBe(200);
    expect(res.body.id).toBe(createdId);
    expect(res.body.supplier).toBe('供应商A');
    expect(res.body.items).toHaveLength(2);
  });

  // TC-PO-004
  it('should list with pagination and filter', async () => {
    const res = await request(app).get('/api/purchase-orders?status=draft&page=1&pageSize=5');

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(typeof res.body.total).toBe('number');
    expect(res.body.page).toBe(1);
  });

  // TC-PO-005
  it('should update draft order', async () => {
    const res = await request(app)
      .put(`/api/purchase-orders/${createdId}`)
      .send({
        supplier: '新供应商',
        items: [{ name: '新物料', spec: '新型号', qty: 3, unitPrice: 500 }],
      });

    expect(res.status).toBe(200);
    expect(res.body.supplier).toBe('新供应商');
    expect(res.body.total_amount).toBe(1500); // 3*500
    expect(res.body.items).toHaveLength(1);
  });

  // TC-PO-009 (先测状态流转,因为后面要测非 draft 的拒绝)
  it('should transition draft→submitted→approved', async () => {
    // 先创一个新订单走完状态流转
    const createRes = await request(app)
      .post('/api/purchase-orders')
      .send({ supplier: '状态测试', items: [{ name: 'x', qty: 1, unitPrice: 1 }] });
    const statusOrderId = createRes.body.id;

    // draft → submitted
    const r1 = await request(app)
      .patch(`/api/purchase-orders/${statusOrderId}/status`)
      .send({ action: 'submit' });
    expect(r1.status).toBe(200);
    expect(r1.body.status).toBe('submitted');

    // submitted → approved
    const r2 = await request(app)
      .patch(`/api/purchase-orders/${statusOrderId}/status`)
      .send({ action: 'approve' });
    expect(r2.status).toBe(200);
    expect(r2.body.status).toBe('approved');
  });

  // TC-PO-010
  it('should reject illegal transition', async () => {
    // 创建一个 draft 订单,直接尝试 approve
    const createRes = await request(app)
      .post('/api/purchase-orders')
      .send({ supplier: '非法测试', items: [{ name: 'y', qty: 1, unitPrice: 1 }] });

    const res = await request(app)
      .patch(`/api/purchase-orders/${createRes.body.id}/status`)
      .send({ action: 'approve' });
    expect(res.status).toBe(409);
  });

  // TC-PO-006 (需要一个 submitted 订单)
  it('should reject update on non-draft', async () => {
    // 创建 + submit
    const createRes = await request(app)
      .post('/api/purchase-orders')
      .send({ supplier: '更新拒绝测试', items: [{ name: 'z', qty: 1, unitPrice: 1 }] });
    await request(app)
      .patch(`/api/purchase-orders/${createRes.body.id}/status`)
      .send({ action: 'submit' });

    const res = await request(app)
      .put(`/api/purchase-orders/${createRes.body.id}`)
      .send({ supplier: '新供应商' });
    expect(res.status).toBe(409);
  });

  // TC-PO-007
  it('should soft delete draft order', async () => {
    // 创建一个用于删除
    const createRes = await request(app)
      .post('/api/purchase-orders')
      .send({ supplier: '删除测试', items: [{ name: 'del', qty: 1, unitPrice: 1 }] });
    const delId = createRes.body.id;

    const res = await request(app).delete(`/api/purchase-orders/${delId}`);
    expect(res.status).toBe(204);

    // 之后查不到
    const getRes = await request(app).get(`/api/purchase-orders/${delId}`);
    expect(getRes.status).toBe(404);
  });

  // TC-PO-008
  it('should reject delete on non-draft', async () => {
    const createRes = await request(app)
      .post('/api/purchase-orders')
      .send({ supplier: '删除拒绝', items: [{ name: 'nd', qty: 1, unitPrice: 1 }] });
    await request(app)
      .patch(`/api/purchase-orders/${createRes.body.id}/status`)
      .send({ action: 'submit' });

    const res = await request(app).delete(`/api/purchase-orders/${createRes.body.id}`);
    expect(res.status).toBe(409);
  });
});
