export const APPLICATION_STAGE = {
	title: 'Is this a pre-application or an application?',
	url: 'pre-application-or-application',
	error: 'Select whether this is a pre-application or an application',
	errorHref: '#applicationPhase',
	inlineErrorId: 'applicationPhase-error',
	options: {
		preApplication: 'Pre-application',
		application: 'Application'
	}
} as const;

export const ADVICE_REQUESTED = {
	title: 'Has pre-application advice been requested for this case?',
	url: 'questions/advice-requested',
	error: 'Select if pre-application advice has been requested',
	errorHref: '#preApplicationAdviceId',
	inlineErrorId: 'preApplicationAdviceId-error',
	options: {
		pins: 'Yes - PINS',
		council: 'Yes - Council',
		no: 'No'
	}
} as const;

export const PRE_APPLICATION_REFERENCE = {
	title: 'What is the pre-application reference?',
	error: 'Enter the pre-application reference',
	tooLong: 'Pre application advice reference must be less than 30 characters',
	noOptions: 'All pre-application cases are either withdrawn or already linked to an application.',
	pins: {
		inputId: 'preApplicationCaseId'
	},
	council: {
		inputId: 'preApplicationReference'
	}
} as const;

export const APPLICATION_CLASSIFICATION = {
	title: 'Is this a major or non-major application?',
	url: 'questions/major-or-non-major',
	error: 'Select whether this is a major or non-major application',
	errorHref: '#applicationClassification',
	inlineErrorId: 'applicationClassification-error',
	options: {
		major: 'Major',
		nonMajor: 'Non-major'
	}
} as const;

export const APPLICATION_TYPE = {
	error: 'Select the type of application',
	errorHref: '#applicationType',
	inlineErrorId: 'applicationType-error',
	options: {
		planningPermission: 'Planning permission',
		outlinePlanningPermissionSomeReserved: 'Outline planning permission with some matters reserved',
		outlinePlanningPermissionAllReserved: 'Outline planning permission with all matters reserved',
		approvalOfReservedMatters: 'Approval of reserved matters following outline approval',
		planningPermissionAndListedBuildingConsent:
			'Planning permission and listed building consent (LBC) for alterations, extension or demolition of a listed building'
	},
	pages: {
		application: {
			title: 'What type of application is it?',
			url: 'questions/application-type'
		},
		preApplication: {
			title: 'What type of application is this pre-application advice for?',
			url: 'questions/application-type'
		}
	}
} as const;

export const WHICH_PLANNING_AUTHORITY = {
	error: 'Enter the local planning authority',
	errorHref: '#lpaId',
	inlineErrorId: 'lpaId-error',
	secondaryError: 'Enter the secondary local planning authority',
	secondaryErrorHref: '#secondaryLpaId',
	secondaryInlineErrorId: 'secondaryLpaId-error',
	pages: {
		application: {
			title: 'Which local planning authority is this application related to?',
			url: 'questions/local-planning-authority'
		},
		preApplication: {
			title: 'Which local planning authority is this pre-application advice related to?',
			url: 'questions/local-planning-authority'
		}
	},
	secondaryPages: {
		application: {
			title: 'Which secondary local planning authority is this application related to?',
			url: 'questions/secondary-local-planning-authority'
		},
		preApplication: {
			title: 'Which secondary local planning authority is this pre-application advice related to?',
			url: 'questions/secondary-local-planning-authority'
		}
	}
} as const;

export const LPA_CONTACT_DETAILS = {
	pages: {
		primary: {
			title: "What are the local planning authority's contact details?",
			url: 'questions/lpa-contact-details'
		},
		secondary: {
			title: "What are the secondary local planning authority's contact details?",
			url: 'questions/secondary-lpa-contact-details'
		}
	}
} as const;

export const SECONDARY_LOCAL_PLANNING_AUTHORITY = {
	pages: {
		application: {
			title: 'Does this application have a secondary local planning authority?',
			url: '/s62a/cases/create-a-case/questions/has-secondary-local-planning-authority'
		},
		preApplication: {
			title: 'Does this pre-application advice have a secondary local planning authority?',
			url: '/s62a/cases/create-a-case/questions/has-secondary-local-planning-authority'
		}
	},
	error: 'Select yes if there is a secondary local planning authority',
	errorHref: '#hasSecondaryLpa',
	inlineErrorId: 'hasSecondaryLpa-error',
	options: {
		yes: 'Yes',
		no: 'No'
	}
} as const;

export const APPLICANT_USING_AGENT = {
	title: 'Is the applicant using an agent?',
	url: '/s62a/cases/create-a-case/questions/has-agent',
	error: 'Select yes if the applicant is using an agent',
	errorHref: '#hasAgent',
	inlineErrorId: 'hasAgent-error',
	options: {
		yes: 'Yes',
		no: 'No'
	}
} as const;

export const AGENT_ORGANISATION_NAME = {
	title: 'What is the name of the agent organisation?',
	url: '/s62a/cases/create-a-case/questions/add-agent-details',
	hint: 'Enter the name of the organisation acting as the agent, for example a planning consultancy or architectural firm',
	errors: {
		required: {
			message: 'Enter the agent organisation name',
			href: '#agentName',
			inlineId: 'agentName-error'
		},
		tooLong: {
			message: 'Agent organisation name must be 250 characters or less',
			href: '#agentName',
			inlineId: 'agentName-error'
		},
		invalidCharacters: {
			message: 'Agent organisation name must only include letters, spaces, hyphens, apostrophes, commas and numbers',
			href: '#agentName',
			inlineId: 'agentName-error'
		}
	}
} as const;

