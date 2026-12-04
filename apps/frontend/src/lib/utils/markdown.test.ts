import assert from 'node:assert/strict';
import test from 'node:test';
import { renderNotes } from './markdown';

test('renders Markdown structure', () => {
	const html = renderNotes('## Data\n- lives on `/mnt/hdd`\n\n```\nmount -a\n```');
	assert.match(html, /<h2>Data<\/h2>/);
	assert.match(html, /<li>lives on <code>\/mnt\/hdd<\/code><\/li>/);
	assert.match(html, /<pre><code>mount -a/);
});

test('escapes raw HTML instead of rendering it', () => {
	const html = renderNotes('<script>alert(1)</script>\n\n<img src=x onerror=alert(1)>');
	assert.ok(!html.includes('<script'));
	assert.ok(!html.includes('<img'));
	assert.match(html, /&lt;script&gt;/);
});

test('keeps http links, opening them in a new tab, and drops other schemes', () => {
	const ok = renderNotes('[docs](https://example.com/a?b=1&c=2)');
	assert.match(
		ok,
		/<a href="https:\/\/example.com\/a\?b=1&amp;c=2" target="_blank" rel="noopener noreferrer nofollow">docs<\/a>/
	);
	const bad = renderNotes('[click](javascript:alert(1)) [mail](mailto:a@b.c)');
	assert.ok(!bad.includes('<a'));
	assert.match(bad, /click/);
});

test('never loads remote images', () => {
	const html = renderNotes('![diagram](https://tracker.example/pixel.png)');
	assert.ok(!html.includes('<img'));
	assert.match(html, /diagram/);
});

test('blank notes render nothing', () => {
	assert.equal(renderNotes(null), '');
	assert.equal(renderNotes('  \n '), '');
});
