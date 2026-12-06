import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCsvDocument,
  escapeSpreadsheetCell,
  filterSubmissions,
  formatReadableTimestamp,
  hasAnyFormInput,
  removeSubmissionById,
  validateField,
  validateForm,
} from './formValidation.ts';
import type { FormSubmission } from '../types/form.ts';

test('formatReadableTimestamp formats ISO timestamps cleanly like Dec 6, 2026, 6:26 PM', () => {
  const formatted = formatReadableTimestamp('2026-12-06T11:26:52.574Z', 'Asia/Jakarta');
  assert.equal(formatted, 'Dec 6, 2026, 6:26 PM');
  assert.equal(formatReadableTimestamp('Dec 6, 2026, 6:23 PM'), 'Dec 6, 2026, 6:23 PM');
});

test('requires name and rejects whitespace-only or single-char names', () => {
  assert.ok(validateField('name', '') !== undefined);
  assert.ok(validateField('name', '   ') !== undefined);
  assert.ok(validateField('name', 'A') !== undefined);
  assert.equal(validateField('name', '  Budi Santoso  '), undefined);
});

test('allows optional fields nim, univ, and kelas to be empty', () => {
  const result = validateForm({
    name: 'Andi Pratama',
    nim: '',
    univ: '',
    kelas: '',
  });
  assert.equal(result.valid, true);
  assert.deepEqual(result.errors, {});
  assert.deepEqual(result.normalized, {
    name: 'Andi Pratama',
    nim: '',
    univ: '',
    kelas: '',
  });
});

test('validates optional nim format when provided', () => {
  assert.equal(validateField('nim', '13522048'), undefined);
  assert.equal(validateField('nim', 'A11.2022/14001-B'), undefined);
  assert.ok(validateField('nim', '13522<script>') !== undefined);
});

test('validateForm catches missing required name even when optional fields are filled', () => {
  const result = validateForm({
    name: '   ',
    nim: '210411100123',
    univ: 'Universitas Indonesia',
    kelas: 'IF-45-01',
  });
  assert.equal(result.valid, false);
  assert.ok(result.errors.name);
  assert.equal(result.errors.nim, undefined);
});

test('hasAnyFormInput detects empty vs populated forms', () => {
  assert.equal(hasAnyFormInput({ name: '', nim: '  ', univ: '', kelas: '' }), false);
  assert.equal(hasAnyFormInput({ name: '', nim: '', univ: 'ITB', kelas: '' }), true);
});

test('escapeSpreadsheetCell neutralizes formula injection prefixes', () => {
  assert.equal(escapeSpreadsheetCell('=CMD("calc")'), '\'=CMD("calc")');
  assert.equal(escapeSpreadsheetCell('+SUM(A1:A2)'), '\'+SUM(A1:A2)');
  assert.equal(escapeSpreadsheetCell('-100'), '\'-100');
  assert.equal(escapeSpreadsheetCell('@import'), '\'@import');
  assert.equal(escapeSpreadsheetCell('Siti Nurhaliza'), 'Siti Nurhaliza');
});

test('buildCsvDocument escapes quotes and formula payloads cleanly', () => {
  const rows: FormSubmission[] = [
    {
      id: 'RES-101',
      timestamp: '2026-12-06T10:00:00.000Z',
      name: 'Rina "Rin" Wijaya',
      nim: '13521001',
      univ: 'ITB',
      kelas: '=IF-01',
      syncedToGoogleSheet: true,
      syncTarget: 'local_sheet',
    },
  ];
  const csv = buildCsvDocument(rows);
  assert.ok(csv.includes('"Rina ""Rin"" Wijaya"'));
  assert.ok(csv.includes('"\'=IF-01"'));
});

test('filterSubmissions filters across name, nim, univ, and kelas', () => {
  const rows: FormSubmission[] = [
    {
      id: 'RES-101',
      timestamp: '2026-12-06T10:00:00.000Z',
      name: 'Siti Nurhaliza',
      nim: '2206012345',
      univ: 'Universitas Indonesia',
      kelas: 'CS-A',
      syncedToGoogleSheet: true,
      syncTarget: 'local_sheet',
    },
    {
      id: 'RES-102',
      timestamp: '2026-12-06T10:05:00.000Z',
      name: 'Budi Santoso',
      nim: '13522048',
      univ: 'Institut Teknologi Bandung',
      kelas: 'IF-31',
      syncedToGoogleSheet: true,
      syncTarget: 'local_sheet',
    },
  ];
  assert.equal(filterSubmissions(rows, 'bandung').length, 1);
  assert.equal(filterSubmissions(rows, '220601').length, 1);
  assert.equal(filterSubmissions(rows, 'IF-31').length, 1);
  assert.equal(filterSubmissions(rows, '').length, 2);
});

test('removeSubmissionById removes matching submission and reports removed status', () => {
  const rows: FormSubmission[] = [
    {
      id: 'RES-101',
      timestamp: 'Dec 6, 2026, 6:00 PM',
      name: 'Siti Nurhaliza',
      nim: '2206012345',
      univ: 'UI',
      kelas: 'CS-A',
      syncedToGoogleSheet: true,
      syncTarget: 'local_sheet',
    },
    {
      id: 'RES-102',
      timestamp: 'Dec 6, 2026, 6:05 PM',
      name: 'Budi Santoso',
      nim: '13522048',
      univ: 'ITB',
      kelas: 'IF-31',
      syncedToGoogleSheet: true,
      syncTarget: 'local_sheet',
    },
  ];
  const res = removeSubmissionById(rows, 'RES-101');
  assert.equal(res.removed, true);
  assert.equal(res.next.length, 1);
  assert.equal(res.next[0].id, 'RES-102');

  const missing = removeSubmissionById(rows, 'RES-999');
  assert.equal(missing.removed, false);
  assert.equal(missing.next.length, 2);
});
