-- Presence now comes from sockets (guests included), sampled every 5 minutes.
DROP TABLE "user_activity";

-- CreateTable
CREATE TABLE "online_samples" (
    "at" TIMESTAMP(3) NOT NULL,
    "tabs" INTEGER NOT NULL,
    "users" INTEGER NOT NULL,
    "guests" INTEGER NOT NULL,

    CONSTRAINT "online_samples_pkey" PRIMARY KEY ("at")
);
