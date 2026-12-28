-- CreateTable
CREATE TABLE "user_activity" (
    "user_id" INTEGER NOT NULL,
    "bucket" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_activity_pkey" PRIMARY KEY ("user_id","bucket")
);

-- CreateIndex
CREATE INDEX "user_activity_bucket_idx" ON "user_activity"("bucket");

-- AddForeignKey
ALTER TABLE "user_activity" ADD CONSTRAINT "user_activity_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
