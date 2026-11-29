const test = require('node:test');
const assert = require('node:assert/strict');
const slugify = require('../utils/slugify');

test('slugifies category labels consistently', () => {
  assert.equal(slugify('Visiting Cards'), 'visiting-cards');
  assert.equal(slugify('  Café & Events  '), 'cafe-events');
});

test('returns an empty slug for punctuation-only labels', () => {
  assert.equal(slugify('--- !!! ---'), '');
});
