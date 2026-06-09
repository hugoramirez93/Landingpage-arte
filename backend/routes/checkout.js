const express = require('express');
const { body, validationResult } = require('express-validator');
const Stripe = require('stripe');
const crypto = require('crypto');
const { db } = require('../db');
const { getSession } = require('../middleware/auth');

const APP_NAME = 'ATL';
const router = express.Router();

function getStripe() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key || key.includes('replace_me')) return null;
  return new Stripe(key, { apiVersion: '2024-09-30.acacia' });
}

function generateOrderNumber() {
  const ts = Date.now().toString(36).toUpperCase();
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `${APP_NAME}-${ts}-${rand}`;
}

router.post('/create-session', [
  body('items').isArray({ min: 1 }).withMessage('Cart is empty'),
  body('items.*.id').isInt({ min: 1 }),
  body('items.*.quantity').isInt({ min: 1, max: 99 }),
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  const stripe = getStripe();
  if (!stripe) {
    return res.status(503).json({ error: 'Payments are not configured. Set STRIPE_SECRET_KEY in backend/.env' });
  }

  const { items } = req.body;
  const ids = items.map((i) => i.id);
  const placeholders = ids.map(() => '?').join(',');
  const dbProducts = db.prepare(`SELECT * FROM products WHERE id IN (${placeholders}) AND available = 1`).all(...ids);

  if (dbProducts.length !== ids.length) {
    return res.status(400).json({ error: 'One or more items are no longer available' });
  }

  const lineItems = items.map((item) => {
    const p = dbProducts.find((d) => d.id === item.id);
    if (!p) throw new Error('Product mismatch');
    return {
      price_data: {
        currency: (p.currency || 'eur').toLowerCase(),
        product_data: {
          name: p.name,
          description: p.description ? p.description.slice(0, 300) : undefined,
          images: p.image_url ? [absoluteUrl(req, p.image_url)] : undefined,
        },
        unit_amount: p.price_cents,
      },
      quantity: item.quantity,
    };
  });

  try {
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      payment_method_types: ['card'],
      line_items: lineItems,
      success_url: `${absoluteUrl(req, '/success.html')}?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: absoluteUrl(req, '/cancel.html'),
      shipping_address_collection: { allowed_countries: ['ES', 'FR', 'DE', 'IT', 'PT', 'GB', 'US', 'MX', 'AR'] },
      metadata: {
        items: JSON.stringify(items.map((i) => ({ id: i.id, qty: i.quantity }))),
      },
    });

    // Check for logged-in user
    const sid = req.cookies?.sid;
    const sessionData = getSession(sid);
    const userId = sessionData && !sessionData.admin_id ? sessionData.user_id : null;

    const orderNumber = generateOrderNumber();

    db.prepare(`
      INSERT INTO orders (user_id, order_number, stripe_session_id, total_cents, currency, status, items_json)
      VALUES (?, ?, ?, ?, ?, 'pending', ?)
    `).run(
      userId,
      orderNumber,
      session.id,
      lineItems.reduce((s, li) => s + li.price_data.unit_amount * li.quantity, 0),
      (dbProducts[0].currency || 'eur').toLowerCase(),
      JSON.stringify(items.map((i) => {
        const p = dbProducts.find((d) => d.id === i.id);
        return { id: i.id, name: p?.name, quantity: i.quantity, priceCents: p?.price_cents };
      }))
    );

    res.json({ id: session.id, url: session.url, orderNumber });
  } catch (err) {
    console.error('Stripe error:', err);
    res.status(500).json({ error: 'Could not create checkout session' });
  }
});

router.get('/verify/:sessionId', async (req, res) => {
  const stripe = getStripe();
  if (!stripe) return res.status(503).json({ error: 'Payments not configured' });
  try {
    const session = await stripe.checkout.sessions.retrieve(req.params.sessionId);
    const order = db.prepare('SELECT * FROM orders WHERE stripe_session_id = ?').get(session.id);
    if (order && session.payment_status === 'paid' && order.status !== 'paid') {
      db.prepare(`UPDATE orders SET status = 'paid', customer_email = ? WHERE stripe_session_id = ?`)
        .run(session.customer_details?.email || null, session.id);
    }
    res.json({
      paid: session.payment_status === 'paid',
      email: session.customer_details?.email || null,
      amountTotal: session.amount_total,
      currency: session.currency,
      orderNumber: order?.order_number || null,
    });
  } catch (err) {
    res.status(404).json({ error: 'Session not found' });
  }
});

function absoluteUrl(req, path) {
  const base = process.env.PUBLIC_URL || `${req.protocol}://${req.get('host')}`;
  return new URL(path, base).toString();
}

module.exports = router;
