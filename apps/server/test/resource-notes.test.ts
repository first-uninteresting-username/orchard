import assert from 'node:assert/strict';
import test from 'node:test';
import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { DeploymentsService } from '../src/projects/deployments.service';
import { DatabasesService } from '../src/projects/databases.service';
import { JobsService } from '../src/jobs/jobs.service';
import { normalizeNotes, notesAuditMetadata } from '../src/projects/notes';

test('normalizeNotes keeps Markdown as written apart from trailing whitespace', () => {
  assert.equal(normalizeNotes('    indented code\n- item\n\n'), '    indented code\n- item');
  assert.equal(normalizeNotes('# Runbook'), '# Runbook');
});

test('normalizeNotes clears on null, undefined and blank text', () => {
  assert.equal(normalizeNotes(null), null);
  assert.equal(normalizeNotes(undefined), null);
  assert.equal(normalizeNotes(''), null);
  assert.equal(normalizeNotes(' \n\t '), null);
});

test('normalizeNotes rejects anything that is not a string', () => {
  for (const value of [42, true, { text: 'x' }, ['x']]) {
    assert.throws(() => normalizeNotes(value), BadRequestException);
  }
});

test('the audit entry records lengths, never the text', () => {
  const metadata = notesAuditMetadata('db password is hunter2', null);
  assert.deepEqual(metadata, { notesLength: [22, 0] });
  assert.ok(!JSON.stringify(metadata).includes('hunter2'));
});

function editors(canEdit: boolean) {
  const audits: any[] = [];
  return {
    audits,
    usersService: { findOrCreateByClerkId: async () => ({ id: 'user', email: 'u@x' }) },
    authz: {
      requireProjectEdit: async () => {
        if (!canEdit) throw new ForbiddenException('Your role does not allow you to edit');
      }
    },
    audit: { log: (entry: any) => audits.push(entry) }
  };
}

function deploymentHarness(canEdit: boolean, exists = true) {
  const row = {
    id: 'dep',
    name: 'web',
    displayName: null,
    notes: null as string | null,
    projectId: 'project',
    project: { organizationId: 'org' }
  };
  const deps = editors(canEdit);
  const service = Object.create(DeploymentsService.prototype) as any;
  Object.assign(service, deps, {
    prisma: {
      deployment: {
        findUnique: async () => (exists ? row : null),
        update: async ({ data }: any) => Object.assign(row, data)
      }
    },
    getDeployment: async () => row
  });
  return { service, row, audits: deps.audits };
}

test('an editor sets and clears deployment notes', async () => {
  const { service, row, audits } = deploymentHarness(true);
  const result = await service.updateDeploymentNotes('dep', '## Data\nLives on /mnt/hdd', 'clerk');
  assert.equal(result.notes, '## Data\nLives on /mnt/hdd');
  assert.equal(audits[0].action, 'deployment.notes_updated');
  assert.deepEqual(audits[0].metadata, { notesLength: [0, 25] });

  await service.updateDeploymentNotes('dep', '  ', 'clerk');
  assert.equal(row.notes, null);
});

test('a viewer cannot change deployment notes', async () => {
  const { service, row } = deploymentHarness(false);
  await assert.rejects(service.updateDeploymentNotes('dep', 'x', 'clerk'), ForbiddenException);
  assert.equal(row.notes, null);
});

test('notes on an unknown deployment answer 404', async () => {
  const { service } = deploymentHarness(true, false);
  await assert.rejects(service.updateDeploymentNotes('dep', 'x', 'clerk'), NotFoundException);
});

function databaseHarness(canEdit: boolean) {
  const row = {
    id: 'db',
    name: 'main',
    notes: 'old' as string | null,
    dbPassword: 'secret',
    projectId: 'project',
    project: { organizationId: 'org' }
  };
  const deps = editors(canEdit);
  const service = Object.create(DatabasesService.prototype) as any;
  Object.assign(service, deps, {
    prisma: {
      database: {
        findUnique: async () => row,
        update: async ({ data }: any) => ({ ...Object.assign(row, data) })
      }
    }
  });
  return { service, row, audits: deps.audits };
}

test('an editor replaces database notes and the password stays sealed', async () => {
  const { service, audits } = databaseHarness(true);
  const result = await service.updateDatabaseNotes('db', 'Restore with pg_restore', 'clerk');
  assert.equal(result.notes, 'Restore with pg_restore');
  assert.equal(result.dbPassword, null);
  assert.equal(audits[0].action, 'database.notes_updated');
  assert.deepEqual(audits[0].metadata, { notesLength: [3, 23] });
});

test('a viewer cannot change database notes', async () => {
  const { service, row } = databaseHarness(false);
  await assert.rejects(service.updateDatabaseNotes('db', 'x', 'clerk'), ForbiddenException);
  assert.equal(row.notes, 'old');
});

test('job notes are stored, returned with the job and announced', async () => {
  const row: any = {
    id: 'job',
    name: 'nightly',
    notes: null,
    projectId: 'project',
    project: { id: 'project', organizationId: 'org' }
  };
  const events: any[] = [];
  const service = Object.create(JobsService.prototype) as any;
  Object.assign(service, {
    prisma: {
      job: {
        findUnique: async () => row,
        update: async ({ data }: any) => Object.assign(row, data)
      }
    },
    orgEvents: { emit: (e: any) => events.push(e) },
    getJobDetail: async () => ({ id: row.id, name: row.name, notes: row.notes, steps: [] })
  });

  const { previous, job } = await service.updateNotes('job', 'Runs after backups');
  assert.equal(previous, null);
  assert.equal(job.notes, 'Runs after backups');
  assert.deepEqual(events, [
    { organizationId: 'org', type: 'job.changed', id: 'job', projectId: 'project' }
  ]);
});

test('serialized jobs carry their notes', () => {
  const service = Object.create(JobsService.prototype) as JobsService;
  const out = service.serializeJob({ id: 'job', name: 'n', notes: 'hello', runs: [] });
  assert.equal(out.notes, 'hello');
  assert.equal(service.serializeJob({ id: 'job', name: 'n', runs: [] }).notes, null);
});
