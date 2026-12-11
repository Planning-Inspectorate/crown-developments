import assert from 'assert';
import { describe, it } from 'node:test';
import {
	getApplicationStatus,
	APPLICATION_PUBLISH_STATUS,
	fetchPublishedApplication,
	fetchPublishedS62aApplication
} from './applications.ts';

describe('getApplicationStatus', () => {
	const now = new Date('2025-12-22T00:00:00.000Z');

	it('should return ACTIVE when withdrawnDate is an invalid date object', () => {
		const withdrawnDate = new Date('invalid-date');
		assert.strictEqual(getApplicationStatus(withdrawnDate, now), APPLICATION_PUBLISH_STATUS.ACTIVE);
	});

	it('should return ACTIVE when withdrawnDate is a string', () => {
		const withdrawnDate = '2025-12-22';
		assert.strictEqual(getApplicationStatus(withdrawnDate, now), APPLICATION_PUBLISH_STATUS.ACTIVE);
	});

	it('should return WITHDRAWN when withdrawnDate is less than one year before now', (context) => {
		context.mock.timers.enable({ api: ['DATE'], now: new Date('2025-02-23T00:00:00.000Z') });
		const withdrawnDate = new Date('2025-02-22T00:00:00.000Z');
		assert.strictEqual(getApplicationStatus(withdrawnDate, now), APPLICATION_PUBLISH_STATUS.WITHDRAWN);
	});

	it('should return EXPIRED when withdrawnDate is more than one year before now', (context) => {
		context.mock.timers.enable({ api: ['DATE'], now: new Date('2025-02-23T00:00:00.000Z') });
		const withdrawnDate = new Date('2024-02-22T23:59:59.000Z');
		assert.strictEqual(getApplicationStatus(withdrawnDate, now), APPLICATION_PUBLISH_STATUS.EXPIRED);
	});

	it('should return ACTIVE when withdrawnDate is in the future', (context) => {
		context.mock.timers.enable({ api: ['DATE'], now: new Date('2025-02-23T00:00:00.000Z') });
		const withdrawnDate = new Date('2026-05-01T00:00:00.000Z');
		assert.strictEqual(getApplicationStatus(withdrawnDate, now), APPLICATION_PUBLISH_STATUS.ACTIVE);
	});
});

describe('fetchPublishedApplication', () => {
	it('should return null when no application matches the given id', async () => {
		const db = {
			crownDevelopment: {
				findUnique: async () => null
			}
		};
		const result = await fetchPublishedApplication({ db, id: 'non-existent-id', args: {} });
		assert.strictEqual(result, null);
	});

	it('should add default where clause when args.where is undefined', async () => {
		const fixedDate = new Date('2025-12-22T00:00:00.000Z');
		const OriginalDate = global.Date;
		global.Date = class extends OriginalDate {
			constructor(...args) {
				super(...args);
				if (args.length === 0) return fixedDate;
			}
			static now() {
				return fixedDate.getTime();
			}
		};

		const db = {
			crownDevelopment: {
				findUnique: async (args) => {
					assert.deepStrictEqual(args.where, {
						id: 'app-4',
						publishDate: { lte: fixedDate }
					});
					return null;
				}
			}
		};
		await fetchPublishedApplication({ db, id: 'app-4', args: {} });

		global.Date = OriginalDate;
	});

	it('should override id in where clause when args.where.id is already set', async () => {
		const db = {
			crownDevelopment: {
				findUnique: async (args) => {
					assert.strictEqual(args.where.id, 'app-5');
					return null;
				}
			}
		};
		await fetchPublishedApplication({ db, id: 'app-5', args: { where: { id: 'other-id' } } });
	});
});

