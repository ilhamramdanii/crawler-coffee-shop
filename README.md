# crawler-coffee-shop

Platform agregator / direktori coffee shop (default kota Bandung). Data dikumpulkan otomatis dari Google Maps memakai crawler Playwright, disimpan ke PostgreSQL, lalu disajikan lewat REST API NestJS.

## Arsitektur

```
coffee-platform/
├── apps/
│   ├── api/                  # REST API (NestJS, port 3000, prefix /api)
│   └── crawler/              # Crawler Google Maps (NestJS + Playwright + Bull + Redis, port 3001)
├── packages/
│   ├── database/             # Prisma schema, migration, seed
│   └── common/               # Shared code
├── infra/docker/             # docker-compose.yml (Postgres + Redis)
└── turbo.json                # Turborepo pipeline
```

| Service | Tech | Fungsi |
|---|---|---|
| `api` | NestJS, Prisma, class-validator | List, detail, search (`pg_trgm`), nearby (lat/lng) |
| `crawler` | NestJS, Playwright Chromium, Bull queue, node-schedule | Scraping terjadwal jam 02:00 setiap hari |
| `database` | PostgreSQL 16, Prisma 5 | Model `CoffeeShop`, `Photo`, `Category`, `CrawlerLog` |
| `infra` | Docker, Redis 7 | Postgres `:5432`, Redis `:6379` |

## Prasyarat

- Node.js >= 20 (repo memakai npm 11, `packageManager: npm@11.12.1`)
- npm
- Docker + Docker Compose (untuk Postgres & Redis)
- Koneksi internet (crawler membuka Google Maps)

Cek versi:

```bash
node -v
npm -v
docker -v
```

## 1. Clone & Install

```bash
git clone https://github.com/ilhamramdanii/crawler-coffee-shop.git
cd crawler-coffee-shop   # / coffee-platform
npm install
```

## 2. Jalankan Postgres + Redis

```bash
docker compose -f infra/docker/docker-compose.yml up -d
docker ps  # pastikan coffee_postgres & coffee_redis running
```

Isi `infra/docker/docker-compose.yml`:

- Postgres: user `coffee` / password `coffee123` / db `coffee_platform`, port `5432`
- Redis: port `6379`

## 3. Konfigurasi Environment

Buat file `.env` di root, `apps/api/`, dan `packages/database/` (sudah di-`.gitignore`, tidak ikut ke-commit):

```env
DATABASE_URL="postgresql://coffee:coffee123@localhost:5432/coffee_platform"
REDIS_HOST=localhost
REDIS_PORT=6379
NODE_ENV=development
```

> Sesuaikan `DATABASE_URL` jika user/password Postgres lokal kamu berbeda.

## 4. Enable Extension Postgres

Dibutuhkan untuk fitur search fuzzy:

```bash
docker exec -it coffee_postgres psql -U coffee -d coffee_platform -c "CREATE EXTENSION IF NOT EXISTS pg_trgm; CREATE EXTENSION IF NOT EXISTS fuzzystrmatch;"
```

## 5. Migrate + Seed Database

```bash
cd packages/database
npx prisma generate
npx prisma migrate dev --name init
npx prisma db seed
```

Seed mengisi tabel `Category`: work-friendly, outdoor, pet-friendly, smoking-area, meeting-room, 24-hours, live-music, free-wifi.

Opsional — lihat data via GUI:

```bash
npm run db:studio
# dari root: npx prisma studio --schema packages/database/prisma/schema.prisma
```

## 6. Install Browser Playwright (untuk crawler)

```bash
cd apps/crawler
npx playwright install chromium
```

## 7. Menjalankan Aplikasi

### Opsi A — semua sekaligus (Turborepo)

Dari root:

```bash
npm run dev
```

### Opsi B — terpisah (2 terminal, disarankan)

Terminal 1 — API:

```bash
cd apps/api
npm run dev
# API running on http://localhost:3000/api
```

Terminal 2 — Crawler:

```bash
cd apps/crawler
npm run dev
# Crawler service running on port 3001
```

Build production:

```bash
npm run build
cd apps/api && npm start
cd apps/crawler && npm start
```

## 8. Endpoint API

Base URL: `http://localhost:3000/api`

| Method | Endpoint | Contoh |
|---|---|---|
| GET | `/coffee-shops` | `curl "http://localhost:3000/api/coffee-shops?page=1&limit=20"` |
| GET | `/coffee-shops/:id` | `curl "http://localhost:3000/api/coffee-shops/<uuid>"` |
| GET | `/coffee-shops/search?q=` | `curl "http://localhost:3000/api/coffee-shops/search?q=wifi&page=1&limit=20"` |
| GET | `/coffee-shops/nearby?lat=&lng=&radius=` | `curl "http://localhost:3000/api/coffee-shops/nearby?lat=-6.9175&lng=107.6191&radius=1000"` |

- `nearby`: `lat`/`lng` decimal degree, `radius` dalam meter (default `1000`).
- Semua list memakai pagination `page` (default `1`) & `limit` (default `20`).

## 9. Crawler

- Terjadwal otomatis tiap jam `02:00` (`@Cron('0 2 * * *')` di `apps/crawler/src/search/search.scheduler.ts`).
- Queue memakai Bull + Redis (`SearchModule`, `DetailModule`).
- Log tiap crawl tersimpan di tabel `crawler_logs` (`keyword`, `status: PENDING/RUNNING/DONE/FAILED`, `total/scraped/failed`).
- Untuk test manual: panggil service `SearchService.crawlAllKeywords()` dari NestJS console atau tambahkan endpoint trigger sementara di `search.controller.ts`.

## Script Penting

| Lokasi | Perintah | Fungsi |
|---|---|---|
| root | `npm run dev` / `npm run build` | Turbo run semua apps |
| root | `npm run db:studio` | Buka Prisma Studio |
| `packages/database` | `npx prisma migrate dev` | Migrasi DB |
| `packages/database` | `npx prisma db seed` | Seed kategori |
| `apps/crawler` | `npx playwright install chromium` | Install browser crawler |

## Troubleshooting

- `P1001 Can't reach database`: pastikan `docker compose up -d` jalan dan `DATABASE_URL` benar.
- `extension pg_trgm does not exist`: ulangi langkah 4 (enable extension).
- Crawler gagal buka browser: ulangi `npx playwright install chromium`, pastikan RAM cukup.
- `Bull queue ECONNREFUSED 6379`: pastikan container `coffee_redis` running dan `REDIS_HOST/PORT` benar.
- Port bentrok (`3000/3001/5432/6379` dipakai): hentikan proses lama atau ubah port di `main.ts` / `docker-compose.yml`.
