const express = require('express');
const { body, validationResult } = require('express-validator');
const { db } = require('../db');
const { requireAdmin } = require('../middleware/auth');

const router = express.Router();

function rowToProduct(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    price: row.price_cents / 100,
    priceCents: row.price_cents,
    currency: (row.currency || 'eur').toUpperCase(),
    imageUrl: row.image_url,
    available: !!row.available,
    featured: !!row.featured,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

router.get('/', (req, res) => {
  const onlyAvailable = req.query.all !== '1';
  const rows = onlyAvailable
    ? db.prepare('SELECT * FROM products WHERE available = 1 ORDER BY featured DESC, created_at DESC').all()
    : db.prepare('SELECT * FROM products ORDER BY featured DESC, created_at DESC').all();
  res.json(rows.map(rowToProduct));
});

router.get('/:id', (req, res) => {
  const row = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Not found' });
  res.json(rowToProduct(row));
});

const validate = [
  body('name').isString().trim().isLength({ min: 1, max: 200 }).withMessage('Name is required (max 200 chars)'),
  body('description').optional({ checkFalsy: true }).isString().isLength({ max: 5000 }),
  body('price').custom((v) => {
    const n = Number(v);
    if (!Number.isFinite(n) || n < 0) throw new Error('Price must be a positive number');
    return true;
  }),
  body('currency').optional().isString().isLength({ min: 2, max: 8 }),
  body('imageUrl').optional({ checkFalsy: true }).isString().isLength({ max: 1000 }),
  body('available').optional().customSanitizer(v => v === 'on' || v === true || v === '1' || v === 1 || v === 'true'),
  body('featured').optional().customSanitizer(v => v === 'on' || v === true || v === '1' || v === 1 || v === 'true'),
];

router.post('/', requireAdmin, validate, (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
  const { name, description = '', price, currency = 'eur', imageUrl = '', available = true, featured = false } = req.body;
  const cents = Math.round(Number(price) * 100);
  const result = db.prepare(`
    INSERT INTO products (name, description, price_cents, currency, image_url, available, featured)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(name, description, cents, currency.toLowerCase(), imageUrl, available ? 1 : 0, featured ? 1 : 0);
  const row = db.prepare('SELECT * FROM products WHERE id = ?').get(result.lastInsertRowid);
  res.status(201).json(rowToProduct(row));
});

router.put('/:id', requireAdmin, validate, (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
  const existing = db.prepare('SELECT id FROM products WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Not found' });
  const { name, description = '', price, currency = 'eur', imageUrl = '', available = true, featured = false } = req.body;
  const cents = Math.round(Number(price) * 100);
  db.prepare(`
    UPDATE products
    SET name = ?, description = ?, price_cents = ?, currency = ?, image_url = ?,
        available = ?, featured = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(name, description, cents, currency.toLowerCase(), imageUrl, available ? 1 : 0, featured ? 1 : 0, req.params.id);
  const row = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id);
  res.json(rowToProduct(row));
});

router.patch('/:id', requireAdmin, [
  body('available').optional().isBoolean(),
  body('featured').optional().isBoolean(),
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
  const existing = db.prepare('SELECT id FROM products WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Not found' });
  const fields = [];
  const values = [];
  if (typeof req.body.available === 'boolean') {
    fields.push('available = ?');
    values.push(req.body.available ? 1 : 0);
  }
  if (typeof req.body.featured === 'boolean') {
    fields.push('featured = ?');
    values.push(req.body.featured ? 1 : 0);
  }
  if (!fields.length) return res.status(400).json({ error: 'No valid fields to update' });
  fields.push("updated_at = datetime('now')");
  values.push(req.params.id);
  db.prepare(`UPDATE products SET ${fields.join(', ')} WHERE id = ?`).run(...values);
  const row = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id);
  res.json(rowToProduct(row));
});

router.delete('/:id', requireAdmin, (req, res) => {
  const result = db.prepare('DELETE FROM products WHERE id = ?').run(req.params.id);
  if (!result.changes) return res.status(404).json({ error: 'Not found' });
  res.status(204).end();
});

module.exports = router;
