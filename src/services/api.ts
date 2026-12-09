import {
  Book,
  CategoryItem,
  CopyStatus,
  DatabaseMatchResult,
  ExistingCatalogMatch,
} from '../types/library';
import { createAcademicCoverSvg } from '../utils/coverGenerator';

export const API_BASE_URL =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/+$/, '') || '';

export interface ScanProcessApiResponse {
  processing_status: 'completed' | 'needs_manual_verification' | 'no_text_detected';
  extracted_text: string[];
  identified_book: {
    title?: string;
    author?: string;
    publisher?: string;
    isbn?: string | null;
    description?: string;
    cover_image_url?: string;
    edition?: string;
  };
  predicted_subject: string | null;
  predicted_category: string | null;
  confidence_scores: Record<string, number>;
  requires_manual_verification: boolean;
  classifier_trained: boolean;
  quality_metrics: {
    original_shape?: number[];
    processed_shape?: number[];
    blur_score?: number;
    brightness?: number;
    contrast?: number;
    is_acceptable_quality?: boolean;
    cover_crop_applied?: boolean;
    applied_rotation_deg?: number;
  };
  detected_text_regions_count: number;
  identification_source: string;
  match_certainty: string;
  top_category_predictions: Array<{ category: string; confidence: number }>;
  existing_catalog_match: ExistingCatalogMatch | null;
  database_match: DatabaseMatchResult | null;
  warnings: string[];
  processing_time_ms: number;
}

export interface AdminLoginApiResponse {
  access_token: string;
  token_type: string;
  user: {
    id: string;
    name: string;
    email: string;
    role: 'admin' | 'student';
  };
}

export class ApiRequestError extends Error {
  status: number;
  detail: string;

  constructor(status: number, detail: string) {
    super(detail);
    this.status = status;
    this.detail = detail;
  }
}

async function parseErrorDetail(response: Response): Promise<string> {
  try {
    const data = await response.json();
    if (typeof data?.detail === 'string') return data.detail;
    if (typeof data?.message === 'string') return data.message;
  } catch {
    // ignore JSON parse errors
  }
  return `Request failed with HTTP ${response.status}`;
}

export async function loginAdminApi(
  email: string,
  password: string
): Promise<AdminLoginApiResponse> {
  const response = await fetch(`${API_BASE_URL}/api/auth/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (!response.ok) {
    throw new ApiRequestError(response.status, await parseErrorDetail(response));
  }
  return (await response.json()) as AdminLoginApiResponse;
}

export async function processBookCoverImage(
  imageFile: File,
  token: string | null,
  enableExternalLookup = true
): Promise<ScanProcessApiResponse> {
  const formData = new FormData();
  formData.append('file', imageFile, imageFile.name);
  formData.append('enable_external_lookup', String(enableExternalLookup));

  const headers: Record<string, string> = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/api/scanning/process`, {
      method: 'POST',
      headers,
      body: formData,
    });
  } catch {
    throw new ApiRequestError(
      0,
      `Backend unavailable at ${API_BASE_URL || window.location.origin}. Ensure the FastAPI server is running.`
    );
  }

  if (!response.ok) {
    if (response.status === 413) {
      throw new ApiRequestError(
        413,
        'Book cover image exceeds the server upload payload limit (4.5 MB on standard Vercel serverless). Try capturing or uploading a smaller image.'
      );
    }
    throw new ApiRequestError(response.status, await parseErrorDetail(response));
  }

  return (await response.json()) as ScanProcessApiResponse;
}

export async function lookupCatalogAvailabilityAfterIdentification(params: {
  isbn?: string | null;
  title?: string;
}): Promise<ExistingCatalogMatch | null> {
  const searchParams = new URLSearchParams();
  if (params.isbn && params.isbn.trim()) {
    searchParams.set('isbn', params.isbn.trim());
  } else if (params.title && params.title.trim()) {
    searchParams.set('title', params.title.trim());
  } else {
    return null;
  }

  try {
    const response = await fetch(
      `${API_BASE_URL}/api/books/search?${searchParams.toString()}`
    );
    if (!response.ok) return null;
    const data = await response.json();
    const first = Array.isArray(data?.items) ? data.items[0] : null;
    if (!first) return null;
    return {
      book_id: String(first.id),
      title: String(first.title),
      isbn: String(first.isbn),
      total_copies: Number(first.total_copies ?? 0),
      available_copies: Number(first.available_copies ?? 0),
    };
  } catch {
    return null;
  }
}

