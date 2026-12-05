import { DatabaseMatchResult, ExistingCatalogMatch } from '../types/library';

export const API_BASE_URL =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/+$/, '') ||
  'http://127.0.0.1:8000';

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
      `Backend unavailable at ${API_BASE_URL}. Ensure the FastAPI server is running.`
    );
  }

  if (!response.ok) {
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
      `Backend unavailable at ${API_BASE_URL}. Ensure the FastAPI server is running.`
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
