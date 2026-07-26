-- CreateEnum
CREATE TYPE "Lang" AS ENUM ('en', 'zh', 'hokkien');

-- CreateEnum
CREATE TYPE "Risk" AS ENUM ('HIGH', 'MEDIUM', 'LOW', 'SAFE');

-- CreateEnum
CREATE TYPE "DoseStatus" AS ENUM ('pending', 'taken', 'missed', 'escalated');

-- CreateEnum
CREATE TYPE "AlertType" AS ENUM ('scam', 'missed_dose', 'mood', 'checkin');

-- CreateEnum
CREATE TYPE "AlertSeverity" AS ENUM ('info', 'warning', 'urgent');

-- CreateEnum
CREATE TYPE "MoodTag" AS ENUM ('cheerful', 'ok', 'low');

-- CreateEnum
CREATE TYPE "SourceChannel" AS ENUM ('sms', 'whatsapp', 'paste', 'voice', 'screenshot');

-- CreateTable
CREATE TABLE "Senior" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "preferredLang" "Lang" NOT NULL DEFAULT 'zh',
    "dialectVoiceEnabled" BOOLEAN NOT NULL DEFAULT true,
    "phone" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Senior_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Caregiver" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "relation" TEXT NOT NULL,
    "phone" TEXT,
    "seniorId" TEXT NOT NULL,

    CONSTRAINT "Caregiver_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Medication" (
    "id" TEXT NOT NULL,
    "seniorId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "dose" TEXT NOT NULL,
    "times" TEXT[],
    "critical" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "Medication_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DoseLog" (
    "id" TEXT NOT NULL,
    "medicationId" TEXT NOT NULL,
    "scheduledAt" TIMESTAMP(3) NOT NULL,
    "status" "DoseStatus" NOT NULL DEFAULT 'pending',
    "confirmedAt" TIMESTAMP(3),

    CONSTRAINT "DoseLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ScamCheck" (
    "id" TEXT NOT NULL,
    "seniorId" TEXT NOT NULL,
    "rawText" TEXT NOT NULL,
    "sourceChannel" "SourceChannel" NOT NULL,
    "verdict" "Risk" NOT NULL,
    "category" TEXT NOT NULL,
    "reasons" JSONB NOT NULL,
    "actionsTaken" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ScamCheck_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Alert" (
    "id" TEXT NOT NULL,
    "seniorId" TEXT NOT NULL,
    "caregiverId" TEXT NOT NULL,
    "type" "AlertType" NOT NULL,
    "severity" "AlertSeverity" NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "read" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Alert_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CheckIn" (
    "id" TEXT NOT NULL,
    "seniorId" TEXT NOT NULL,
    "transcript" TEXT NOT NULL,
    "moodTag" "MoodTag" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CheckIn_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BlocklistEntry" (
    "id" TEXT NOT NULL,
    "seniorId" TEXT NOT NULL,
    "senderPattern" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BlocklistEntry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Medication_seniorId_idx" ON "Medication"("seniorId");

-- CreateIndex
CREATE INDEX "DoseLog_status_scheduledAt_idx" ON "DoseLog"("status", "scheduledAt");

-- CreateIndex
CREATE UNIQUE INDEX "DoseLog_medicationId_scheduledAt_key" ON "DoseLog"("medicationId", "scheduledAt");

-- CreateIndex
CREATE INDEX "ScamCheck_seniorId_createdAt_idx" ON "ScamCheck"("seniorId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "Alert_caregiverId_read_idx" ON "Alert"("caregiverId", "read");

-- CreateIndex
CREATE INDEX "Alert_seniorId_createdAt_idx" ON "Alert"("seniorId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "CheckIn_seniorId_createdAt_idx" ON "CheckIn"("seniorId", "createdAt" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "BlocklistEntry_seniorId_senderPattern_key" ON "BlocklistEntry"("seniorId", "senderPattern");

-- AddForeignKey
ALTER TABLE "Caregiver" ADD CONSTRAINT "Caregiver_seniorId_fkey" FOREIGN KEY ("seniorId") REFERENCES "Senior"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Medication" ADD CONSTRAINT "Medication_seniorId_fkey" FOREIGN KEY ("seniorId") REFERENCES "Senior"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DoseLog" ADD CONSTRAINT "DoseLog_medicationId_fkey" FOREIGN KEY ("medicationId") REFERENCES "Medication"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ScamCheck" ADD CONSTRAINT "ScamCheck_seniorId_fkey" FOREIGN KEY ("seniorId") REFERENCES "Senior"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Alert" ADD CONSTRAINT "Alert_seniorId_fkey" FOREIGN KEY ("seniorId") REFERENCES "Senior"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Alert" ADD CONSTRAINT "Alert_caregiverId_fkey" FOREIGN KEY ("caregiverId") REFERENCES "Caregiver"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CheckIn" ADD CONSTRAINT "CheckIn_seniorId_fkey" FOREIGN KEY ("seniorId") REFERENCES "Senior"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BlocklistEntry" ADD CONSTRAINT "BlocklistEntry_seniorId_fkey" FOREIGN KEY ("seniorId") REFERENCES "Senior"("id") ON DELETE CASCADE ON UPDATE CASCADE;
