require('dotenv').config();

const path = require('path');
const express = require('express');
const cookieParser = require('cookie-parser');
const cors = require('cors');

const { init } = require('./db');
init();

const productsRouter = require('./routes/products');
const authRouter = require('./routes/auth');
const uploadRouter = require('./routes/upload');
const checkoutRouter = require('./routes/checkout');
const ordersRouter = require('./routes/orders');

const app = express();
const PORT = Number(process.env.PORT) || 4242;

app.disable('x-powered-by');
app.use(cors({ origin: true, credentials: false }));
app.use(cookieParser());
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

app.use('/uploads', express.static(path.join(__dirname, 'uploads'), {
  maxAge: '7d',
  setHeaders: (res) => res.setHeader('Cache-Control', 'public, max-age=604800, immutable'),
}));

app.use('/api/products', productsRouter);
app.use('/api/auth', authRouter);
app.use('/api/upload', uploadRouter);
app.use('/api/checkout', checkoutRouter);
app.use('/api/orders', ordersRouter);

app.get('/api/health', (_req, res) => res.json({ ok: true, env: process.env.NODE_ENV || 'development' }));

const PUBLIC_DIR = path.join(__dirname, '..');
app.use(express.static(PUBLIC_DIR, { extensions: ['html'] }));

app.use((req, res, next) => {
  if (req.path.startsWith('/api/') || req.path.startsWith('/uploads/')) {
    return res.status(404).json({ error: 'Not found' });
  }
  next();
});

app.use((err, _req, res, _next) => {
  console.error('[error]', err);
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`\n  ✦  Art Gallery server running`);
  console.log(`     → http://localhost:${PORT}`);
  console.log(`     Admin: http://localhost:${PORT}/admin/login.html\n`);
});

module.exports = app;
