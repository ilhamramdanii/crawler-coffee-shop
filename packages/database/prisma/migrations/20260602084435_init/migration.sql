-- CreateEnum
CREATE TYPE "Status" AS ENUM ('ACTIVE', 'INACTIVE', 'CLOSED');

-- CreateEnum
CREATE TYPE "CrawlStatus" AS ENUM ('PENDING', 'RUNNING', 'DONE', 'FAILED');

-- CreateTable
CREATE TABLE "coffee_shops" (
    "id" TEXT NOT NULL,
    "google_place_id" TEXT,
    "name" TEXT NOT NULL,
    "address" TEXT,
    "district" TEXT,
    "city" TEXT NOT NULL DEFAULT 'Bandung',
    "province" TEXT NOT NULL DEFAULT 'Jawa Barat',
    "latitude" DECIMAL(10,8),
    "longitude" DECIMAL(11,8),
    "rating" DECIMAL(2,1),
    "review_count" INTEGER,
    "phone" TEXT,
    "website" TEXT,
    "google_maps_url" TEXT,
    "opening_hours" JSONB,
    "status" "Status" NOT NULL DEFAULT 'ACTIVE',
    "last_scraped_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "coffee_shops_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "coffee_shop_photos" (
    "id" TEXT NOT NULL,
    "coffee_shop_id" TEXT NOT NULL,
    "photo_url" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "coffee_shop_photos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "coffee_shop_categories" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,

    CONSTRAINT "coffee_shop_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "coffee_shop_category_relations" (
    "coffee_shop_id" TEXT NOT NULL,
    "category_id" TEXT NOT NULL,

    CONSTRAINT "coffee_shop_category_relations_pkey" PRIMARY KEY ("coffee_shop_id","category_id")
);

-- CreateTable
CREATE TABLE "crawler_logs" (
    "id" TEXT NOT NULL,
    "keyword" TEXT NOT NULL,
    "status" "CrawlStatus" NOT NULL DEFAULT 'PENDING',
    "total" INTEGER NOT NULL DEFAULT 0,
    "scraped" INTEGER NOT NULL DEFAULT 0,
    "failed" INTEGER NOT NULL DEFAULT 0,
    "error" TEXT,
    "started_at" TIMESTAMP(3),
    "ended_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "crawler_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "coffee_shops_google_place_id_key" ON "coffee_shops"("google_place_id");

-- CreateIndex
CREATE UNIQUE INDEX "coffee_shop_categories_name_key" ON "coffee_shop_categories"("name");

-- CreateIndex
CREATE UNIQUE INDEX "coffee_shop_categories_slug_key" ON "coffee_shop_categories"("slug");

-- AddForeignKey
ALTER TABLE "coffee_shop_photos" ADD CONSTRAINT "coffee_shop_photos_coffee_shop_id_fkey" FOREIGN KEY ("coffee_shop_id") REFERENCES "coffee_shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "coffee_shop_category_relations" ADD CONSTRAINT "coffee_shop_category_relations_coffee_shop_id_fkey" FOREIGN KEY ("coffee_shop_id") REFERENCES "coffee_shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "coffee_shop_category_relations" ADD CONSTRAINT "coffee_shop_category_relations_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "coffee_shop_categories"("id") ON DELETE CASCADE ON UPDATE CASCADE;
