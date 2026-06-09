const express = require('express');
const { body, validationResult } = require('express-validator');
const bcrypt = require('bcryptjs');
const rateLimit = require('express-rate-limit');
const crypto = require('crypto');
const { db } = require('../db');
const { createSession, destroySession, getSession } = require('../middleware/auth');

const router = express.Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many login attempts. Please try again later.' },
});

const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many registration attempts. Please try again later.' },
});

router.post('/register', registerLimiter, [
  body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
  body('name').isString().trim().isLength({ min: 1, max: 100 }).withMessage('Name is required (max 100 characters)'),
  body('password').isString().isLength({ min: 6, max: 200 }).withMessage('Password must be between 6 and 200 characters'),
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  const { email, name, password } = req.body;

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) {
    return res.status(409).json({ error: 'An account with this email already exists' });
  }

  const hash = bcrypt.hashSync(password, 12);
  const result = db.prepare('INSERT INTO users (email, name, password_hash, role) VALUES (?, ?, ?, ?)').run(email, name, hash, 'client');

  const session = createSession(result.lastInsertRowid, 'user');
  res.cookie('sid', session.id, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    expires: new Date(session.expiresAt),
    path: '/',
  });

  res.status(201).json({ ok: true, email, name, role: 'client' });
});

router.post('/login', loginLimiter, [
  body('username').optional().isString().trim().isLength({ min: 1, max: 100 }),
  body('email').optional().isEmail().normalizeEmail(),
  body('password').isString().isLength({ min: 1, max: 200 }),
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  const { username, email, password } = req.body;
  let user = null;

  // Try admin login first
  if (username) {
    user = db.prepare('SELECT * FROM admins WHERE username = ?').get(username);
    if (user && bcrypt.compareSync(password, user.password_hash)) {
      const session = createSession(user.id, 'admin');
      res.cookie('sid', session.id, {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        expires: new Date(session.expiresAt),
        path: '/',
      });
      return res.json({ ok: true, username: user.username, role: 'admin' });
    }
  }

  // Try client login
  if (email) {
    user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    if (user && bcrypt.compareSync(password, user.password_hash)) {
      const session = createSession(user.id, 'user');
      res.cookie('sid', session.id, {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        expires: new Date(session.expiresAt),
        path: '/',
      });
      return res.json({ ok: true, username: user.email, name: user.name, role: 'client' });
    }
  }

  return res.status(401).json({ error: 'Invalid credentials' });
});

router.post('/logout', (req, res) => {
  const sid = req.cookies?.sid;
  if (sid) destroySession(sid);
  res.clearCookie('sid', { path: '/' });
  res.json({ ok: true });
});

router.get('/me', (req, res) => {
  const sid = req.cookies?.sid;
  const session = getSession(sid);
  if (!session) return res.status(401).json({ authenticated: false });
  if (session.admin_id) {
    return res.json({ authenticated: true, username: session.username, role: 'admin' });
  }
  return res.json({ authenticated: true, username: session.email, name: session.name, role: session.role });
});

module.exports = router;
