import type { DateField } from '../page-utilities/generate.utility.ts';
import type { SiteCoordinates } from '../page-components/coordinates.component.ts';
import type { UkAddress } from './component-types/address.type.ts';

export type SiteDetails = {
	address: UkAddress;
	coordinates: SiteCoordinates;
	area: { unit: 'hectares' | 'squareMetres'; value: string } | null;
	description: string;
	notification: DateField | null;
	expectedSubmission: DateField;
};
export type SiteInput = Partial<Omit<SiteDetails, 'address'>> & { address?: Partial<UkAddress> };
