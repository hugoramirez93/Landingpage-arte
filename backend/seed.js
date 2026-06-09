require('dotenv').config();
const { db, init } = require('./db');
init();

const SAMPLE = [
  {
    name: 'Atardecer en la Provenza',
    description: 'Acrílico sobre lienzo, 80×100 cm. Una explosión de dorados y lavandas que captura la luz del final del día en el sur de Francia. Firmado por el artista.',
    price: 1450.0,
    image_url: 'https://images.unsplash.com/photo-1541961017774-22349e4a1262?w=1200&q=80&auto=format&fit=crop',
    featured: 1,
  },
  {
    name: 'Figura en azul cobalto',
    description: 'Óleo sobre tabla, 60×80 cm. Estudio minimalista de la figura humana, con paleta reducida y atención al gesto. Marco de madera natural incluido.',
    price: 980.0,
    image_url: 'https://images.unsplash.com/photo-1577083552431-6e5fd01988ec?w=1200&q=80&auto=format&fit=crop',
    featured: 1,
  },
  {
    name: 'Jardín silencioso',
    description: 'Técnica mixta sobre papel, 50×70 cm. Capas translúcidas que evocan un jardín visto a través de la niebla. Edición única.',
    price: 620.0,
    image_url: 'https://images.unsplash.com/photo-1578321272176-b7bbc0679853?w=1200&q=80&auto=format&fit=crop',
    featured: 0,
  },
  {
    name: 'Marea baja',
    description: 'Acrílico y arena sobre lienzo, 100×120 cm. Obra costera con materiales naturales recogidos en la playa. Lista para colgar.',
    price: 1890.0,
    image_url: 'https://images.unsplash.com/photo-1579783902614-a3fb3927b6a5?w=1200&q=80&auto=format&fit=crop',
    featured: 0,
  },
  {
    name: 'Bodegón con limones',
    description: 'Óleo sobre lienzo, 40×50 cm. Homenaje contemporáneo a la tradición del bodegón mediterráneo. Marco dorado opcional.',
    price: 540.0,
    image_url: 'https://images.unsplash.com/photo-1490750967868-88aa4486c946?w=1200&q=80&auto=format&fit=crop',
    featured: 0,
  },
  {
    name: 'Niebla urbana',
    description: 'Acrílico sobre lienzo, 90×90 cm. Atmósferas grises y reflejos amarillos de una ciudad al amanecer. Pieza firmada.',
    price: 1240.0,
    image_url: 'https://images.unsplash.com/photo-1531913764164-f85c52e6e654?w=1200&q=80&auto=format&fit=crop',
    featured: 0,
  },
];

const count = db.prepare('SELECT COUNT(*) AS n FROM products').get().n;
if (count === 0) {
  const insert = db.prepare(`
    INSERT INTO products (name, description, price_cents, currency, image_url, available, featured)
    VALUES (@name, @description, @price_cents, 'eur', @image_url, 1, @featured)
  `);
  const txn = db.transaction((rows) => rows.forEach((r) => insert.run({
    ...r,
    price_cents: Math.round(r.price * 100),
  })));
  txn(SAMPLE);
  console.log(`[seed] Inserted ${SAMPLE.length} sample paintings.`);
} else {
  console.log(`[seed] Database already has ${count} products. Skipping.`);
}