export const AGENT_ORGANISATION_ADDRESS = {
	title: 'What is the address of the agent organisation?',
	url: 'questions/agent-address'
} as const;

export const ADD_AGENT_CONTACT_DETAILS = {
	title: "What are the agent's contact details?",
	url: '/agent-contact'
} as const;

export const CHECK_AGENT_CONTACT_DETAILS = {
	title: 'Check agent contact details',
	url: 'questions/check-agent-contact-details',
	emptyText: 'No agent contacts found',
	headers: ['Name', 'Email', 'Phone number', 'Actions'],
	buttons: {
		addDetails: 'Add details',
		continue: 'Continue'
	}
} as const;

export const APPLICANT_TYPE = {
	title: 'Is the applicant an organisation or an individual?',
	url: 'questions/applicant-type',
	error: 'Select whether the applicant is an organisation or an individual',
	errorHref: '#applicantType',
	inlineErrorId: 'applicantType-error',
	options: { organisation: 'Organisation', individual: 'Individual' }
} as const;

export const ADD_APPLICANT_CONTACT_DETAILS = {
	title: "What are the applicant's contact details?",
	url: '/applicant-contact'
} as const;

export const CHECK_APPLICANT_CONTACT_DETAILS = {
	title: 'Check applicant contact details',
	url: 'questions/check-applicant-contact-details',
	hint: 'You can skip adding applicant contact details if you have an agent.',
	emptyText: 'No applicant contacts found',
	headers: ['Name', 'Email', 'Phone number', 'Actions']
} as const;

export const SITE_ADDRESS = { title: 'What is the site address?', url: 'questions/site-address' } as const;

export const CHECK_APPLICANT_ORGANISATIONS = {
	title: 'Check applicant organisation details',
	url: 'questions/check-applicant-details',
	emptyText: 'No applicants found',
	headers: ['Name', 'Address', 'Actions'],
	remove: 'Remove applicant organisation',
	warning: 'Removing this organisation will also remove any linked contacts. You will not be able to undo this.'
} as const;
export const APPLICANT_ORGANISATION_NAME = {
	title: 'What is the name of the applicant organisation?',
	url: '/applicant-organisation-name',
	required: 'Enter the name of the applicant organisation'
} as const;
export const APPLICANT_ORGANISATION_ADDRESS = {
	title: 'What is the address of the applicant organisation?',
	url: '/applicant-organisation-address'
} as const;

export const SITE_QUESTIONS = {
	address: SITE_ADDRESS,
	coordinates: { title: 'What are the coordinates of the site?', url: 'questions/site-coordinates' },
	area: { title: 'What is the area of the site?', url: 'questions/site-area' },
	description: { title: 'What is the description of the development?', url: 'questions/development-description' },
	notification: {
		title: 'When was the notification of intent submitted? (optional)',
		url: 'questions/date-notification-of-intent-submitted'
	},
	application: {
		title: 'When is the application expected to be submitted?',
		url: 'questions/expected-submission-date-application'
	},
	preApplication: {
		title: 'When is the pre-application advice expected to be submitted?',
		url: 'questions/expected-submission-date-application'
	}
} as const;

export const CHECK_ANSWERS = {
	title: 'Check your answers',
	url: '/s62a/cases/create-a-case/check-your-answers',
	questions: '/s62a/cases/create-a-case/questions/',
	submit: 'Accept & Submit',
	notStarted: 'Not started',
	connectedWarning: 'This will create a second case as part of the connected application.',
	rows: {
		phase: { key: 'Application phase', question: 'pre-application-or-application' },
		advice: { key: 'Pre-application advice requested?', question: 'advice-requested' },
		reference: { key: 'Pre-application reference', question: 'pre-application-reference' },
		classification: { key: 'Application classification', question: 'major-or-non-major' },
		type: { key: 'Application type', question: 'application-type' },
		primary: { key: 'Local planning authority name', question: 'local-planning-authority' },
		primaryContact: { key: 'Local planning authority contact', question: 'lpa-contact-details' },
		secondary: { key: 'Secondary local planning authority?', question: 'has-secondary-local-planning-authority' },
		secondaryName: { key: 'Secondary local planning authority name', question: 'secondary-local-planning-authority' },
		secondaryContact: { key: 'Secondary local planning authority contact', question: 'secondary-lpa-contact-details' },
		agent: { key: 'Agent?', question: 'has-agent' },
		agentName: { key: 'Agent organisation name', question: 'add-agent-details' },
		agentAddress: { key: 'Agent address', question: 'agent-address' },
		agentContacts: { key: 'Agent contacts', question: 'check-agent-contact-details' },
		applicantType: { key: 'Applicant type', question: 'applicant-type' },
		organisations: { key: 'Applicant organisations', question: 'check-applicant-details' },
		applicantContacts: { key: 'Applicant contacts', question: 'check-applicant-contact-details' },
		address: { key: 'Site address', question: 'site-address' },
		coordinates: { key: 'Site coordinates', question: 'site-coordinates' },
		area: { key: 'Site area', question: 'site-area' },
		description: { key: 'Development description', question: 'development-description' },
		notification: { key: 'Date notification submitted', question: 'date-notification-of-intent-submitted' },
		expected: { key: 'Expected submission date', question: 'expected-submission-date-application' }
	}
} as const;
