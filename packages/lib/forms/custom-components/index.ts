import RepresentationComment from './representation-comment/question.js';
import { default as FeeAmountQuestion, type FeeAmountQuestionProps } from './fee-amount/question.ts';
import RepresentationAttachments from './representation-attachments/question.js';
import CILAmountQuestion from './cil-amount/question.js';
import CostsApplicationsCommentQuestion from './costs-applications-comment/question.js';
import CustomManageListQuestion from './manage-list/question.js';
import CustomMultiFieldInputQuestion from './custom-multi-field-input/question.js';
import {
	default as DistressingContentQuestion,
	type DistressingContentQuestionProps
} from './distressing-content/question.ts';
import type { CommonQuestionProps, QuestionProps, QuestionTypes } from '@planning-inspectorate/dynamic-forms';
import HiddenRadioQuestion from './radio-with-hidden-options/question.ts';
import ConditionalRadioQuestion from './conditional-radio/question.ts';
import MultiConditionalRadioQuestion from './multi-conditional-radio/question.ts';
import CustomNumberInputQuestion from './custom-number-input/question.ts';
import TableManageListQuestion from './manage-list/table/question.ts';
import DefinedColumnsTableQuestion, {
	type TableColumn
} from './manage-list/table/defined-columns-list-table/question.ts';
import MultiFileUploadQuestion from './multi-file-uploader/question.ts';
import CardManageListQuestion, { type CardManageListQuestionParams } from './manage-list/card/question.ts';
import RepresentationsMultiFileUploadQuestion from './representations-multi-file-uploader/question.ts';
import NestedFolderQuestion from './nested-folder-radio/question.ts';
import SiteVisitDateTimeQuestion, {
	type SiteVisitDateTimeQuestionProps as SiteVisitDateTimeParams
} from './site-visit-date-time/question.ts';
import DateTimeWithHintQuestion, { type DateTimeWithHintQuestionParams } from './date-time-with-hint/question.ts';
import LegacySelectQuestion from './select-with-legacy-options/question.ts';

type CustomComponentTypes = (typeof CUSTOM_COMPONENTS)[keyof typeof CUSTOM_COMPONENTS];

export type CrownCommonQuestionProps = Omit<CommonQuestionProps, 'type'> & {
	type: QuestionTypes | CustomComponentTypes;
};

/**
 * TODO all of these individual question props to be moved to the question files
 * once they are converted to TypeScript CROWN-1647
 */

type RepresentationAttachmentsQuestionProps = CrownCommonQuestionProps & {
	type: typeof CUSTOM_COMPONENTS.REPRESENTATION_ATTACHMENTS;
	allowedFileExtensions: string[];
	allowedMimeTypes: string[];
	maxFileSizeValue: number;
	maxFileSizeString: string;
	showUploadWarning: boolean;
};

type RepresentationCommentQuestionProps = CrownCommonQuestionProps & {
	type: typeof CUSTOM_COMPONENTS.REPRESENTATION_COMMENT;
	textEntryCheckbox?: {
		header: string;
		text: string;
		name: string;
		errorMessage?: string;
	};
	label?: string;
	/** shows the GOV.UK character count instead of a plain text area */
	characterCountMaxLength?: number;
};

export type CILAmountQuestionProps = CrownCommonQuestionProps & {
	type: typeof CUSTOM_COMPONENTS.CIL_AMOUNT;
	cilAmountInputFieldName: string;
	cilAmountQuestion: string;
	fieldToShow: string;
};

type CostsApplicationsCommentQuestionProps = CrownCommonQuestionProps & {
	type: typeof CUSTOM_COMPONENTS.COSTS_APPLICATIONS;
	costsApplicationInputFieldName: string;
	costsApplicationQuestion: string;
};

// TODO define this using ManageListQuestionParameters once export from dynamic forms is fixed
type CustomManageListQuestionProps = CrownCommonQuestionProps & {
	type: typeof CUSTOM_COMPONENTS.CUSTOM_MANAGE_LIST;
	titleSingular: string;
	showAnswersInSummary?: boolean;
	maximumAnswers?: number;
	emptyListText?: string;
	isAllowedEmpty?: boolean;
	confirmRemoveButtonText?: string;
	removalPrompt?: string;
};

type CustomMultiFieldInputAffix = {
	text: string;
	classes?: string;
};

type CustomMultiFieldBaseField = {
	fieldName: string;
	formatJoinString?: string;
	formatPrefix?: string;
	formatTextFunction?: (value: string) => string;
};

