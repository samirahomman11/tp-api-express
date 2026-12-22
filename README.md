# API Express avec MongoDB et Redis

API qui importe les produits de dummyjson.com dans MongoDB et les renvoie avec un cache Redis.

## Prérequis

- Node.js 20.19 ou plus récent
- MongoDB sur `mongodb://127.0.0.1:27017`
- Redis sur `redis://127.0.0.1:6379`

Avec Docker :

```bash
docker run -d -p 27017:27017 mongo
docker run -d -p 6379:6379 redis
```

D'autres adresses peuvent être données avec les variables `MONGO_URL` et `REDIS_URL`.

## Installation

```bash
npm install
npm start
```

## Endpoints

| Route | Description |
|---|---|
| `GET /seed/products` | Ajoute les produits de dummyjson qui n'existent pas encore |
| `GET /products?limit=10&skip=0` | Renvoie les produits de MongoDB |

Les réponses de `/products` contiennent deux champs en plus :

- `cache` : `MISS` si la réponse vient de MongoDB, `HIT` si elle vient de Redis
- `duration` : durée de traitement de la requête

Le cache utilise l'URL comme clé et expire après 60 secondes.
