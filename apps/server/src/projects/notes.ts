import { BadRequestException } from '@nestjs/common';

export function normalizeNotes(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'string') throw new BadRequestException('Notes must be a string');
  return value.trim() ? value.replace(/\s+$/, '') : null;
}

export function notesAuditMetadata(previous: string | null, next: string | null) {
  return { notesLength: [previous?.length ?? 0, next?.length ?? 0] };
}
