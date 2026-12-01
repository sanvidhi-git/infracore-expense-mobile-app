import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  compareVersions,
  formatDate,
  formatMoney,
  frappeErrorMessage,
  isNetworkError,
  normaliseServerUrl,
  parseAmount,
  toIsoDate,
} from '../src/lib/util.ts';

test('normaliseServerUrl', () => {
  assert.equal(normaliseServerUrl('crystal.sanvidhierp.in/'), 'https://crystal.sanvidhierp.in');
  assert.equal(normaliseServerUrl(' http://10.0.0.5:8000// '), 'http://10.0.0.5:8000');
  assert.equal(normaliseServerUrl(''), '');
});

test('compareVersions', () => {
  assert.equal(compareVersions('1.0.0', '1.0.0'), 0);
  assert.equal(compareVersions('1.0', '1.0.1'), -1);
  assert.equal(compareVersions('1.10.0', '1.9.9'), 1);
});

test('frappeErrorMessage reads _server_messages', () => {
  const body = {
    exc_type: 'ValidationError',
    _server_messages: JSON.stringify([JSON.stringify({ message: 'Line 1: amount must be <b>more</b> than zero.' })]),
  };
  assert.equal(frappeErrorMessage(body, 417), 'Line 1: amount must be more than zero.');
});

test('frappeErrorMessage falls back to exception and status', () => {
  assert.equal(
    frappeErrorMessage({ exception: 'frappe.exceptions.ValidationError: Date cannot be in the future.' }),
    'Date cannot be in the future.',
  );
  assert.match(frappeErrorMessage(null, 404), /Infracore Mobile app/);
  assert.match(frappeErrorMessage(undefined, 502), /502/);
});

test('dates', () => {
  assert.equal(toIsoDate(new Date(2026, 0, 5, 23, 30)), '2026-01-05');
  assert.equal(formatDate('2026-12-01'), '1 Dec 2026');
  assert.equal(formatDate('2026-12-01 10:00:00'), '1 Dec 2026');
});

test('formatMoney uses Indian grouping', () => {
  assert.equal(formatMoney(123456.5), '₹1,23,456.50');
  assert.equal(formatMoney(999), '₹999.00');
  assert.equal(formatMoney(10000000), '₹1,00,00,000.00');
  assert.equal(formatMoney(-1500), '-₹1,500.00');
});

test('parseAmount', () => {
  assert.equal(parseAmount('1,200.50'), 1200.5);
  assert.equal(parseAmount('450'), 450);
  assert.equal(parseAmount('12,5'), 12.5);
  assert.ok(Number.isNaN(parseAmount('')));
  assert.ok(Number.isNaN(parseAmount('abc')));
});

test('isNetworkError', () => {
  assert.ok(isNetworkError(new TypeError('Network request failed')));
  assert.ok(!isNetworkError(new Error('Line 1: amount must be more than zero.')));
});
