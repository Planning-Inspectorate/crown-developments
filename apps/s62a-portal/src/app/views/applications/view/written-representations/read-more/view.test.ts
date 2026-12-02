import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { configureNunjucks } from '../../../../../nunjucks.ts';

const currentUrl = '/applications/case-id/written-representations';

function renderAttachmentLinks(documents: unknown[], usesBlobStorage = true): string[] {
	const html = configureNunjucks().render('read-more/view.njk', {
		config: { manifest: {} },
		currentUrl,
		usesBlobStorage,
		representationViewModel: { representationReference: 'AAAAA-BBBBB', hasAcceptedAttachments: true },
		documents
	});
	const list = html.slice(
		html.indexOf('pins-document-list'),
		html.indexOf('</ul>', html.indexOf('pins-document-list'))
	);
	return [...list.matchAll(/<a[\s\S]*?<\/a>/g)].map((match) => match[0].replace(/\s+/g, ' '));
}

describe('written representations read more view', () => {
	describe('attachment links', () => {
		it('should open files that can be viewed in the browser in a new tab', () => {
			const [link] = renderAttachmentLinks([
				{ id: 'd1', name: 'plan.pdf', type: 'PDF', size: '2 KB', isPreview: true }
			]);

			assert.match(link, /href="\/applications\/case-id\/written-representations\/AAAAA-BBBBB\/d1\?preview=true"/);
			assert.match(link, /target="_blank"/);
			assert.match(link, /plan\.pdf \(PDF, 2 KB\) \(opens in new tab\)/);
		});

		it('should download files that cannot be viewed in the browser, without saying they open in a new tab', () => {
			const [link] = renderAttachmentLinks([
				{ id: 'd2', name: 'notes.docx', type: 'DOCX', size: '1 KB', isPreview: false }
			]);

			assert.match(link, /href="\/applications\/case-id\/written-representations\/AAAAA-BBBBB\/d2"/);
			assert.doesNotMatch(link, /preview=true/);
			assert.doesNotMatch(link, /target=/);
			assert.doesNotMatch(link, /opens in new tab/);
			assert.match(link, /notes\.docx \(DOCX, 1 KB\) <\/a>/);
		});

		it('should label each attachment on the same page by its own file type', () => {
			const links = renderAttachmentLinks([
				{ id: 'd1', name: 'plan.pdf', type: 'PDF', size: '2 KB', isPreview: true },
				{ id: 'd2', name: 'notes.docx', type: 'DOCX', size: '1 KB', isPreview: false }
			]);

			assert.strictEqual(links.length, 2);
			assert.match(links[0], /\(opens in new tab\)/);
			assert.doesNotMatch(links[1], /\(opens in new tab\)/);
		});

		it('should keep the existing links when blob storage is not used', () => {
			const [link] = renderAttachmentLinks(
				[{ id: 'd3', name: 'notes.docx', type: 'DOCX', size: '1 KB', isPreview: false }],
				false
			);

			assert.match(link, /target="_blank"/);
			assert.match(link, /\(opens in new window\)/);
		});
	});
});
