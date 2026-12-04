import { apiFetch, toasts } from '$lib/stores';

export type NotesTarget = 'deployments' | 'databases' | 'jobs';

export async function saveNotes(
	target: NotesTarget,
	id: string,
	notes: string | null
): Promise<{ ok: true; notes: string | null } | { ok: false }> {
	try {
		const response = await apiFetch(`/apiv1/${target}/${id}/notes`, {
			method: 'PATCH',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ notes })
		});
		const data = await response.json().catch(() => ({}));
		if (!response.ok) throw new Error(data.message || "Couldn't save notes");
		toasts.add({ title: notes ? 'Notes saved' : 'Notes cleared', color: 'success' });
		return { ok: true, notes: data.notes ?? null };
	} catch (e) {
		toasts.add({
			title: "Couldn't save notes",
			description: e instanceof Error ? e.message : undefined,
			color: 'error'
		});
		return { ok: false };
	}
}