export type CustomMultiFieldInputField = CustomMultiFieldBaseField & {
	type: 'single-line-input';
	label: string;
	attributes?: Record<string, string>;
	autocomplete?: string;
	suffix?: CustomMultiFieldInputAffix;
	prefix?: CustomMultiFieldInputAffix;
};

export type CustomMultiFieldRadioField = CustomMultiFieldBaseField & {
	type: 'radio';
	label?: string;
	legend?: string;
	options: Array<{ text: string; value: string; attributes?: Record<string, string> }>;
	/** Option checked when the field has no answer yet, e.g. a new manage list item */
	defaultValue?: string;
};

export type CustomMultiFieldHiddenField = CustomMultiFieldBaseField & {
	type: 'hidden';
	value: string;
};

export type CustomMultiFieldBooleanFieldInput = CustomMultiFieldBaseField & {
	type: 'boolean';
	question: string;
	hint?: string;
	options?: Array<{ text: string; value: string }>;
};

export type CustomMultiFieldInputQuestionProps = CrownCommonQuestionProps & {
	type: typeof CUSTOM_COMPONENTS.CUSTOM_MULTI_FIELD_INPUT;
	label?: string;
	inputAttributes?: Record<string, string>;
	inputFields: (
		| CustomMultiFieldInputField
		| CustomMultiFieldRadioField
		| CustomMultiFieldHiddenField
		| CustomMultiFieldBooleanFieldInput
	)[];
};

type TableManageListQuestionProps = CrownCommonQuestionProps & {
	type: typeof CUSTOM_COMPONENTS.MANAGE_LIST_TABLE;
	titleSingular: string;
	showAnswersInSummary?: boolean;
	summaryLimit?: number;
	hideRemoveOnLastItem?: boolean;
	removalPrompt?: string;
	emptyName?: string;
	emptyNamePlural?: string;
	hideCancel?: boolean;
	hideBackLink?: boolean;
	hideButtonsEmpty?: boolean;
	warningText?: string;
	removalSummary?: (item: Record<string, unknown>) => string[];
	emptyListText?: string;
	emptyStateAddStyle?: 'force' | 'prominent';
};

type DefinedColumnsTableQuestionProps = Omit<TableManageListQuestionProps, 'type'> & {
	type: typeof CUSTOM_COMPONENTS.DEFINED_COLUMNS_TABLE;
	columns: TableColumn[];
};

export type MultiFileUploaderQuestionProps = CrownCommonQuestionProps & {
	type: typeof CUSTOM_COMPONENTS.MULTI_FILE_UPLOADER;
	dataUploadUrl: string;
	dataDeleteUrl: string;
	allowedFileExtensions: string[];
	allowedMimeTypes: string[];
	maxFileSizeValue: number;
	maxFileSizeString: string;
	preUploadHtml?: string;
	postUploadHtml?: string;
	showUploadWarning?: boolean;
	filesAddedText?: string;
	summaryDownloadUrlComponent?: string;
	/** Most files that can be chosen in one go, checked in the browser (the server checks it too) */
	maximumFilesPerUpload?: number;
	maximumFilesPerUploadMessage?: string;
	/** Replace the MOJ upload's 'Drag and drop files here or' and 'Choose files' */
	dropzoneHintText?: string;
	dropzoneButtonText?: string;
	/** Defaults to 'Save and continue' */
	submitButtonText?: string;
	/** Link each file in the check your answers row to its download, true by default */
	linkFilesInSummary?: boolean;
};

type CardManageListQuestionProps = CardManageListQuestionParams & {
	type: typeof CUSTOM_COMPONENTS.CARD_MANAGE_LIST;
};

type SiteVisitDateTimeQuestionProps = Omit<SiteVisitDateTimeParams, 'type'> & {
	type: typeof CUSTOM_COMPONENTS.SITE_VISIT_DATE_TIME;
};

type DateTimeWithHintQuestionProps = Omit<DateTimeWithHintQuestionParams, 'type' | 'viewFolder'> & {
	type: typeof CUSTOM_COMPONENTS.DATE_TIME_WITH_HINT;
};

export type CrownQuestionProps =
	| QuestionProps
	| RepresentationAttachmentsQuestionProps
	| RepresentationCommentQuestionProps
	| FeeAmountQuestionProps
	| CILAmountQuestionProps
	| CostsApplicationsCommentQuestionProps
	| CustomManageListQuestionProps
	| CustomMultiFieldInputQuestionProps
	| DistressingContentQuestionProps
	| TableManageListQuestionProps
	| DefinedColumnsTableQuestionProps
	| MultiFileUploaderQuestionProps
	| CardManageListQuestionProps
	| SiteVisitDateTimeQuestionProps
	| DateTimeWithHintQuestionProps;

