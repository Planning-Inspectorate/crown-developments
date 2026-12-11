/*
  Warnings:

  - A unique constraint covering the columns `[sharedDetailsId,userId]` on the table `S62aCaseInspector` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[sharedDetailsId,wasteTypeId]` on the table `S62aCaseWasteType` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[sharedDetailsId]` on the table `S62aEvent` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[sharedDetailsId]` on the table `S62aNonResidential` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[sharedDetailsId]` on the table `S62aResidential` will be added. If there are existing duplicate values, this will fail.
  - Made the column `sharedDetailsId` on table `S62aCase` required. This step will fail if there are existing NULL values in that column.
  - Made the column `sharedDetailsId` on table `S62aCaseInspector` required. This step will fail if there are existing NULL values in that column.
  - Made the column `sharedDetailsId` on table `S62aCaseWasteType` required. This step will fail if there are existing NULL values in that column.
  - Made the column `sharedDetailsId` on table `S62aEvent` required. This step will fail if there are existing NULL values in that column.
  - Made the column `sharedDetailsId` on table `S62aNonResidential` required. This step will fail if there are existing NULL values in that column.
  - Made the column `sharedDetailsId` on table `S62aResidential` required. This step will fail if there are existing NULL values in that column.
  - Made the column `sharedDetailsId` on table `S62aToApplicant` required. This step will fail if there are existing NULL values in that column.
  - Made the column `sharedDetailsId` on table `S62aVehicleParking` required. This step will fail if there are existing NULL values in that column.

*/
BEGIN TRY

BEGIN TRAN;

-- DropForeignKey
ALTER TABLE [dbo].[S62aCase] DROP CONSTRAINT [S62aCase_applicantTypeId_fkey];

-- DropForeignKey
ALTER TABLE [dbo].[S62aCase] DROP CONSTRAINT [S62aCase_caseOfficerId_fkey];

-- DropForeignKey
ALTER TABLE [dbo].[S62aCase] DROP CONSTRAINT [S62aCase_categoryId_fkey];

-- DropForeignKey
ALTER TABLE [dbo].[S62aCase] DROP CONSTRAINT [S62aCase_classificationId_fkey];

-- DropForeignKey
ALTER TABLE [dbo].[S62aCase] DROP CONSTRAINT [S62aCase_inspectorBandId_fkey];

-- DropForeignKey
ALTER TABLE [dbo].[S62aCase] DROP CONSTRAINT [S62aCase_lpaContactId_fkey];

-- DropForeignKey
ALTER TABLE [dbo].[S62aCase] DROP CONSTRAINT [S62aCase_lpaId_fkey];

-- DropForeignKey
ALTER TABLE [dbo].[S62aCase] DROP CONSTRAINT [S62aCase_planningOfficerId_fkey];

-- DropForeignKey
ALTER TABLE [dbo].[S62aCase] DROP CONSTRAINT [S62aCase_preApplicationAdviceId_fkey];

-- DropForeignKey
ALTER TABLE [dbo].[S62aCase] DROP CONSTRAINT [S62aCase_preApplicationCaseId_fkey];

-- DropForeignKey
ALTER TABLE [dbo].[S62aCase] DROP CONSTRAINT [S62aCase_procedureId_fkey];

-- DropForeignKey
ALTER TABLE [dbo].[S62aCase] DROP CONSTRAINT [S62aCase_readerId_fkey];

-- DropForeignKey
ALTER TABLE [dbo].[S62aCase] DROP CONSTRAINT [S62aCase_secondaryLpaContactId_fkey];

-- DropForeignKey
ALTER TABLE [dbo].[S62aCase] DROP CONSTRAINT [S62aCase_secondaryLpaId_fkey];

-- DropForeignKey
ALTER TABLE [dbo].[S62aCase] DROP CONSTRAINT [S62aCase_siteAddressId_fkey];

-- DropForeignKey
ALTER TABLE [dbo].[S62aCase] DROP CONSTRAINT [S62aCase_siteAreaOriginalUnitId_fkey];

-- DropForeignKey
ALTER TABLE [dbo].[S62aCase] DROP CONSTRAINT [S62aCase_specialismId_fkey];

-- DropForeignKey
ALTER TABLE [dbo].[S62aCaseInspector] DROP CONSTRAINT [S62aCaseInspector_s62aCaseId_fkey];

-- DropForeignKey
ALTER TABLE [dbo].[S62aCaseWasteType] DROP CONSTRAINT [S62aCaseWasteType_s62aCaseId_fkey];

