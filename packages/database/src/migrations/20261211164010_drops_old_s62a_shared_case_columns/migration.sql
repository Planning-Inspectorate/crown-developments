/*
  Warnings:

  - You are about to drop the column `applicantTypeId` on the `S62aCase` table. All the data in the column will be lost.
  - You are about to drop the column `bngExempt` on the `S62aCase` table. All the data in the column will be lost.
  - You are about to drop the column `caseOfficerId` on the `S62aCase` table. All the data in the column will be lost.
  - You are about to drop the column `categoryId` on the `S62aCase` table. All the data in the column will be lost.
  - You are about to drop the column `cilAmount` on the `S62aCase` table. All the data in the column will be lost.
  - You are about to drop the column `cilLiable` on the `S62aCase` table. All the data in the column will be lost.
  - You are about to drop the column `classificationId` on the `S62aCase` table. All the data in the column will be lost.
  - You are about to drop the column `description` on the `S62aCase` table. All the data in the column will be lost.
  - You are about to drop the column `eiaScreening` on the `S62aCase` table. All the data in the column will be lost.
  - You are about to drop the column `eiaScreeningOutcome` on the `S62aCase` table. All the data in the column will be lost.
  - You are about to drop the column `hasAgent` on the `S62aCase` table. All the data in the column will be lost.
  - You are about to drop the column `hasSecondaryLpa` on the `S62aCase` table. All the data in the column will be lost.
  - You are about to drop the column `healthAndSafetyIssue` on the `S62aCase` table. All the data in the column will be lost.
  - You are about to drop the column `inspectorBandId` on the `S62aCase` table. All the data in the column will be lost.
  - You are about to drop the column `isGreenBelt` on the `S62aCase` table. All the data in the column will be lost.
  - You are about to drop the column `isWasteManagementDevelopment` on the `S62aCase` table. All the data in the column will be lost.
  - You are about to drop the column `likelyIssues` on the `S62aCase` table. All the data in the column will be lost.
  - You are about to drop the column `lpaContactId` on the `S62aCase` table. All the data in the column will be lost.
  - You are about to drop the column `lpaId` on the `S62aCase` table. All the data in the column will be lost.
  - You are about to drop the column `planningOfficerId` on the `S62aCase` table. All the data in the column will be lost.
  - You are about to drop the column `preApplicationAdviceId` on the `S62aCase` table. All the data in the column will be lost.
  - You are about to drop the column `preApplicationCaseId` on the `S62aCase` table. All the data in the column will be lost.
  - You are about to drop the column `preApplicationReference` on the `S62aCase` table. All the data in the column will be lost.
  - You are about to drop the column `pressNoticePlaced` on the `S62aCase` table. All the data in the column will be lost.
  - You are about to drop the column `pressNoticeReference` on the `S62aCase` table. All the data in the column will be lost.
  - You are about to drop the column `procedureId` on the `S62aCase` table. All the data in the column will be lost.
  - You are about to drop the column `readerId` on the `S62aCase` table. All the data in the column will be lost.
  - You are about to drop the column `secondaryLpaContactId` on the `S62aCase` table. All the data in the column will be lost.
  - You are about to drop the column `secondaryLpaId` on the `S62aCase` table. All the data in the column will be lost.
  - You are about to drop the column `siteAddressId` on the `S62aCase` table. All the data in the column will be lost.
  - You are about to drop the column `siteAreaInSquareMetres` on the `S62aCase` table. All the data in the column will be lost.
  - You are about to drop the column `siteAreaOriginalUnitId` on the `S62aCase` table. All the data in the column will be lost.
  - You are about to drop the column `siteEasting` on the `S62aCase` table. All the data in the column will be lost.
  - You are about to drop the column `siteIsVisibleFromPublicLand` on the `S62aCase` table. All the data in the column will be lost.
  - You are about to drop the column `siteNorthing` on the `S62aCase` table. All the data in the column will be lost.
  - You are about to drop the column `specialismId` on the `S62aCase` table. All the data in the column will be lost.
  - You are about to drop the column `wasteActivitiesDescription` on the `S62aCase` table. All the data in the column will be lost.
  - You are about to drop the column `s62aCaseId` on the `S62aCaseInspector` table. All the data in the column will be lost.
  - You are about to drop the column `s62aCaseId` on the `S62aCaseWasteType` table. All the data in the column will be lost.
  - You are about to drop the column `applicationReceivedDate` on the `S62aDates` table. All the data in the column will be lost.
  - You are about to drop the column `decisionDate` on the `S62aDates` table. All the data in the column will be lost.
  - You are about to drop the column `environmentalStatementReceivedDate` on the `S62aDates` table. All the data in the column will be lost.
  - You are about to drop the column `extendedTargetDecisionDate` on the `S62aDates` table. All the data in the column will be lost.
  - You are about to drop the column `interimFindingsDate` on the `S62aDates` table. All the data in the column will be lost.
  - You are about to drop the column `lpaQuestionnaireSentDate` on the `S62aDates` table. All the data in the column will be lost.
  - You are about to drop the column `preApplicationAdviceIssuedDate` on the `S62aDates` table. All the data in the column will be lost.
  - You are about to drop the column `preApplicationReceivedDate` on the `S62aDates` table. All the data in the column will be lost.
  - You are about to drop the column `pressNoticeDate` on the `S62aDates` table. All the data in the column will be lost.
  - You are about to drop the column `recoveredDate` on the `S62aDates` table. All the data in the column will be lost.
  - You are about to drop the column `recoveredReportSentDate` on the `S62aDates` table. All the data in the column will be lost.
  - You are about to drop the column `siteNoticeByLpaDate` on the `S62aDates` table. All the data in the column will be lost.
  - You are about to drop the column `targetDecisionDate` on the `S62aDates` table. All the data in the column will be lost.
  - You are about to drop the column `targetPublishDate` on the `S62aDates` table. All the data in the column will be lost.
  - You are about to drop the column `turnedAwayDate` on the `S62aDates` table. All the data in the column will be lost.
  - You are about to drop the column `withdrawnDate` on the `S62aDates` table. All the data in the column will be lost.
  - You are about to drop the column `s62aCaseId` on the `S62aEvent` table. All the data in the column will be lost.
  - You are about to drop the column `s62aCaseId` on the `S62aNonResidential` table. All the data in the column will be lost.
  - You are about to drop the column `s62aCaseId` on the `S62aResidential` table. All the data in the column will be lost.
  - You are about to drop the column `s62aId` on the `S62aToApplicant` table. All the data in the column will be lost.
  - You are about to drop the column `s62aCaseId` on the `S62aVehicleParking` table. All the data in the column will be lost.

*/
BEGIN TRY
  BEGIN TRANSACTION;
  ALTER TABLE [dbo].[S62aCase] DROP CONSTRAINT [S62aCase_hasAgent_df];
  ALTER TABLE [dbo].[S62aCase] DROP CONSTRAINT [S62aCase_hasSecondaryLpa_df];
  -- AlterTable
  ALTER TABLE [dbo].[S62aCase] DROP COLUMN [applicantTypeId], [bngExempt], [caseOfficerId], [categoryId], [cilAmount], [cilLiable], [classificationId], [description], [eiaScreening], [eiaScreeningOutcome], [hasAgent], [hasSecondaryLpa], [healthAndSafetyIssue], [inspectorBandId], [isGreenBelt], [isWasteManagementDevelopment], [likelyIssues], [lpaContactId], [lpaId], [planningOfficerId], [preApplicationAdviceId], [preApplicationCaseId], [preApplicationReference], [pressNoticePlaced], [pressNoticeReference], [procedureId], [readerId], [secondaryLpaContactId], [secondaryLpaId], [siteAddressId], [siteAreaInSquareMetres], [siteAreaOriginalUnitId], [siteEasting], [siteIsVisibleFromPublicLand], [siteNorthing], [specialismId], [wasteActivitiesDescription];
  -- AlterTable
  ALTER TABLE [dbo].[S62aCaseInspector] DROP COLUMN [s62aCaseId];
  -- AlterTable
  ALTER TABLE [dbo].[S62aCaseWasteType] DROP COLUMN [s62aCaseId];
  -- AlterTable
  ALTER TABLE [dbo].[S62aDates] DROP COLUMN [applicationReceivedDate], [decisionDate], [environmentalStatementReceivedDate], [extendedTargetDecisionDate], [interimFindingsDate], [lpaQuestionnaireSentDate], [preApplicationAdviceIssuedDate], [preApplicationReceivedDate], [pressNoticeDate], [recoveredDate], [recoveredReportSentDate], [siteNoticeByLpaDate], [targetDecisionDate], [targetPublishDate], [turnedAwayDate], [withdrawnDate];
  -- AlterTable
  ALTER TABLE [dbo].[S62aEvent] DROP COLUMN [s62aCaseId];
  -- AlterTable
  ALTER TABLE [dbo].[S62aNonResidential] DROP COLUMN [s62aCaseId];
  -- AlterTable
  ALTER TABLE [dbo].[S62aResidential] DROP COLUMN [s62aCaseId];
  -- AlterTable
  ALTER TABLE [dbo].[S62aToApplicant] DROP COLUMN [s62aId];
  -- AlterTable
  ALTER TABLE [dbo].[S62aVehicleParking] DROP COLUMN [s62aCaseId];
  COMMIT TRANSACTION;
END TRY
BEGIN CATCH
  IF @@TRANCOUNT > 0
    BEGIN
      ROLLBACK;
    END;
  THROW;
END CATCH