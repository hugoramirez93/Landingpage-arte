const express = require('express');
const { db } = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

router.get('/', requireAuth, (req, res) => {
  if (req.user.role === 'admin') {
    const orders = db.prepare('SELECT * FROM orders ORDER BY created_at DESC').all();
    return res.json(orders.map(formatOrder));
  }

  const orders = db.prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC').all(req.user.id);
  res.json(orders.map(formatOrder));
});

router.get('/:id', requireAuth, (req, res) => {
  const order = db.prepare('SELECT * FROM orders WHERE id = ? OR stripe_session_id = ?').get(req.params.id, req.params.id);
  if (!order) return res.status(404).json({ error: 'Order not found' });
  if (req.user.role !== 'admin' && order.user_id !== req.user.id) {
    return res.status(403).json({ error: 'Forbidden' });
  }
  res.json(formatOrder(order));
});

function formatOrder(row) {
  return {
    id: row.id,
    orderNumber: row.order_number,
    stripeSessionId: row.stripe_session_id,
    customerEmail: row.customer_email,
    totalCents: row.total_cents,
    currency: row.currency.toUpperCase(),
    status: row.status,
    items: JSON.parse(row.items_json || '[]'),
    createdAt: row.created_at,
  };
}

module.exports = router;
