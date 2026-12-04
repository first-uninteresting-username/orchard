import { Marked } from 'marked';
import { escapeHtml, safeHttpUrl } from './html';

const notes = new Marked({
	gfm: true,
	breaks: true,
	renderer: {
		html: ({ text }) => escapeHtml(text),
		link({ href, tokens }) {
			const url = safeHttpUrl(href);
			const label = this.parser.parseInline(tokens);
			return url
				? `<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer nofollow">${label}</a>`
				: label;
		},
		image: ({ text }) => escapeHtml(text)
	}
});

export function renderNotes(markdown: string | null | undefined): string {
	const text = (markdown ?? '').trim();
	return text ? (notes.parse(text, { async: false }) as string) : '';
}
