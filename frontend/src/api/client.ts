const API_BASE = '/api';

let authToken = localStorage.getItem('auth_token') || '';

export function setAuthToken(token: string) {
  authToken = token;
  localStorage.setItem('auth_token', token);
}

export function getAuthToken(): string {
  return authToken;
}

async function request<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${authToken}`,
      ...options.headers,
    },
  });

  if (res.status === 401 || res.status === 403) {
    localStorage.removeItem('auth_token');
    window.location.reload();
    throw new Error('Unauthorized');
  }

  if (res.status === 204) return undefined as T;
  return res.json();
}

// Conversations
export const getConversations = (filter?: string) =>
  request<any[]>(`/conversations${filter ? `?filter=${filter}` : ''}`);

export const getConversation = (id: number) =>
  request<any>(`/conversations/${id}`);

export const getMessages = (id: number) =>
  request<any[]>(`/conversations/${id}/messages`);

export const sendReply = (id: number, text: string) =>
  request<any>(`/conversations/${id}/reply`, {
    method: 'POST',
    body: JSON.stringify({ text }),
  });

export const toggleHandoff = (id: number, action: 'mute' | 'unmute') =>
  request<any>(`/conversations/${id}/handoff`, {
    method: 'PUT',
    body: JSON.stringify({ action }),
  });

export const deleteConversation = (id: number) =>
  request<void>(`/conversations/${id}`, { method: 'DELETE' });

// Events
export const getEvents = () => request<any[]>('/events');

export const createEventApi = (event: any) =>
  request<any>('/events', {
    method: 'POST',
    body: JSON.stringify(event),
  });

export const updateEventApi = (id: number, event: any) =>
  request<any>(`/events/${id}`, {
    method: 'PUT',
    body: JSON.stringify(event),
  });

export const deleteEventApi = (id: number) =>
  request<void>(`/events/${id}`, { method: 'DELETE' });

// Settings
export const getSettings = () => request<Record<string, string>>('/settings');

export const updateSettings = (settings: Record<string, string>) =>
  request<Record<string, string>>('/settings', {
    method: 'PUT',
    body: JSON.stringify(settings),
  });

export const updateKnowledge = (content: string, reset = false) =>
  request<any>('/settings/knowledge/update', {
    method: 'POST',
    body: JSON.stringify({ content, reset }),
  });

export const getKnowledgeCount = () =>
  request<{ count: number }>('/settings/knowledge/count');
