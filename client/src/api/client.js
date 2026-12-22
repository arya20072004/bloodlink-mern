import axios from 'axios';

const TOKEN_KEY = 'bloodlink.token';

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (token) => localStorage.setItem(TOKEN_KEY, token);
export const clearToken = () => localStorage.removeItem(TOKEN_KEY);

const client = axios.create({ baseURL: '/api', timeout: 20000 });

let onSessionExpired = () => {};

// Lets the auth context sign the user out when the server rejects their token.
export function handleSessionExpired(callback) {
  onSessionExpired = callback;
}

client.interceptors.request.use((config) => {
  const token = getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

client.interceptors.response.use(
  (response) => response,
  (error) => {
    // A 401 on a request that carried a token means the session has ended.
    // A 401 without one is a wrong password, which the login form shows itself.
    if (error.response?.status === 401 && error.config?.headers?.Authorization) {
      clearToken();
      onSessionExpired();
    }
    return Promise.reject(error);
  }
);

// Turns any failed request into text to show, plus per-field details when the server sent them.
export function describeError(error) {
  const serverError = error?.response?.data?.error;
  if (serverError) {
    return { message: serverError.message, details: serverError.details || [] };
  }
  if (error?.response) {
    return { message: 'Something went wrong. Please try again.', details: [] };
  }
  return {
    message: 'Could not reach the server. Check your connection and try again.',
    details: [],
  };
}

export default client;
