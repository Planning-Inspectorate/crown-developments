export const HEADER = {
	organisationName: 'Planning Inspectorate',
	serviceName: 'Manage Section 62A applications',

	links: {
		allCases: {
			text: 'All cases',
			href: '/s62a/cases'
		},
		createNewCase: {
			text: 'Create new case',
			href: '/s62a/cases/create-a-case/questions/pre-application-or-application'
		},
		signOut: {
			text: 'Sign out',
			href: '/auth/signout'
		},
		feedback: {
			text: 'give your feedback (opens in new tab)',
			href: 'https://forms.cloud.microsoft/e/DeXLbhNrBn'
		}
	},

	phaseBanner: {
		tag: 'Beta',
		text: 'This is a new service. Help us improve it and'
	}
} as const;
