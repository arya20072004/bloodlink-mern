const mockGenerateContent = jest.fn();
jest.mock('@google/genai', () => ({
  GoogleGenAI: jest.fn(() => ({ models: { generateContent: mockGenerateContent } })),
}));

const { env } = require('../../src/config/env');
const { parseRequestText } = require('../../src/services/aiParseService');

// The SDK is mocked, so no test ever calls Google.
const NOW = new Date('2026-12-21T12:00:00Z');
const TEXT = 'need 2 units O negative near Kothrud by tonight';
const DETAILS = {
  bloodGroup: 'O-',
  units: 2,
  area: 'Kothrud',
  urgency: 'high',
  neededBy: '2026-12-21T23:59:00+05:30',
};

const original = { ...env };
let warn;

beforeEach(() => {
  mockGenerateContent.mockReset();
  env.geminiApiKey = 'fake-key';
  warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  Object.assign(env, original);
  warn.mockRestore();
});

test('sends the text, the India time and the schema, and returns a checked draft', async () => {
  mockGenerateContent.mockResolvedValue({ text: JSON.stringify(DETAILS) });

  const draft = await parseRequestText(TEXT, NOW);

  expect(draft).toEqual({ ...DETAILS, neededBy: '2026-12-21T18:29:00.000Z' });
  expect(mockGenerateContent).toHaveBeenCalledTimes(1);
  const [{ model, contents, config }] = mockGenerateContent.mock.calls[0];
  expect(model).toBe(env.geminiModel);
  expect(contents).toBe(TEXT);
  expect(config.systemInstruction).toContain('2026-12-21T17:30:00+05:30');
  expect(config.responseMimeType).toBe('application/json');
  expect(config.responseSchema.required).toEqual(Object.keys(DETAILS));
});

test.each([
  ['text that is not JSON', () => Promise.resolve({ text: 'Sorry, I cannot help.' })],
  ['an invalid value', () => Promise.resolve({ text: JSON.stringify({ ...DETAILS, units: 0 }) })],
  ['an empty reply', () => Promise.resolve({ text: undefined })],
  ['an API error', () => Promise.reject(new Error('API key not valid'))],
])('returns null for %s and logs why, without the hospital text', async (_, answer) => {
  mockGenerateContent.mockImplementation(answer);

  expect(await parseRequestText(TEXT, NOW)).toBeNull();
  expect(warn).toHaveBeenCalledTimes(1);
  expect(warn.mock.calls[0][0]).not.toContain('Kothrud');
});

test('does not log any part of a reply that is not valid JSON', async () => {
  mockGenerateContent.mockResolvedValue({ text: '{"area": "Kothrud", "units": ' });

  expect(await parseRequestText(TEXT, NOW)).toBeNull();
  expect(warn).toHaveBeenCalledWith('AI parse failed: the reply was not valid JSON');
});

test('gives up when Gemini takes too long', async () => {
  env.aiTimeoutMs = 50;
  mockGenerateContent.mockReturnValue(new Promise(() => {})); // Never answers.
  const start = Date.now();

  expect(await parseRequestText(TEXT, NOW)).toBeNull();
  expect(Date.now() - start).toBeLessThan(2000);
  expect(mockGenerateContent.mock.calls[0][0].config.abortSignal.aborted).toBe(true);
});

test('does not call Gemini without a key', async () => {
  env.geminiApiKey = '';

  expect(await parseRequestText(TEXT, NOW)).toBeNull();
  expect(mockGenerateContent).not.toHaveBeenCalled();
});
