const API_BASE_URL = (
  import.meta.env?.VITE_API_URL ?? 'http://localhost:4000/api'
).replace(/\/$/, '');

const SESSION_KEY = 'auth_session_v1';

function getApiUrl(path = '') {
  const sanitized = path.startsWith('/') ? path.slice(1) : path;
  return `${API_BASE_URL}/${sanitized}`;
}

function saveSession(session) {
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function clearSession() {
  localStorage.removeItem(SESSION_KEY);
}

export function getSession() {
  const raw = localStorage.getItem(SESSION_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch (error) {
    console.warn('Failed to parse stored session', error);
    clearSession();
    return null;
  }
}

async function refreshAccessToken() {
  const currentSession = getSession();
  if (!currentSession?.refreshToken) {
    return { error: 'Missing refresh token' };
  }

  const response = await fetch(getApiUrl('auth/refresh'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken: currentSession.refreshToken }),
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok || !data.token) {
    clearSession();
    return { error: data.error || 'Unable to refresh session' };
  }

  const updatedSession = {
    ...currentSession,
    token: data.token,
  };
  saveSession(updatedSession);

  return { token: data.token, user: updatedSession.user };
}

async function fetchWithToken(path, token, options = {}) {
  const response = await fetch(getApiUrl(path), {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(options.headers || {}),
    },
  });

  return response;
}

export async function fetchCurrentUser() {
  const session = getSession();
  if (!session?.token) {
    return { error: 'No session' };
  }

  let response = await fetchWithToken('auth/me', session.token);

  if (response.status === 401 || response.status === 403) {
    const refreshed = await refreshAccessToken();
    if (refreshed.error) {
      return { error: refreshed.error };
    }
    response = await fetchWithToken('auth/me', refreshed.token);
  }

  if (response.status === 401 || response.status === 403) {
    clearSession();
    return { error: 'Session expired' };
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok || !data.user) {
    return { error: data.error || 'Failed to fetch user' };
  }

  const latestSession = {
    ...(getSession() ?? {}),
    user: data.user,
  };
  saveSession(latestSession);

  return { user: data.user };
}

function handleAuthSuccess(data) {
  if (!data?.user || !data?.token) {
    return { error: data?.error || 'Unexpected response from server.' };
  }

  const session = {
    token: data.token,
    refreshToken: data.refreshToken,
    user: data.user,
  };

  saveSession(session);

  return { user: data.user, session };
}

async function postJson(path, body) {
  const response = await fetch(getApiUrl(path), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    return { error: data.error || 'Request failed.', data };
  }

  return { data };
}

export async function requestRegisterOtp(payload) {
  const result = await postJson('auth/register/request-otp', payload);
  if (result.error) return { error: result.error };
  return { ...result.data };
}

export async function verifyRegisterOtp(payload) {
  const result = await postJson('auth/register/verify-otp', payload);
  if (result.error) return { error: result.error };
  return handleAuthSuccess(result.data);
}

export async function confirmRegisterEmail(requestId, otp) {
  const result = await postJson('auth/register/confirm-email', {
    requestId,
    otp,
  });
  if (result.error) return { error: result.error };
  return { ...result.data };
}

export async function checkUsernameAvailability(username, email) {
  const result = await postJson('auth/register/check-username', {
    username,
    email,
  });
  if (result.error) return { error: result.error };
  return { ...result.data };
}

export async function login(identifier, password) {
  const result = await postJson('auth/login', {
    identifier,
    password,
  });
  if (result.error) return { error: result.error };
  return handleAuthSuccess(result.data);
}

export async function requestPasswordResetOtp(email) {
  const result = await postJson('auth/password/request-otp', {
    email,
  });
  if (result.error) return { error: result.error };
  return { ...result.data };
}

export async function resetPasswordWithOtp(requestId, otp, newPassword) {
  const result = await postJson('auth/password/reset', {
    requestId,
    otp,
    newPassword,
  });
  if (result.error) return { error: result.error };
  return { ...result.data };
}

export async function logout() {
  const session = getSession();

  try {
    if (session?.token) {
      await fetch(getApiUrl('auth/logout'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.token}`,
        },
        body: JSON.stringify({ refreshToken: session?.refreshToken }),
      });
    }
  } catch (error) {
    console.warn('Logout request failed', error);
  } finally {
    clearSession();
  }

  return { ok: true };
}

export async function saveRegisterStep1(payload) {
  const result = await postJson('auth/register/save-step1', payload);
  if (result.error) return { error: result.error };
  return { ...result.data };
}

export async function saveRegisterStep2(payload) {
  const result = await postJson('auth/register/save-step2', payload);
  if (result.error) return { error: result.error };
  return { ...result.data };
}

export async function saveRegisterStep3(payload) {
  const result = await postJson('auth/register/save-step3', payload);
  if (result.error) return { error: result.error };
  return { ...result.data };
}

export async function deleteIncompleteRegistration(email) {
  const result = await postJson('auth/register/delete-incomplete', { email });
  if (result.error) return { error: result.error };
  return { ...result.data };
}