-- DropForeignKey
ALTER TABLE [dbo].[S62aEvent] DROP CONSTRAINT [S62aEvent_s62aCaseId_fkey];

-- DropForeignKey
ALTER TABLE [dbo].[S62aNonResidential] DROP CONSTRAINT [S62aNonResidential_s62aCaseId_fkey];

-- DropForeignKey
ALTER TABLE [dbo].[S62aResidential] DROP CONSTRAINT [S62aResidential_s62aCaseId_fkey];

-- DropForeignKey
ALTER TABLE [dbo].[S62aToApplicant] DROP CONSTRAINT [S62aToApplicant_s62aId_fkey];

-- DropForeignKey
ALTER TABLE [dbo].[S62aVehicleParking] DROP CONSTRAINT [S62aVehicleParking_s62aCaseId_fkey];

-- DropIndex
DROP INDEX [S62aCaseInspector_s62aCaseId_idx] ON [dbo].[S62aCaseInspector];

-- DropIndex
ALTER TABLE [dbo].[S62aCaseInspector] DROP CONSTRAINT [S62aCaseInspector_s62aCaseId_userId_key];

-- DropIndex
DROP INDEX [S62aCaseWasteType_s62aCaseId_idx] ON [dbo].[S62aCaseWasteType];

-- DropIndex
ALTER TABLE [dbo].[S62aCaseWasteType] DROP CONSTRAINT [S62aCaseWasteType_s62aCaseId_wasteTypeId_key];

-- DropIndex
ALTER TABLE [dbo].[S62aEvent] DROP CONSTRAINT [S62aEvent_s62aCaseId_key];

-- DropIndex
ALTER TABLE [dbo].[S62aNonResidential] DROP CONSTRAINT [S62aNonResidential_s62aCaseId_key];

-- DropIndex
ALTER TABLE [dbo].[S62aResidential] DROP CONSTRAINT [S62aResidential_s62aCaseId_key];

-- DropIndex
DROP INDEX [S62aToApplicant_s62aId_idx] ON [dbo].[S62aToApplicant];

-- DropIndex
DROP INDEX [S62aVehicleParking_s62aCaseId_idx] ON [dbo].[S62aVehicleParking];

-- AlterTable
ALTER TABLE [dbo].[S62aCase] ALTER COLUMN [description] NVARCHAR(2000) NULL;
ALTER TABLE [dbo].[S62aCase] ALTER COLUMN [lpaId] UNIQUEIDENTIFIER NULL;
ALTER TABLE [dbo].[S62aCase] ALTER COLUMN [sharedDetailsId] UNIQUEIDENTIFIER NOT NULL;

-- AlterTable
ALTER TABLE [dbo].[S62aCaseInspector] ALTER COLUMN [s62aCaseId] UNIQUEIDENTIFIER NULL;
ALTER TABLE [dbo].[S62aCaseInspector] ALTER COLUMN [sharedDetailsId] UNIQUEIDENTIFIER NOT NULL;

-- AlterTable
ALTER TABLE [dbo].[S62aCaseWasteType] ALTER COLUMN [s62aCaseId] UNIQUEIDENTIFIER NULL;
ALTER TABLE [dbo].[S62aCaseWasteType] ALTER COLUMN [sharedDetailsId] UNIQUEIDENTIFIER NOT NULL;

-- AlterTable
ALTER TABLE [dbo].[S62aEvent] ALTER COLUMN [s62aCaseId] UNIQUEIDENTIFIER NULL;
ALTER TABLE [dbo].[S62aEvent] ALTER COLUMN [sharedDetailsId] UNIQUEIDENTIFIER NOT NULL;

-- AlterTable
ALTER TABLE [dbo].[S62aNonResidential] ALTER COLUMN [s62aCaseId] UNIQUEIDENTIFIER NULL;
ALTER TABLE [dbo].[S62aNonResidential] ALTER COLUMN [sharedDetailsId] UNIQUEIDENTIFIER NOT NULL;

-- AlterTable
ALTER TABLE [dbo].[S62aResidential] ALTER COLUMN [s62aCaseId] UNIQUEIDENTIFIER NULL;
ALTER TABLE [dbo].[S62aResidential] ALTER COLUMN [sharedDetailsId] UNIQUEIDENTIFIER NOT NULL;

-- AlterTable
ALTER TABLE [dbo].[S62aToApplicant] ALTER COLUMN [s62aId] UNIQUEIDENTIFIER NULL;
ALTER TABLE [dbo].[S62aToApplicant] ALTER COLUMN [sharedDetailsId] UNIQUEIDENTIFIER NOT NULL;

