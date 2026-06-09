const crypto = require('crypto');
const { db } = require('../db');

const SESSION_DAYS = 7;

function createSession(entityId, type) {
  const id = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000).toISOString();
  if (type === 'admin') {
    db.prepare('INSERT INTO sessions (id, admin_id, expires_at) VALUES (?, ?, ?)').run(id, entityId, expiresAt);
  } else {
    db.prepare('INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)').run(id, entityId, expiresAt);
  }
  return { id, expiresAt };
}

function destroySession(id) {
  db.prepare('DELETE FROM sessions WHERE id = ?').run(id);
}

function getSession(id) {
  if (!id) return null;
  const row = db.prepare(`
    SELECT s.id, s.expires_at,
           a.id AS admin_id, a.username,
           u.id AS user_id, u.email, u.name, u.role
    FROM sessions s
    LEFT JOIN admins a ON a.id = s.admin_id
    LEFT JOIN users u ON u.id = s.user_id
    WHERE s.id = ?
  `).get(id);
  if (!row) return null;
  if (new Date(row.expires_at) < new Date()) {
    destroySession(id);
    return null;
  }
  return row;
}

function requireAuth(req, res, next) {
  const sid = req.cookies?.sid;
  const session = getSession(sid);
  if (!session) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  if (session.admin_id) {
    req.user = { id: session.admin_id, username: session.username, role: 'admin' };
  } else {
    req.user = { id: session.user_id, email: session.email, name: session.name, role: session.role };
  }
  next();
}

function requireAdmin(req, res, next) {
  const sid = req.cookies?.sid;
  const session = getSession(sid);
  if (!session || !session.admin_id) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  req.user = { id: session.admin_id, username: session.username, role: 'admin' };
  next();
}

module.exports = { createSession, destroySession, getSession, requireAuth, requireAdmin };
