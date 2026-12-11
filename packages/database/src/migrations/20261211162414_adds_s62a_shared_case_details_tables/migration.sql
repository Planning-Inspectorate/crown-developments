BEGIN TRY

BEGIN TRAN;

-- AlterTable
ALTER TABLE [dbo].[S62aCase] ADD [sharedDetailsId] UNIQUEIDENTIFIER;

-- AlterTable
ALTER TABLE [dbo].[S62aCaseInspector] ADD [sharedDetailsId] UNIQUEIDENTIFIER;

-- AlterTable
ALTER TABLE [dbo].[S62aCaseWasteType] ADD [sharedDetailsId] UNIQUEIDENTIFIER;

-- AlterTable
ALTER TABLE [dbo].[S62aEvent] ADD [sharedDetailsId] UNIQUEIDENTIFIER;

-- AlterTable
ALTER TABLE [dbo].[S62aNonResidential] ADD [sharedDetailsId] UNIQUEIDENTIFIER;

-- AlterTable
ALTER TABLE [dbo].[S62aResidential] ADD [sharedDetailsId] UNIQUEIDENTIFIER;

-- AlterTable
ALTER TABLE [dbo].[S62aToApplicant] ADD [sharedDetailsId] UNIQUEIDENTIFIER;

-- AlterTable
ALTER TABLE [dbo].[S62aVehicleParking] ADD [sharedDetailsId] UNIQUEIDENTIFIER;

-- CreateTable
CREATE TABLE [dbo].[S62aSharedCaseDetails] (
    [id] UNIQUEIDENTIFIER NOT NULL CONSTRAINT [S62aSharedCaseDetails_id_df] DEFAULT newid(),
    [description] NVARCHAR(2000) NOT NULL,
    [likelyIssues] NVARCHAR(1000),
    [classificationId] NVARCHAR(1000),
    [specialismId] NVARCHAR(1000),
    [categoryId] NVARCHAR(1000),
    [procedureId] NVARCHAR(1000),
    [applicantTypeId] NVARCHAR(1000),
    [hasAgent] BIT NOT NULL CONSTRAINT [S62aSharedCaseDetails_hasAgent_df] DEFAULT 0,
    [lpaId] UNIQUEIDENTIFIER NOT NULL,
    [lpaContactId] UNIQUEIDENTIFIER,
    [hasSecondaryLpa] BIT NOT NULL CONSTRAINT [S62aSharedCaseDetails_hasSecondaryLpa_df] DEFAULT 0,
    [secondaryLpaId] UNIQUEIDENTIFIER,
    [secondaryLpaContactId] UNIQUEIDENTIFIER,
    [inspectorBandId] NVARCHAR(1000),
    [eiaScreening] BIT,
    [eiaScreeningOutcome] BIT,
    [pressNoticePlaced] NVARCHAR(250),
    [pressNoticeReference] NVARCHAR(250),
    [siteAddressId] UNIQUEIDENTIFIER,
    [siteEasting] INT,
    [siteNorthing] INT,
    [siteAreaInSquareMetres] DECIMAL(32,16),
    [siteAreaOriginalUnitId] NVARCHAR(1000),
    [siteIsVisibleFromPublicLand] BIT,
    [isGreenBelt] BIT,
    [healthAndSafetyIssue] NVARCHAR(2000),
    [cilLiable] BIT,
    [cilAmount] DECIMAL(12,2),
    [bngExempt] BIT,
    [caseOfficerId] UNIQUEIDENTIFIER,
    [planningOfficerId] UNIQUEIDENTIFIER,
    [readerId] UNIQUEIDENTIFIER,
    [preApplicationAdviceId] NVARCHAR(1000),
    [preApplicationReference] NVARCHAR(1000),
    [preApplicationCaseId] UNIQUEIDENTIFIER,
    [wasteActivitiesDescription] NVARCHAR(1000),
    [isWasteManagementDevelopment] BIT,
    CONSTRAINT [S62aSharedCaseDetails_pkey] PRIMARY KEY CLUSTERED ([id])
);

