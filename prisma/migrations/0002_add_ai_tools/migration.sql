-- CreateTable
CREATE TABLE "ai_tools" (
    "id" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "url" TEXT,
    "pricingType" TEXT NOT NULL DEFAULT 'Free',
    "description" TEXT NOT NULL,
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ai_tools_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ai_tools_isDeleted_category_idx" ON "ai_tools"("isDeleted", "category");
