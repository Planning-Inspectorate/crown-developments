import { SECONDARY_LOCAL_PLANNING_AUTHORITY } from '../../page-strings/create-case.strings.ts';
import type { PageManager } from '../../page-objects/page-manager.index.ts';
import type { CreateCaseJourney } from '../../types/create-case-journey.type.ts';
import type { CreateCaseCapturedAnswers } from '../../types/create-case-answers.type.ts';
import type { PageValidation } from '../../types/page-options.type.ts';

export async function completeLpaDetails(
	manager: PageManager,
	journey: CreateCaseJourney,
	pageValidation: PageValidation
): Promise<
	Pick<
		CreateCaseCapturedAnswers,
		| 'localPlanningAuthority'
		| 'lpaContactDetails'
		| 'hasSecondaryLocalPlanningAuthority'
		| 'secondaryLocalPlanningAuthority'
		| 'secondaryLpaContactDetails'
	>
> {
	const next = () => manager.common.actions.clickActionButton('continue');

	const authority = manager.whichPlanningAuthority;
	const contact = manager.lpaContactDetail;
	const secondary = manager.secondaryPlanningAuthority;
	const { variant, hasSecondaryLocalPlanningAuthority } = journey;

	async function completeAuthority(kind: 'primary' | 'secondary', excluded?: string) {
		const primary = kind === 'primary';
		await authority.assertions.isPageDisplayed({ variant, whichPlanningAuthorityType: kind, pageValidation });
		const list = primary ? authority.WhichPlanningAuthorityListbox : authority.secondaryLocalPlanningAuthorityListbox;
		const name =
			primary && journey.localPlanningAuthority
				? await list.actions.selectDropListOption('specific', journey.localPlanningAuthority)
				: await list.actions.selectDropListOption('autoRandom', { excludedOptions: excluded ? [excluded] : [] });
		await authority.assertions.hasPlanningAuthorityValue(name, { whichPlanningAuthorityType: kind });
		await next();
		await contact.assertions.isPageDisplayed({ localPlanningAuthorityContactDetailsType: kind, pageValidation });
		const fields = primary ? contact.contactDetails : contact.secondaryContactDetails;
		const details = await fields.actions.enterGeneratedContactDetails(
			primary ? journey.lpaContactDetails : journey.secondaryLpaContactDetails,
			{ role: primary ? 'lpa' : 'secondarylpa', number: 1 }
		);
		await fields.assertions.hasContactDetailsValues(details);
		await next();
		return { name, details };
	}
	const first = await completeAuthority('primary');
	await secondary.assertions.isPageDisplayed({ variant, pageValidation });
	await secondary.actions.selectSecondaryLPAOption(hasSecondaryLocalPlanningAuthority);
	await secondary.assertions.hasSelectedRadioButton(hasSecondaryLocalPlanningAuthority);
	await next();
	const second =
		hasSecondaryLocalPlanningAuthority === 'yes' ? await completeAuthority('secondary', first.name) : undefined;
	return {
		localPlanningAuthority: first.name,
		lpaContactDetails: first.details,
		hasSecondaryLocalPlanningAuthority: SECONDARY_LOCAL_PLANNING_AUTHORITY.options[hasSecondaryLocalPlanningAuthority],
		secondaryLocalPlanningAuthority: second?.name,
		secondaryLpaContactDetails: second?.details
	};
}
