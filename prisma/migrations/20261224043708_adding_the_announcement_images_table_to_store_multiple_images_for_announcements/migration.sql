/*
  Warnings:

  - You are about to drop the column `imageStorageKey` on the `Announcement` table. All the data in the column will be lost.
  - You are about to drop the column `imageUrl` on the `Announcement` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "Announcement" DROP COLUMN "imageStorageKey",
DROP COLUMN "imageUrl";

-- CreateTable
CREATE TABLE "AnnouncementImage" (
    "id" SERIAL NOT NULL,
    "announcementId" INTEGER NOT NULL,
    "imageUrl" TEXT NOT NULL,
    "imageStorageKey" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AnnouncementImage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AnnouncementImage_announcementId_sortOrder_idx" ON "AnnouncementImage"("announcementId", "sortOrder");

-- AddForeignKey
ALTER TABLE "AnnouncementImage" ADD CONSTRAINT "AnnouncementImage_announcementId_fkey" FOREIGN KEY ("announcementId") REFERENCES "Announcement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
