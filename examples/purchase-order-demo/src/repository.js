/**
 * 采购订单数据层 (better-sqlite3 同步 API)
 */

// 生成订单号: PO-YYYYMMDD-NNNN
let counter = 0;
export function generateOrderId() {
  counter++;
  const d = new Date();
  const date = d.toISOString().slice(0, 10).replace(/-/g, '');
  const seq = String(counter).padStart(4, '0');
  return `PO-${date}-${seq}`;
}

// 合法状态转换
const STATE_MACHINE = {
  draft: ['submitted'],
  submitted: ['approved', 'rejected'],
  approved: [],
  rejected: [],
};

export function isValidTransition(currentStatus, action) {
  const actionToTarget = {
    submit: 'submitted',
    approve: 'approved',
    reject: 'rejected',
  };
  const target = actionToTarget[action];
  if (!target) return { valid: false, target: null };
  const allowed = STATE_MACHINE[currentStatus] || [];
  return { valid: allowed.includes(target), target };
}

export function calcTotalAmount(items) {
  return items.reduce((sum, item) => sum + item.qty * item.unitPrice, 0);
}

export class OrderRepository {
  constructor(db) {
    this.db = db;
    this._insertOrder = db.prepare(
      `INSERT INTO purchase_orders (id, supplier, total_amount, status, note) VALUES (?, ?, ?, 'draft', ?)`
    );
    this._insertItem = db.prepare(
      `INSERT INTO order_items (order_id, name, spec, qty, unit_price) VALUES (?, ?, ?, ?, ?)`
    );
    this._findById = db.prepare(
      `SELECT * FROM purchase_orders WHERE id = ? AND deleted_at IS NULL`
    );
    this._findItems = db.prepare(
      `SELECT * FROM order_items WHERE order_id = ?`
    );
    this._updateOrder = db.prepare(
      `UPDATE purchase_orders SET supplier = ?, total_amount = ?, note = ?, updated_at = datetime('now') WHERE id = ? AND deleted_at IS NULL`
    );
    this._deleteItems = db.prepare(
      `DELETE FROM order_items WHERE order_id = ?`
    );
    this._softDelete = db.prepare(
      `UPDATE purchase_orders SET deleted_at = datetime('now') WHERE id = ?`
    );
    this._updateStatus = db.prepare(
      `UPDATE purchase_orders SET status = ?, updated_at = datetime('now') WHERE id = ?`
    );
  }

  create(supplier, items, note) {
    const id = generateOrderId();
    const totalAmount = calcTotalAmount(items);
    this._insertOrder.run(id, supplier, totalAmount, note || null);
    for (const item of items) {
      this._insertItem.run(id, item.name, item.spec || null, item.qty, item.unitPrice);
    }
    return this.findById(id);
  }

  findById(id) {
    const order = this._findById.get(id);
    if (!order) return null;
    const items = this._findItems.all(id);
    return { ...order, items };
  }

  findAll({ status, page = 1, pageSize = 20 } = {}) {
    let where = 'deleted_at IS NULL';
    const params = [];
    if (status) {
      where += ' AND status = ?';
      params.push(status);
    }
    const countRow = this.db.prepare(`SELECT COUNT(*) as total FROM purchase_orders WHERE ${where}`).get(...params);
    const total = countRow.total;
    const offset = (page - 1) * pageSize;
    const data = this.db.prepare(
      `SELECT * FROM purchase_orders WHERE ${where} ORDER BY created_at DESC LIMIT ? OFFSET ?`
    ).all(...params, pageSize, offset);
    return { data, total, page, pageSize };
  }

  update(id, { supplier, items, note }) {
    const order = this._findById.get(id);
    if (!order) return null;
    if (order.status !== 'draft') return { conflict: true };

    const newSupplier = supplier ?? order.supplier;
    const newNote = note !== undefined ? note : order.note;
    let totalAmount = order.total_amount;

    if (items) {
      totalAmount = calcTotalAmount(items);
      this._deleteItems.run(id);
      for (const item of items) {
        this._insertItem.run(id, item.name, item.spec || null, item.qty, item.unitPrice);
      }
    }

    this._updateOrder.run(newSupplier, totalAmount, newNote, id);
    return this.findById(id);
  }

  softDelete(id) {
    const order = this._findById.get(id);
    if (!order) return null;
    if (order.status !== 'draft') return { conflict: true };
    this._softDelete.run(id);
    return { deleted: true };
  }

  updateStatus(id, action) {
    const order = this._findById.get(id);
    if (!order) return null;
    const { valid, target } = isValidTransition(order.status, action);
    if (!valid) return { conflict: true };
    this._updateStatus.run(target, id);
    return this.findById(id);
  }
}
