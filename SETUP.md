# Coffee Platform — Setup

## 1. Install dependencies

```bash
npm install
```

## 2. Jalankan Docker (PostgreSQL + Redis)

```bash
docker compose -f infra/docker/docker-compose.yml up -d
```

## 3. Enable PostgreSQL extensions

```bash
docker exec -it coffee_postgres psql -U coffee -d coffee_platform -f /dev/stdin << 'EOF'
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS fuzzystrmatch;
EOF
```

## 4. Generate Prisma client + migrate

```bash
cd packages/database
npx prisma migrate dev --name init
npx prisma db seed
```

## 5. Jalankan API

```bash
cd apps/api
npm run dev
```

## 6. Jalankan Crawler (terminal baru)

```bash
cd apps/crawler
npm run dev
```

## 7. Install Playwright browser

```bash
cd apps/crawler
npx playwright install chromium
```

---

## Endpoints

```
GET /api/coffee-shops               → list semua, pagination
GET /api/coffee-shops/:id           → detail
GET /api/coffee-shops/search?q=wifi → search by nama/alamat
GET /api/coffee-shops/nearby?lat=...&lng=...&radius=1000 → terdekat
```

## Trigger crawl manual

Crawler jalan otomatis jam 02:00. Untuk test manual, panggil langsung dari NestJS console atau tambah endpoint trigger.
