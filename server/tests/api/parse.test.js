const mockGenerateContent = jest.fn();
jest.mock('@google/genai', () => ({
  GoogleGenAI: jest.fn(() => ({ models: { generateContent: mockGenerateContent } })),
}));

const { env } = require('../../src/config/env');
const { Request } = require('../../src/models');
const { useTestDb } = require('../setup/testDb');
const { signUp, signUpDonor } = require('../setup/apiHelpers');

useTestDb();

const rawText = 'need 2 units O negative near Kothrud by tonight';
const neededBy = new Date(Date.now() + 6 * 60 * 60 * 1000).toISOString();
const details = { bloodGroup: 'O-', units: 2, area: 'Kothrud', urgency: 'high', neededBy };
const originalTimeout = env.aiTimeoutMs;
const emptyDraft = { bloodGroup: null, units: null, area: null, urgency: null, neededBy: null };

beforeEach(() => {
  mockGenerateContent.mockReset();
  env.geminiApiKey = 'fake-key';
});

afterEach(() => {
  env.geminiApiKey = '';
  env.aiTimeoutMs = originalTimeout;
});

test('returns a draft that can be submitted as it is, and saves nothing itself', async () => {
  const hospital = await signUp('hospital');
  mockGenerateContent.mockResolvedValue({ text: JSON.stringify(details) });

  const parsed = await hospital.post('/requests/parse').send({ rawText });

  expect(parsed.status).toBe(200);
  expect(parsed.body).toEqual({
    draft: details,
    parsedByAI: true,
    message: expect.any(String),
  });
  expect(await Request.countDocuments()).toBe(0);

  const created = await hospital
    .post('/requests')
    .send({ ...parsed.body.draft, rawText, parsedByAI: parsed.body.parsedByAI });
  expect(created.status).toBe(201);
});

test('falls back to an empty draft when the AI fails', async () => {
  const hospital = await signUp('hospital');
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  mockGenerateContent.mockRejectedValue(new Error('quota exceeded'));

  const res = await hospital.post('/requests/parse').send({ rawText });

  expect(res.status).toBe(200);
  expect(res.body).toEqual({ draft: emptyDraft, parsedByAI: false, message: expect.any(String) });
  expect(JSON.stringify(res.body)).not.toContain('quota');
  warn.mockRestore();
});

test('falls back to an empty draft when no key is set', async () => {
  const hospital = await signUp('hospital');
  env.geminiApiKey = '';

  const res = await hospital.post('/requests/parse').send({ rawText });

  expect(res.status).toBe(200);
  expect(res.body).toMatchObject({ draft: emptyDraft, parsedByAI: false });
  expect(mockGenerateContent).not.toHaveBeenCalled();
});

test.each([[undefined], [''], ['   '], ['a'.repeat(1001)], [{ $gt: '' }]])(
  'rejects the text %j without calling the AI',
  async (value) => {
    const hospital = await signUp('hospital');
    const res = await hospital.post('/requests/parse').send({ rawText: value });

    expect(res.status).toBe(400);
    expect(res.body.error.details[0].field).toBe('rawText');
    expect(mockGenerateContent).not.toHaveBeenCalled();
  }
);

test('is for hospitals only', async () => {
  const donor = await signUpDonor();

  expect((await donor.post('/requests/parse').send({ rawText })).status).toBe(403);
  expect(mockGenerateContent).not.toHaveBeenCalled();
});

describe('fallback through the route', () => {
  test.each([
    ['a reply that is not JSON', () => Promise.resolve({ text: 'Sorry, I cannot help.' })],
    ['a reply with an invalid value', () => Promise.resolve({ text: JSON.stringify({ ...details, units: 0 }) })],
    ['a timeout', () => new Promise(() => {})],
  ])('%s gives an empty draft with 200', async (_, answer) => {
    const hospital = await signUp('hospital');
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    env.aiTimeoutMs = 100;
    mockGenerateContent.mockImplementation(answer);

    const res = await hospital.post('/requests/parse').send({ rawText });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ draft: emptyDraft, parsedByAI: false, message: expect.any(String) });
    warn.mockRestore();
  });
});
