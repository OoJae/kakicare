-- DropIndex (redundant: the unique index below covers seniorId-prefix lookups)
DROP INDEX "Medication_seniorId_idx";

-- CreateIndex
CREATE UNIQUE INDEX "Medication_seniorId_name_key" ON "Medication"("seniorId", "name");