export async function fetchAndroidIpCameraSnapshot(
  snapshotUrl: string,
  token: string | null
): Promise<File> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/api/scanning/ip-camera-snapshot`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ snapshot_url: snapshotUrl }),
    });
  } catch {
    throw new ApiRequestError(
      0,
      `Backend unavailable at ${API_BASE_URL || window.location.origin}. Ensure the FastAPI server is running.`
    );
  }

  if (!response.ok) {
    throw new ApiRequestError(response.status, await parseErrorDetail(response));
  }

  const blob = await response.blob();
  const ext = blob.type.includes('png') ? 'png' : 'jpg';
  return new File([blob], `android-wifi-capture-${Date.now()}.${ext}`, {
    type: blob.type || 'image/jpeg',
  });
}

export interface BackendBookCopyDto {
  id: string;
  book_id: string;
  status: CopyStatus;
  created_at: string;
}

export interface BackendBookDto {
  id: string;
  title: string;
  author: string;
  publisher: string;
  isbn: string;
  category_id: string | null;
  category_name: string | null;
  description: string;
  cover_image_url: string;
  created_at: string;
  total_copies: number;
  available_copies: number;
  unavailable_copies: number;
  status: 'Available' | 'Unavailable';
  copies: BackendBookCopyDto[];
}

export interface BackendCategoryDto {
  id: string;
  category_name: string;
  description: string;
  book_count: number;
  total_copies: number;
  available_copies: number;
}

const CATEGORY_COLOR_PALETTE = [
  '#4F46E5',
  '#1D4ED8',
  '#0F766E',
  '#0369A1',
  '#4338CA',
  '#334155',
  '#1E40AF',
  '#6366F1',
];

function deriveCategoryCode(name: string): string {
  const words = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 1) return words[0].slice(0, 4).toUpperCase();
  return words
    .map((w) => w[0])
    .join('')
    .slice(0, 5)
    .toUpperCase();
}

export function mapBackendCategoryToAdminCategory(
  dto: BackendCategoryDto,
  index = 0
): CategoryItem {
  return {
    id: dto.id,
    name: dto.category_name,
    code: deriveCategoryCode(dto.category_name),
    description: dto.description || '',
    color: CATEGORY_COLOR_PALETTE[index % CATEGORY_COLOR_PALETTE.length],
    createdAt: '',
  };
}

export function mapBackendBookToAdminBook(dto: BackendBookDto): Book {
  const categoryName = dto.category_name || 'Uncategorized';
  const code = deriveCategoryCode(categoryName);
  const coverUrl =
    dto.cover_image_url?.trim() ||
    createAcademicCoverSvg({
      title: dto.title,
      author: dto.author,
      publisher: dto.publisher || 'University Press',
      category: categoryName,
      primaryColor: '#1E3A8A',
      accentColor: '#4F46E5',
    });

  return {
    id: dto.id,
    title: dto.title,
    author: dto.author,
    publisher: dto.publisher || '',
    isbn: dto.isbn,
    category: categoryName,
    subject: dto.description || categoryName,
    coverUrl,
    addedAt: (dto.created_at || '').slice(0, 10),
    copies: (dto.copies || []).map((c, idx) => ({
      id: c.id,
      accessionNumber: `ACC-${code}-${String(101 + idx)}-${c.id.slice(0, 4).toUpperCase()}`,
      status: c.status,
      updatedAt: (c.created_at || '').slice(0, 16).replace('T', ' '),
      note: c.status === 'Available' ? 'Ready for issue' : 'Issued',
    })),
  };
}

export async function fetchCurrentAdminSession(token: string): Promise<{
  sub: string;
  role: string;
  email: string;
  name: string;
}> {
  const response = await fetch(`${API_BASE_URL}/api/auth/me`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    throw new ApiRequestError(response.status, await parseErrorDetail(response));
  }
  return (await response.json()) as { sub: string; role: string; email: string; name: string };
}

export async function fetchAllBooksApi(): Promise<Book[]> {
  const allItems: BackendBookDto[] = [];
  let page = 1;
  const pageSize = 100;

  while (true) {
    const response = await fetch(`${API_BASE_URL}/api/books?page=${page}&page_size=${pageSize}`);
    if (!response.ok) {
      throw new ApiRequestError(response.status, await parseErrorDetail(response));
    }
    const data = (await response.json()) as {
      items: BackendBookDto[];
      total: number;
    };
    const items = Array.isArray(data.items) ? data.items : [];
    allItems.push(...items);
    if (allItems.length >= (data.total ?? items.length) || items.length < pageSize) {
      break;
    }
    page += 1;
  }

  return allItems.map(mapBackendBookToAdminBook);
}

export async function fetchCategoriesApi(): Promise<CategoryItem[]> {
  const response = await fetch(`${API_BASE_URL}/api/categories`);
  if (!response.ok) {
    throw new ApiRequestError(response.status, await parseErrorDetail(response));
  }
  const data = (await response.json()) as { items: BackendCategoryDto[] };
  return (data.items || []).map((c, idx) => mapBackendCategoryToAdminCategory(c, idx));
}

export async function createBookApi(
  payload: {
    title: string;
    author: string;
    publisher: string;
    isbn: string;
    category_id: string | null;
    description: string;
    cover_image_url: string;
    initial_copies: number;
  },
  token: string | null
): Promise<Book> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(`${API_BASE_URL}/api/books`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new ApiRequestError(response.status, await parseErrorDetail(response));
  }
  return mapBackendBookToAdminBook((await response.json()) as BackendBookDto);
}

export async function updateBookApi(
  bookId: string,
  payload: {
    title?: string;
    author?: string;
    publisher?: string;
    isbn?: string;
    category_id?: string | null;
    description?: string;
  },
  token: string | null
): Promise<Book> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(`${API_BASE_URL}/api/books/${encodeURIComponent(bookId)}`, {
    method: 'PUT',
    headers,
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new ApiRequestError(response.status, await parseErrorDetail(response));
  }
  return mapBackendBookToAdminBook((await response.json()) as BackendBookDto);
}

export async function deleteBookApi(bookId: string, token: string | null): Promise<void> {
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(`${API_BASE_URL}/api/books/${encodeURIComponent(bookId)}`, {
    method: 'DELETE',
    headers,
  });
  if (!response.ok) {
    throw new ApiRequestError(response.status, await parseErrorDetail(response));
  }
}

export async function addBookCopiesApi(
  bookId: string,
  count: number,
  token: string | null
): Promise<void> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(
    `${API_BASE_URL}/api/availability/books/${encodeURIComponent(bookId)}/copies`,
    {
      method: 'POST',
      headers,
      body: JSON.stringify({ count }),
    }
  );
  if (!response.ok) {
    throw new ApiRequestError(response.status, await parseErrorDetail(response));
  }
}

export async function updateCopyStatusApi(
  copyId: string,
  status: CopyStatus,
  token: string | null
): Promise<void> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(
    `${API_BASE_URL}/api/availability/copies/${encodeURIComponent(copyId)}`,
    {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ status }),
    }
  );
  if (!response.ok) {
    throw new ApiRequestError(response.status, await parseErrorDetail(response));
  }
}

export async function createCategoryApi(
  payload: { category_name: string; description: string },
  token: string | null
): Promise<CategoryItem> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(`${API_BASE_URL}/api/categories`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new ApiRequestError(response.status, await parseErrorDetail(response));
  }
  return mapBackendCategoryToAdminCategory((await response.json()) as BackendCategoryDto);
}

export async function updateCategoryApi(
  categoryId: string,
  payload: { category_name: string; description: string },
  token: string | null
): Promise<CategoryItem> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(
    `${API_BASE_URL}/api/categories/${encodeURIComponent(categoryId)}`,
    {
      method: 'PUT',
      headers,
      body: JSON.stringify(payload),
    }
  );
  if (!response.ok) {
    throw new ApiRequestError(response.status, await parseErrorDetail(response));
  }
  return mapBackendCategoryToAdminCategory((await response.json()) as BackendCategoryDto);
}

export async function deleteCategoryApi(
  categoryId: string,
  token: string | null
): Promise<void> {
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(
    `${API_BASE_URL}/api/categories/${encodeURIComponent(categoryId)}`,
    {
      method: 'DELETE',
      headers,
    }
  );
  if (!response.ok) {
    throw new ApiRequestError(response.status, await parseErrorDetail(response));
  }
}

export async function submitCategoryCorrectionApi(
  payload: {
    title: string;
    author: string;
    description: string;
    ocr_text: string[];
    predicted_category: string | null;
    corrected_category: string;
  },
  token: string | null
): Promise<void> {
  if (!token) return;
  try {
    await fetch(`${API_BASE_URL}/api/scanning/correction`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
  } catch {
    // Non-blocking feedback logging
  }
}
