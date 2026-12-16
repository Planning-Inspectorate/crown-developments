import { describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { mockLogger } from '@planning-inspectorate/core/testing';
import { crownDevelopmentOdwInclude, type CrownDevelopmentOdwPayload } from './mappers/crown-development.mapper.ts';
import { captureCrownDevelopmentCases, publishCrownDevelopmentUpdates } from './publish-crown-development.ts';
import { casePayload } from './testing/crown-development.ts';
import type { ManageService } from '#service';

describe('Crown Development update publication', () => {
	it('should publish each changed case once with the complete current payload', async () => {
		const before = casePayload('one');
		const updated = casePayload('one', 'Updated');
		const other = casePayload('two', 'Updated');
		const db = {
			crownDevelopment: {
				findUnique: mock.fn(async ({ where }: { where: { id: string } }) => (where.id === 'one' ? updated : other))
			}
		};
		const odwPublisher = { publish: mock.fn(async () => {}) };
		const service = { db, logger: mockLogger(), odwPublisher } as unknown as ManageService;
		await publishCrownDevelopmentUpdates(service, ['one', 'one', 'two'], new Map([['one', before]]));
		assert.equal(odwPublisher.publish.mock.callCount(), 2);
		assert.deepEqual(odwPublisher.publish.mock.calls[0].arguments, ['crown-development', updated, 'update']);
		assert.deepEqual(odwPublisher.publish.mock.calls[1].arguments, ['crown-development', other, 'update']);
		assert.deepEqual(db.crownDevelopment.findUnique.mock.calls[0].arguments[0], {
			where: { id: 'one' },
			include: crownDevelopmentOdwInclude
		});
	});

	it('should not publish an audit-only change', async () => {
		const before = casePayload('one');
		const after = { ...before, updatedDate: new Date('2026-02-01') };
		const db = { crownDevelopment: { findUnique: mock.fn(async () => after) } };
		const odwPublisher = { publish: mock.fn(async () => {}) };
		const service = { db, logger: mockLogger(), odwPublisher } as unknown as ManageService;
		await publishCrownDevelopmentUpdates(service, ['one'], new Map([['one', before]]));
		assert.equal(odwPublisher.publish.mock.callCount(), 0);
	});

	it('should log lookup and publication errors and continue with other cases', async () => {
		const db = {
			crownDevelopment: {
				findUnique: mock.fn(async ({ where }: { where: { id: string } }) =>
					where.id === 'missing' ? null : casePayload(where.id)
				)
			}
		};
		const odwPublisher = {
			publish: mock.fn(async (_key: string, data: CrownDevelopmentOdwPayload) => {
				if (data.id === 'failed') throw new Error('bus failed');
			})
		};
		const logger = mockLogger();
		const service = { db, logger, odwPublisher } as unknown as ManageService;
		await publishCrownDevelopmentUpdates(service, ['missing', 'failed', 'ok']);
		assert.equal(logger.error.mock.callCount(), 2);
		assert.equal(odwPublisher.publish.mock.callCount(), 2);
		assert.equal(odwPublisher.publish.mock.calls[1].arguments[1].id, 'ok');
	});

	it('should capture complete case payloads and log capture failures', async () => {
		const original = casePayload('one');
		const db = { crownDevelopment: { findMany: mock.fn(async () => [original]) } };
		const logger = mockLogger();
		const service = { db, logger } as unknown as ManageService;
		const where = { id: 'one' };
		assert.deepEqual(await captureCrownDevelopmentCases(service, where), new Map([['one', original]]));
		assert.deepEqual(db.crownDevelopment.findMany.mock.calls[0].arguments[0], {
			where,
			include: crownDevelopmentOdwInclude
		});
		db.crownDevelopment.findMany.mock.mockImplementationOnce(async () => {
			throw new Error('database unavailable');
		});
		assert.equal(await captureCrownDevelopmentCases(service, where), undefined);
		assert.equal(logger.error.mock.callCount(), 1);
	});
});
