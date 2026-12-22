import client from './client';

// One function per API endpoint. Each returns the response body.
const body = (request) => request.then((response) => response.data);

export const auth = {
  register: (data) => body(client.post('/auth/register', data)),
  login: (data) => body(client.post('/auth/login', data)),
  me: () => body(client.get('/auth/me')),
};

export const donors = {
  getProfile: () => body(client.get('/donors/me')),
  saveProfile: (data) => body(client.put('/donors/me', data)),
  matchingRequests: () => body(client.get('/donors/me/requests')),
};

export const requests = {
  parse: (rawText) => body(client.post('/requests/parse', { rawText })),
  create: (data) => body(client.post('/requests', data)),
  mine: () => body(client.get('/requests/mine')),
  get: (id) => body(client.get(`/requests/${id}`)),
  matches: (id) => body(client.get(`/requests/${id}/matches`)),
  respond: (id) => body(client.post(`/requests/${id}/respond`)),
  setStatus: (id, status) => body(client.patch(`/requests/${id}/status`, { status })),
};
