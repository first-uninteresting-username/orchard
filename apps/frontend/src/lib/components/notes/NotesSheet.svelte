<script lang="ts">
	import { Pencil } from 'lucide-svelte';
	import { Button, Textarea } from '$lib/components/ui';
	import Sheet from '$lib/components/ui/Sheet.svelte';
	import { renderNotes } from '$lib/utils/markdown';

	let {
		open = $bindable(false),
		name,
		notes = null,
		canEdit = true,
		onSave
	}: {
		open?: boolean;
		name: string;
		notes?: string | null;
		canEdit?: boolean;
		onSave: (notes: string | null) => Promise<boolean>;
	} = $props();

	let editing = $state(false);
	let draft = $state('');
	let saving = $state(false);
	let wasOpen = false;

	const html = $derived(renderNotes(notes));
	const changed = $derived((draft.trim() ? draft.trimEnd() : '') !== (notes ?? ''));

	$effect(() => {
		if (open && !wasOpen) {
			editing = canEdit && !notes;
			draft = notes ?? '';
		}
		wasOpen = open;
	});

	function startEditing() {
		draft = notes ?? '';
		editing = true;
	}

	async function save() {
		saving = true;
		try {
			if (await onSave(draft.trim() ? draft : null)) editing = false;
		} finally {
			saving = false;
		}
	}

	function cancel() {
		if (notes) editing = false;
		else open = false;
	}
</script>

<Sheet bind:open title="Notes" description={name} size="lg">
	{#if editing}
		<div class="notes-edit">
			<Textarea
				bind:value={draft}
				rows={14}
				autoGrow
				maxRows={32}
				mono
				aria-label="Notes"
				placeholder={'How it is set up, where its data lives, how to recover it, what not to touch.\n\nMarkdown works.'}
			/>
			<p class="notes-hint">
				Markdown. Visible to everyone with access to this project and to agents. Never store secrets
				here.
			</p>
		</div>
	{:else if html}
		<div class="notes-body">{@html html}</div>
	{:else}
		<p class="notes-empty">No notes yet.</p>
	{/if}

	{#snippet footer()}
		<div class="notes-actions">
			{#if editing}
				<Button variant="ghost" onclick={cancel} disabled={saving}>Cancel</Button>
				<Button variant="primary" onclick={save} loading={saving} disabled={!changed}>
					Save notes
				</Button>
			{:else if canEdit}
				<Button icon={Pencil} onclick={startEditing}>Edit notes</Button>
			{/if}
		</div>
	{/snippet}
</Sheet>

<style>
	.notes-edit {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}
	.notes-hint,
	.notes-empty {
		margin: 0;
		font-size: var(--text-footnote);
		color: var(--text-muted);
	}
	.notes-actions {
		display: flex;
		justify-content: flex-end;
		gap: 0.5rem;
		width: 100%;
	}
	.notes-body {
		font-size: var(--text-callout);
		line-height: 1.6;
		color: var(--text-default);
		overflow-wrap: anywhere;
	}
	.notes-body :global(:is(p, ul, ol, pre, blockquote, table)) {
		margin: 0 0 0.75rem;
	}
	.notes-body :global(:is(h1, h2, h3, h4)) {
		margin: 1.25rem 0 0.5rem;
		font-size: var(--text-body);
		font-weight: var(--font-weight-semibold);
	}
	.notes-body :global(h1) {
		font-size: var(--text-headline);
	}
	.notes-body :global(:first-child) {
		margin-top: 0;
	}
	.notes-body :global(:is(ul, ol)) {
		padding-left: 1.25rem;
	}
	.notes-body :global(ul) {
		list-style: disc;
	}
	.notes-body :global(ol) {
		list-style: decimal;
	}
	.notes-body :global(a) {
		color: var(--text-link);
		text-decoration: underline;
		text-underline-offset: 2px;
	}
	.notes-body :global(code) {
		font-family: var(--font-mono);
		font-size: 0.9em;
		padding: 0.1em 0.3em;
		border-radius: var(--radius-xs);
		background: var(--bg-sunken);
	}
	.notes-body :global(pre) {
		padding: 0.75rem 1rem;
		border-radius: var(--radius-md);
		background: var(--bg-sunken);
		overflow-x: auto;
	}
	.notes-body :global(pre code) {
		padding: 0;
		background: none;
	}
	.notes-body :global(blockquote) {
		padding: 0.5rem 0.75rem;
		border: 1px solid var(--border-default);
		border-radius: var(--radius-md);
		color: var(--text-muted);
	}
	.notes-body :global(table) {
		border-collapse: collapse;
	}
	.notes-body :global(:is(th, td)) {
		padding: 0.25rem 0.75rem;
		border: 1px solid var(--border-default);
		text-align: left;
	}
	.notes-body :global(hr) {
		margin: 1rem 0;
		border: 0;
		border-top: 1px solid var(--border-default);
	}
</style>
