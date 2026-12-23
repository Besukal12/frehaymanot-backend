-- AlterTable
ALTER TABLE "Announcement" ADD COLUMN     "imageStorageKey" TEXT,
ADD COLUMN     "imageUrl" TEXT;

-- AlterTable
ALTER TABLE "MezmurSubCategory" ADD COLUMN     "imageStorageId" TEXT,
ADD COLUMN     "imageUrl" TEXT;