describe('fetchPublishedS62aApplication', () => {
	it('should return null when no S62a application matches the given id', async () => {
		const db = {
			s62aCase: {
				findUnique: async () => null
			}
		};
		const result = await fetchPublishedS62aApplication({ db, id: 'non-existent-id', args: {} });
		assert.strictEqual(result, null);
	});

	it('should add default where clause and include S62aDates and the shared details when args.select is undefined', async () => {
		const fixedDate = new Date('2025-12-22T00:00:00.000Z');
		const OriginalDate = global.Date;
		global.Date = class extends OriginalDate {
			constructor(...args) {
				super(...args);
				if (args.length === 0) return fixedDate;
			}
			static now() {
				return fixedDate.getTime();
			}
		};

		const db = {
			s62aCase: {
				findUnique: async (args) => {
					assert.deepStrictEqual(args.where, {
						id: 's62a-1',
						S62aDates: {
							publishDate: { lte: fixedDate }
						},
						AND: [{ OR: [{ publishedToLegacyGovUk: false }, { publishedToLegacyGovUk: null }] }]
					});
					assert.deepStrictEqual(args.include, {
						S62aDates: true,
						SharedDetails: { include: { S62aSharedDates: true } }
					});
					return null;
				}
			}
		};
		await fetchPublishedS62aApplication({ db, id: 's62a-1', args: {} });

		global.Date = OriginalDate;
	});

	it('should keep a caller-supplied SharedDetails include and add the shared dates to it', async () => {
		const db = {
			s62aCase: {
				findUnique: async (args) => {
					assert.deepStrictEqual(args.include, {
						S62aDates: true,
						SharedDetails: { include: { Lpa: true, S62aSharedDates: true } }
					});
					return null;
				}
			}
		};

		await fetchPublishedS62aApplication({
			db,
			id: 's62a-4',
			args: { include: { SharedDetails: { include: { Lpa: true } } } }
		});
	});

	it('should inject withdrawnDate into the SharedDetails nested select when args.select is provided', async () => {
		const fixedDate = new Date('2025-12-22T00:00:00.000Z');
		const OriginalDate = global.Date;
		global.Date = class extends OriginalDate {
			constructor(...args) {
				super(...args);
				if (args.length === 0) return fixedDate;
			}
			static now() {
				return fixedDate.getTime();
			}
		};

		const db = {
			s62aCase: {
				findUnique: async (args) => {
					assert.deepStrictEqual(args.select, {
						id: true,
						name: true,
						SharedDetails: {
							select: {
								S62aSharedDates: { select: { withdrawnDate: true } }
							}
						}
					});
					return null;
				}
			}
		};

		await fetchPublishedS62aApplication({
			db,
			id: 's62a-2',
			args: {
				select: { id: true, name: true }
			}
		});

		global.Date = OriginalDate;
	});

	it('should merge withdrawnDate with existing SharedDetails and shared dates selects if provided', async () => {
		const fixedDate = new Date('2025-12-22T00:00:00.000Z');
		const OriginalDate = global.Date;
		global.Date = class extends OriginalDate {
			constructor(...args) {
				super(...args);
				if (args.length === 0) return fixedDate;
			}
			static now() {
				return fixedDate.getTime();
			}
		};

		const db = {
			s62aCase: {
				findUnique: async (args) => {
					assert.deepStrictEqual(args.select, {
						id: true,
						S62aDates: { select: { publishDate: true } },
						SharedDetails: {
							select: {
								description: true,
								S62aSharedDates: { select: { decisionDate: true, withdrawnDate: true } }
							}
						}
					});
					return null;
				}
			}
		};

		await fetchPublishedS62aApplication({
			db,
			id: 's62a-3',
			args: {
				select: {
					id: true,
					S62aDates: { select: { publishDate: true } },
					SharedDetails: {
						select: { description: true, S62aSharedDates: { select: { decisionDate: true } } }
					}
				}
			}
		});

		global.Date = OriginalDate;
	});

	it('should keep a caller selecting every shared date', async () => {
		const db = {
			s62aCase: {
				findUnique: async (args) => {
					assert.deepStrictEqual(args.select.SharedDetails, { select: { S62aSharedDates: true } });
					return null;
				}
			}
		};

		await fetchPublishedS62aApplication({
			db,
			id: 's62a-5',
			args: { select: { id: true, SharedDetails: { select: { S62aSharedDates: true } } } }
		});
	});

	it('should override id in where clause when args.where.id is already set', async () => {
		const db = {
			s62aCase: {
				findUnique: async (args) => {
					assert.strictEqual(args.where.id, 's62a-5');
					return null;
				}
			}
		};
		await fetchPublishedS62aApplication({ db, id: 's62a-5', args: { where: { id: 'other-id' } } });
	});

	it('should exclude cases published on the legacy GOV.UK service, keeping those where the flag is null', async () => {
		const db = {
			s62aCase: {
				findUnique: async (args) => {
					assert.deepStrictEqual(args.where.AND, [
						{ OR: [{ publishedToLegacyGovUk: false }, { publishedToLegacyGovUk: null }] }
					]);
					return null;
				}
			}
		};
		await fetchPublishedS62aApplication({ db, id: 's62a-6', args: {} });
	});

	it('should keep a caller-supplied AND clause alongside the legacy exclusion', async () => {
		const callerClause = { reference: 'S62A/2026/0001' };
		const db = {
			s62aCase: {
				findUnique: async (args) => {
					assert.deepStrictEqual(args.where.AND, [
						callerClause,
						{ OR: [{ publishedToLegacyGovUk: false }, { publishedToLegacyGovUk: null }] }
					]);
					return null;
				}
			}
		};
		await fetchPublishedS62aApplication({ db, id: 's62a-7', args: { where: { id: 's62a-7', AND: callerClause } } });
	});
});