export const CUSTOM_COMPONENTS = Object.freeze({
	REPRESENTATION_ATTACHMENTS: 'representation-attachments',
	REPRESENTATION_COMMENT: 'representation-comment',
	FEE_AMOUNT: 'fee-amount',
	CIL_AMOUNT: 'cil-amount',
	COSTS_APPLICATIONS: 'costs-applications',
	CUSTOM_MANAGE_LIST: 'manage-list',
	CUSTOM_MULTI_FIELD_INPUT: 'custom-multi-field-input',
	DISTRESSING_CONTENT: 'distressing-content',
	RADIO_WITH_HIDDEN_OPTIONS: 'radio-with-hidden-options',
	CONDITIONAL_RADIO: 'conditional-radio',
	MULTI_CONDITIONAL_RADIO: 'multi-conditional-radio',
	MANAGE_LIST_TABLE: 'manage-list-table',
	DEFINED_COLUMNS_TABLE: 'defined-columns-table',
	CUSTOM_NUMBER_INPUT: 'custom-number-input',
	MULTI_FILE_UPLOADER: 'multi-file-uploader',
	CARD_MANAGE_LIST: 'card-manage-list',
	REPS_MULTI_FILE_UPLOADER: 'reps-multi-file-uploader',
	NESTED_FOLDERS: 'nested-folders',
	SITE_VISIT_DATE_TIME: 'site-visit-date-time',
	DATE_TIME_WITH_HINT: 'date-time-with-hint',
	LEGACY_SELECT: 'legacy-select'
} as const);

export const CUSTOM_COMPONENT_CLASSES = Object.freeze({
	[CUSTOM_COMPONENTS.REPRESENTATION_ATTACHMENTS]: RepresentationAttachments,
	[CUSTOM_COMPONENTS.REPRESENTATION_COMMENT]: RepresentationComment,
	[CUSTOM_COMPONENTS.FEE_AMOUNT]: FeeAmountQuestion,
	[CUSTOM_COMPONENTS.CIL_AMOUNT]: CILAmountQuestion,
	[CUSTOM_COMPONENTS.COSTS_APPLICATIONS]: CostsApplicationsCommentQuestion,
	[CUSTOM_COMPONENTS.CUSTOM_MANAGE_LIST]: CustomManageListQuestion,
	[CUSTOM_COMPONENTS.CUSTOM_MULTI_FIELD_INPUT]: CustomMultiFieldInputQuestion,
	[CUSTOM_COMPONENTS.DISTRESSING_CONTENT]: DistressingContentQuestion,
	[CUSTOM_COMPONENTS.RADIO_WITH_HIDDEN_OPTIONS]: HiddenRadioQuestion,
	[CUSTOM_COMPONENTS.CONDITIONAL_RADIO]: ConditionalRadioQuestion,
	[CUSTOM_COMPONENTS.MULTI_CONDITIONAL_RADIO]: MultiConditionalRadioQuestion,
	[CUSTOM_COMPONENTS.MANAGE_LIST_TABLE]: TableManageListQuestion,
	[CUSTOM_COMPONENTS.DEFINED_COLUMNS_TABLE]: DefinedColumnsTableQuestion,
	[CUSTOM_COMPONENTS.CUSTOM_NUMBER_INPUT]: CustomNumberInputQuestion,
	[CUSTOM_COMPONENTS.MULTI_FILE_UPLOADER]: MultiFileUploadQuestion,
	[CUSTOM_COMPONENTS.CARD_MANAGE_LIST]: CardManageListQuestion,
	[CUSTOM_COMPONENTS.REPS_MULTI_FILE_UPLOADER]: RepresentationsMultiFileUploadQuestion,
	[CUSTOM_COMPONENTS.NESTED_FOLDERS]: NestedFolderQuestion,
	[CUSTOM_COMPONENTS.SITE_VISIT_DATE_TIME]: SiteVisitDateTimeQuestion,
	[CUSTOM_COMPONENTS.DATE_TIME_WITH_HINT]: DateTimeWithHintQuestion,
	[CUSTOM_COMPONENTS.LEGACY_SELECT]: LegacySelectQuestion
} as const);
