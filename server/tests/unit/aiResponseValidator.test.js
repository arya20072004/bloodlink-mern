const { validateAiDraft } = require('../../src/services/aiResponseValidator');

const NOW = new Date('2026-12-21T12:00:00Z');

const reply = (overrides = {}) => ({
  bloodGroup: 'O-',
  units: 2,
  area: 'Kothrud',
  urgency: 'high',
  neededBy: '2026-12-21T23:59:00+05:30',
  ...overrides,
});

describe('validateAiDraft', () => {
  test('accepts a full reply, tidies it and drops unknown fields', () => {
    expect(validateAiDraft(reply({ area: ' Kothrud ', status: 'fulfilled' }), NOW)).toEqual({
      bloodGroup: 'O-',
      units: 2,
      area: 'Kothrud',
      urgency: 'high',
      neededBy: '2026-12-21T18:29:00.000Z',
    });
  });

  test('keeps details the text did not mention as null', () => {
    expect(validateAiDraft({ bloodGroup: 'O-', units: null }, NOW)).toEqual({
      bloodGroup: 'O-',
      units: null,
      area: null,
      urgency: null,
      neededBy: null,
    });
  });

  test.each([
    ['bloodGroup', 'O negative'],
    ['units', 0],
    ['units', 1.5],
    ['units', '2'],
    ['area', '  '],
    ['area', 'a'.repeat(101)],
    ['urgency', 'urgent'],
  ])('rejects the whole reply when %s is %p', (field, value) => {
    expect(validateAiDraft(reply({ [field]: value }), NOW)).toBeNull();
  });

  test.each([
    ['not a date', 'tonight'],
    ['without a time zone', '2026-12-21T23:59:00'],
    ['an impossible date', '2027-02-30T10:00:00Z'],
    ['in the past', '2026-12-20T10:00:00Z'],
    ['not a string', 1767000000000],
  ])('drops a deadline that is %s and keeps the other details', (_, value) => {
    expect(validateAiDraft(reply({ neededBy: value }), NOW)).toEqual({
      bloodGroup: 'O-',
      units: 2,
      area: 'Kothrud',
      urgency: 'high',
      neededBy: null,
    });
  });

  test('rejects a reply whose only detail is a bad deadline', () => {
    expect(validateAiDraft({ neededBy: 'tonight' }, NOW)).toBeNull();
  });

  test.each([[null], ['text'], [[reply()]], [{}], [{ units: null }]])(
    'rejects %j, which holds no usable details',
    (value) => {
      expect(validateAiDraft(value, NOW)).toBeNull();
    }
  );
});
