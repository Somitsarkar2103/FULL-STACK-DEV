export type ScreenId =
  | 'dashboard'
  | 'scan'
  | 'processing'
  | 'verification'
  | 'collection'
  | 'availability'
  | 'categories'
  | 'history'
  | 'settings';

export type CopyStatus = 'Available' | 'Issued';

export interface BookCopy {
  id: string;
  accessionNumber: string;
  status: CopyStatus;
  updatedAt: string;
  note?: string;
}

export interface Book {
  id: string;
  title: string;
  author: string;
  publisher: string;
  isbn: string;
  category: string;
  subject: string;
  coverUrl: string;
  copies: BookCopy[];
  addedAt: string;
  lastScannedAt?: string;
  confidenceScore?: number;
  isRecentScan?: boolean;
}

export interface CategoryItem {
  id: string;
  name: string;
  code: string;
  description: string;
  color: string;
  createdAt: string;
}

export interface ExistingCatalogMatch {
  book_id: string;
  title: string;
  isbn: string;
  total_copies: number;
  available_copies: number;
  issued_copies?: number;
  status?: 'Available' | 'Unavailable';
  match_score?: number;
  matched_by?: string;
}

export interface DatabaseMatchedBook {
  book_id: string;
  title: string;
  author: string;
  publisher: string;
  isbn: string;
  category_name?: string | null;
  cover_image_url?: string;
  total_copies: number;
  available_copies: number;
  issued_copies: number;
  status: 'Available' | 'Unavailable';
  match_score: number;
  matched_by: string;
}

export interface DatabaseMatchResult {
  database_checked: boolean;
  match_status: 'matched' | 'multiple_matches' | 'not_found' | 'database_unavailable';
  matched_book: DatabaseMatchedBook | null;
  candidate_matches: DatabaseMatchedBook[];
  message: string;
}

export interface ExtractedBookCandidate {
  imageUrl: string;
  imageName: string;
  title: string;
  author: string;
  publisher: string;
  isbn: string;
  predictedSubject: string;
  predictedCategory: string;
  confidenceScore: number;
  fieldConfidence: {
    title: number;
    author: number;
    publisher: number;
    isbn: number;
    classification: number;
  };
  rawOcrLines: string[];
  processingTimeMs: number;
  processingStatus?: 'completed' | 'needs_manual_verification' | 'no_text_detected';
  identificationSource?: string;
  matchCertainty?: string;
  requiresManualVerification?: boolean;
  classifierTrained?: boolean;
  existingCatalogMatch?: ExistingCatalogMatch | null;
  databaseMatch?: DatabaseMatchResult | null;
  warnings?: string[];
  qualityMetrics?: {
    blur_score?: number;
    brightness?: number;
    contrast?: number;
    is_acceptable_quality?: boolean;
    cover_crop_applied?: boolean;
    applied_rotation_deg?: number;
  };
  detectedTextRegionsCount?: number;
}

export interface ProcessingRecord {
  id: string;
  timestamp: string;
  coverUrl: string;
  detectedTitle: string;
  isbn: string;
  predictedCategory: string;
  confidenceScore: number;
  status: 'Verified' | 'Corrected & Saved' | 'Pending Review';
  operatorName: string;
  durationMs: number;
  ocrSummary: string;
}

export interface SystemSettings {
  operatorName: string;
  operatorEmail: string;
  institutionName: string;
  ocrEngine: 'SmartLib Vision v4.2 (Academic)' | 'SmartLib FastOCR v3.8';
  autoVerifyThreshold: number;
  enableIsbnLookup: boolean;
  enableAutoClassification: boolean;
  defaultCopyCount: number;
}