-- AlterTable
ALTER TABLE [dbo].[S62aVehicleParking] ALTER COLUMN [s62aCaseId] UNIQUEIDENTIFIER NULL;
ALTER TABLE [dbo].[S62aVehicleParking] ALTER COLUMN [sharedDetailsId] UNIQUEIDENTIFIER NOT NULL;

-- CreateIndex
CREATE NONCLUSTERED INDEX [S62aCase_sharedDetailsId_idx] ON [dbo].[S62aCase]([sharedDetailsId]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [S62aCaseInspector_sharedDetailsId_idx] ON [dbo].[S62aCaseInspector]([sharedDetailsId]);

-- CreateIndex
ALTER TABLE [dbo].[S62aCaseInspector] ADD CONSTRAINT [S62aCaseInspector_sharedDetailsId_userId_key] UNIQUE NONCLUSTERED ([sharedDetailsId], [userId]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [S62aCaseWasteType_sharedDetailsId_idx] ON [dbo].[S62aCaseWasteType]([sharedDetailsId]);

-- CreateIndex
ALTER TABLE [dbo].[S62aCaseWasteType] ADD CONSTRAINT [S62aCaseWasteType_sharedDetailsId_wasteTypeId_key] UNIQUE NONCLUSTERED ([sharedDetailsId], [wasteTypeId]);

-- CreateIndex
ALTER TABLE [dbo].[S62aEvent] ADD CONSTRAINT [S62aEvent_sharedDetailsId_key] UNIQUE NONCLUSTERED ([sharedDetailsId]);

-- CreateIndex
ALTER TABLE [dbo].[S62aNonResidential] ADD CONSTRAINT [S62aNonResidential_sharedDetailsId_key] UNIQUE NONCLUSTERED ([sharedDetailsId]);

-- CreateIndex
ALTER TABLE [dbo].[S62aResidential] ADD CONSTRAINT [S62aResidential_sharedDetailsId_key] UNIQUE NONCLUSTERED ([sharedDetailsId]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [S62aToApplicant_sharedDetailsId_idx] ON [dbo].[S62aToApplicant]([sharedDetailsId]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [S62aVehicleParking_sharedDetailsId_idx] ON [dbo].[S62aVehicleParking]([sharedDetailsId]);

-- AddForeignKey
ALTER TABLE [dbo].[S62aCase] ADD CONSTRAINT [S62aCase_sharedDetailsId_fkey] FOREIGN KEY ([sharedDetailsId]) REFERENCES [dbo].[S62aSharedCaseDetails]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[S62aVehicleParking] ADD CONSTRAINT [S62aVehicleParking_sharedDetailsId_fkey] FOREIGN KEY ([sharedDetailsId]) REFERENCES [dbo].[S62aSharedCaseDetails]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[S62aEvent] ADD CONSTRAINT [S62aEvent_sharedDetailsId_fkey] FOREIGN KEY ([sharedDetailsId]) REFERENCES [dbo].[S62aSharedCaseDetails]([id]) ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE [dbo].[S62aCaseWasteType] ADD CONSTRAINT [S62aCaseWasteType_sharedDetailsId_fkey] FOREIGN KEY ([sharedDetailsId]) REFERENCES [dbo].[S62aSharedCaseDetails]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[S62aResidential] ADD CONSTRAINT [S62aResidential_sharedDetailsId_fkey] FOREIGN KEY ([sharedDetailsId]) REFERENCES [dbo].[S62aSharedCaseDetails]([id]) ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE [dbo].[S62aNonResidential] ADD CONSTRAINT [S62aNonResidential_sharedDetailsId_fkey] FOREIGN KEY ([sharedDetailsId]) REFERENCES [dbo].[S62aSharedCaseDetails]([id]) ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE [dbo].[S62aCaseInspector] ADD CONSTRAINT [S62aCaseInspector_sharedDetailsId_fkey] FOREIGN KEY ([sharedDetailsId]) REFERENCES [dbo].[S62aSharedCaseDetails]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[S62aToApplicant] ADD CONSTRAINT [S62aToApplicant_sharedDetailsId_fkey] FOREIGN KEY ([sharedDetailsId]) REFERENCES [dbo].[S62aSharedCaseDetails]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

COMMIT TRAN;

END TRY
BEGIN CATCH

IF @@TRANCOUNT > 0
BEGIN
    ROLLBACK TRAN;
END;
THROW

END CATCH
