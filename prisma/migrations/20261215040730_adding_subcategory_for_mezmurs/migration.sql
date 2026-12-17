-- DropForeignKey
ALTER TABLE "Mezmur" DROP CONSTRAINT "Mezmur_categoryId_fkey";

-- CreateTable
CREATE TABLE "MezmurSubCategory" (
    "id" SERIAL NOT NULL,
    "categoryId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "MezmurSubCategory_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "MezmurSubCategory" ADD CONSTRAINT "MezmurSubCategory_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "MezmurCategory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Mezmur" ADD CONSTRAINT "Mezmur_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "MezmurSubCategory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
