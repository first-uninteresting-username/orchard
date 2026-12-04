<script lang="ts">
	import { NotebookText } from 'lucide-svelte';

	let { onclick }: { onclick: () => void } = $props();
</script>

<button type="button" class="notes-fact" {onclick}>
	<NotebookText size={14} aria-hidden="true" />
	<span>Notes</span>
</button>

<style>
	.notes-fact {
		display: inline-flex;
		align-items: center;
		gap: 0.375rem;
		padding: 0;
		border: 0;
		background: none;
		font: inherit;
		color: var(--text-muted);
		cursor: pointer;
	}
	.notes-fact:hover {
		color: var(--text-default);
	}
</style>
