import {
  BackendBook,
  BackendBookListResponse,
  BackendCategoryListResponse,
  BackendDashboardStats,
  StudentTokenResponse,
} from '../types/student';

export const STUDENT_API_BASE_URL =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/+$/, '') || '';

export class StudentApiError extends Error {
  status: number;
  detail: string;

  constructor(status: number, detail: string) {
    super(detail);
    this.status = status;
    this.detail = detail;
  }
}

async function diagnoseConnectionFailure(): Promise<string> {
  const targetLabel = STUDENT_API_BASE_URL || window.location.origin;
  try {
    await fetch(`${STUDENT_API_BASE_URL}/api/health`, { method: 'GET', mode: 'no-cors' });
    const origin = typeof window !== 'undefined' ? window.location.origin : 'this origin';
    return `Connected to ${targetLabel}, but the browser blocked the request due to CORS policy from ${origin}. Verify backend CORS configuration.`;
  } catch {
    return `Unable to reach the library server at ${targetLabel}. Please ensure the backend service is running.`;
  }
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${STUDENT_API_BASE_URL}${path}`, init);
  } catch {
    throw new StudentApiError(0, await diagnoseConnectionFailure());
  }

  if (!response.ok) {
    let detail =
      response.status >= 500
        ? `Server error (HTTP ${response.status}). Please verify backend database connectivity.`
        : `Request failed with HTTP ${response.status}`;
    try {
      const data = await response.json();
      if (typeof data?.detail === 'string') {
        detail = data.detail;
      } else if (Array.isArray(data?.detail) && data.detail.length > 0) {
        const formatted = data.detail
          .map((item: { loc?: unknown[]; msg?: string }) => {
            const field = Array.isArray(item?.loc) ? item.loc[item.loc.length - 1] : null;
            const msg = item?.msg ? String(item.msg) : '';
            return field && msg ? `${String(field)}: ${msg}` : msg;
          })
          .filter(Boolean);
        if (formatted.length > 0) {
          detail = formatted.join(' · ');
        }
      }
    } catch {
      // ignore non-JSON error payloads
    }
    throw new StudentApiError(response.status, detail);
  }

  return (await response.json()) as T;
}

export async function registerStudentApi(payload: {
  name: string;
  student_id: string;
  email: string;
  password: string;
}): Promise<StudentTokenResponse> {
  return requestJson<StudentTokenResponse>('/api/auth/student/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export async function loginStudentApi(payload: {
  email: string;
  password: string;
}): Promise<StudentTokenResponse> {
  return requestJson<StudentTokenResponse>('/api/auth/student/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export async function getCurrentStudentSession(token: string): Promise<{
  sub: string;
  role: string;
  email: string;
  name: string;
}> {
  return requestJson('/api/auth/me', {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export async function fetchLibraryStats(): Promise<BackendDashboardStats> {
  return requestJson<BackendDashboardStats>('/api/availability/stats');
}

export async function fetchCategories(): Promise<BackendCategoryListResponse> {
  return requestJson<BackendCategoryListResponse>('/api/categories');
}

export async function searchBooksApi(params: {
  q?: string;
  title?: string;
  author?: string;
  isbn?: string;
  category_id?: string;
  available_only?: boolean;
  page?: number;
  page_size?: number;
}): Promise<BackendBookListResponse> {
  const qs = new URLSearchParams();
  if (params.q?.trim()) qs.set('q', params.q.trim());
  if (params.title?.trim()) qs.set('title', params.title.trim());
  if (params.author?.trim()) qs.set('author', params.author.trim());
  if (params.isbn?.trim()) qs.set('isbn', params.isbn.trim());
  if (params.category_id) qs.set('category_id', params.category_id);
  if (params.available_only) qs.set('available_only', 'true');
  if (params.page) qs.set('page', String(params.page));
  if (params.page_size) qs.set('page_size', String(params.page_size));

  return requestJson<BackendBookListResponse>(`/api/books/search?${qs.toString()}`);
}

export async function fetchBookById(bookId: string): Promise<BackendBook> {
  return requestJson<BackendBook>(`/api/books/${encodeURIComponent(bookId)}`);
}
