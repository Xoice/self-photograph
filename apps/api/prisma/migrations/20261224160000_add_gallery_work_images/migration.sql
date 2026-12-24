-- CreateTable
CREATE TABLE "gallery_work_images" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "work_id" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_featured" BOOLEAN NOT NULL DEFAULT false,
    "in_gallery" BOOLEAN NOT NULL DEFAULT true,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "gallery_work_images_work_id_fkey" FOREIGN KEY ("work_id") REFERENCES "gallery_works" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "gallery_work_images_work_id_sort_order_idx" ON "gallery_work_images"("work_id", "sort_order");
