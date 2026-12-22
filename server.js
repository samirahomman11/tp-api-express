const express = require('express');
const { MongoClient } = require('mongodb');
const { createClient } = require('redis');

const PORT = process.env.PORT || 3000;
const MONGO_URL = process.env.MONGO_URL || 'mongodb://127.0.0.1:27017';
const REDIS_URL = process.env.REDIS_URL || 'redis://127.0.0.1:6379';
const CACHE_TTL = 60; // durée du cache en secondes

const app = express();
const redis = createClient({ url: REDIS_URL });
redis.on('error', (err) => console.error('Redis :', err.message));
const mongo = new MongoClient(MONGO_URL);
let products; // collection MongoDB

// Durée écoulée depuis le début de la requête
const duration = (start) => `${(performance.now() - start).toFixed(2)} ms`;

// Cache pour toutes les URL commençant par /products
app.use('/products', async (req, res, next) => {
  try {
    res.locals.start = performance.now();
    res.locals.key = `cache:${req.originalUrl}`;

    const cached = await redis.get(res.locals.key);
    if (cached) {
      return res.json({ ...JSON.parse(cached), cache: 'HIT', duration: duration(res.locals.start) });
    }
    next();
  } catch (err) {
    next(err);
  }
});

// Ajoute les produits de dummyjson qui n'existent pas encore
app.get('/seed/products', async (req, res, next) => {
  try {
    const response = await fetch('https://dummyjson.com/products?limit=0');
    if (!response.ok) throw new Error(`Erreur dummyjson : ${response.status}`);
    const data = await response.json();

    const result = await products.bulkWrite(
      data.products.map((product) => ({
        updateOne: {
          filter: { id: product.id },
          update: { $setOnInsert: product },
          upsert: true,
        },
      })),
    );

    // Les données ont changé : on vide le cache
    if (result.upsertedCount > 0) {
      const keys = await redis.keys('cache:/products*');
      if (keys.length > 0) await redis.del(keys);
    }

    res.json({ total: data.products.length, ajoutes: result.upsertedCount });
  } catch (err) {
    next(err);
  }
});

// Liste des produits avec pagination
app.get('/products', async (req, res, next) => {
  try {
    const limit = Math.max(parseInt(req.query.limit, 10) || 10, 1);
    const skip = Math.max(parseInt(req.query.skip, 10) || 0, 0);

    const items = await products
      .find({}, { projection: { _id: 0 } })
      .sort({ id: 1 })
      .skip(skip)
      .limit(limit)
      .toArray();
    const total = await products.countDocuments();
    const body = { total, skip, limit, products: items };

    await redis.set(res.locals.key, JSON.stringify(body), { EX: CACHE_TTL });
    res.json({ ...body, cache: 'MISS', duration: duration(res.locals.start) });
  } catch (err) {
    next(err);
  }
});

// Gestion des erreurs
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Erreur serveur' });
});

async function start() {
  await mongo.connect();
  await redis.connect();
  products = mongo.db('shop').collection('products');
  await products.createIndex({ id: 1 }, { unique: true });
  app.listen(PORT, () => console.log(`API sur http://localhost:${PORT}`));
}

start().catch((err) => {
  console.error('Démarrage impossible :', err.message);
  process.exit(1);
});