-- CreateTable
CREATE TABLE [dbo].[S62aSharedDates] (
    [id] UNIQUEIDENTIFIER NOT NULL CONSTRAINT [S62aSharedDates_id_df] DEFAULT newid(),
    [sharedDetailsId] UNIQUEIDENTIFIER NOT NULL,
    [applicationReceivedDate] DATETIME2,
    [lpaQuestionnaireSentDate] DATETIME2,
    [targetPublishDate] DATETIME2,
    [pressNoticeDate] DATETIME2,
    [siteNoticeByLpaDate] DATETIME2,
    [interimFindingsDate] DATETIME2,
    [targetDecisionDate] DATETIME2,
    [extendedTargetDecisionDate] DATETIME2,
    [recoveredDate] DATETIME2,
    [withdrawnDate] DATETIME2,
    [turnedAwayDate] DATETIME2,
    [environmentalStatementReceivedDate] DATETIME2,
    [preApplicationReceivedDate] DATETIME2,
    [preApplicationAdviceIssuedDate] DATETIME2,
    [decisionDate] DATETIME2,
    [recoveredReportSentDate] DATETIME2,
    CONSTRAINT [S62aSharedDates_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [S62aSharedDates_sharedDetailsId_key] UNIQUE NONCLUSTERED ([sharedDetailsId])
);

-- AddForeignKey
ALTER TABLE [dbo].[S62aSharedCaseDetails] ADD CONSTRAINT [S62aSharedCaseDetails_classificationId_fkey] FOREIGN KEY ([classificationId]) REFERENCES [dbo].[S62aClassification]([id]) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE [dbo].[S62aSharedCaseDetails] ADD CONSTRAINT [S62aSharedCaseDetails_specialismId_fkey] FOREIGN KEY ([specialismId]) REFERENCES [dbo].[Specialism]([id]) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE [dbo].[S62aSharedCaseDetails] ADD CONSTRAINT [S62aSharedCaseDetails_categoryId_fkey] FOREIGN KEY ([categoryId]) REFERENCES [dbo].[S62aCategory]([id]) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE [dbo].[S62aSharedCaseDetails] ADD CONSTRAINT [S62aSharedCaseDetails_procedureId_fkey] FOREIGN KEY ([procedureId]) REFERENCES [dbo].[ApplicationProcedure]([id]) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE [dbo].[S62aSharedCaseDetails] ADD CONSTRAINT [S62aSharedCaseDetails_applicantTypeId_fkey] FOREIGN KEY ([applicantTypeId]) REFERENCES [dbo].[S62aApplicantType]([id]) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE [dbo].[S62aSharedCaseDetails] ADD CONSTRAINT [S62aSharedCaseDetails_lpaId_fkey] FOREIGN KEY ([lpaId]) REFERENCES [dbo].[Lpa]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[S62aSharedCaseDetails] ADD CONSTRAINT [S62aSharedCaseDetails_lpaContactId_fkey] FOREIGN KEY ([lpaContactId]) REFERENCES [dbo].[Contact]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[S62aSharedCaseDetails] ADD CONSTRAINT [S62aSharedCaseDetails_secondaryLpaId_fkey] FOREIGN KEY ([secondaryLpaId]) REFERENCES [dbo].[Lpa]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[S62aSharedCaseDetails] ADD CONSTRAINT [S62aSharedCaseDetails_secondaryLpaContactId_fkey] FOREIGN KEY ([secondaryLpaContactId]) REFERENCES [dbo].[Contact]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[S62aSharedCaseDetails] ADD CONSTRAINT [S62aSharedCaseDetails_inspectorBandId_fkey] FOREIGN KEY ([inspectorBandId]) REFERENCES [dbo].[InspectorBand]([id]) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE [dbo].[S62aSharedCaseDetails] ADD CONSTRAINT [S62aSharedCaseDetails_siteAddressId_fkey] FOREIGN KEY ([siteAddressId]) REFERENCES [dbo].[Address]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[S62aSharedCaseDetails] ADD CONSTRAINT [S62aSharedCaseDetails_siteAreaOriginalUnitId_fkey] FOREIGN KEY ([siteAreaOriginalUnitId]) REFERENCES [dbo].[SiteAreaUnit]([id]) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE [dbo].[S62aSharedCaseDetails] ADD CONSTRAINT [S62aSharedCaseDetails_caseOfficerId_fkey] FOREIGN KEY ([caseOfficerId]) REFERENCES [dbo].[User]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[S62aSharedCaseDetails] ADD CONSTRAINT [S62aSharedCaseDetails_planningOfficerId_fkey] FOREIGN KEY ([planningOfficerId]) REFERENCES [dbo].[User]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[S62aSharedCaseDetails] ADD CONSTRAINT [S62aSharedCaseDetails_readerId_fkey] FOREIGN KEY ([readerId]) REFERENCES [dbo].[User]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[S62aSharedCaseDetails] ADD CONSTRAINT [S62aSharedCaseDetails_preApplicationAdviceId_fkey] FOREIGN KEY ([preApplicationAdviceId]) REFERENCES [dbo].[S62aPreApplicationAdvice]([id]) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE [dbo].[S62aSharedCaseDetails] ADD CONSTRAINT [S62aSharedCaseDetails_preApplicationCaseId_fkey] FOREIGN KEY ([preApplicationCaseId]) REFERENCES [dbo].[S62aCase]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[S62aSharedDates] ADD CONSTRAINT [S62aSharedDates_sharedDetailsId_fkey] FOREIGN KEY ([sharedDetailsId]) REFERENCES [dbo].[S62aSharedCaseDetails]([id]) ON DELETE NO ACTION ON UPDATE CASCADE;

COMMIT TRAN;

END TRY
BEGIN CATCH

IF @@TRANCOUNT > 0
BEGIN
    ROLLBACK TRAN;
END;
THROW

END CATCH
