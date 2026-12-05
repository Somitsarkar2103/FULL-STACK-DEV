export interface StudentUser {
  id: string;
  name: string;
  email: string;
  role: 'student';
  student_id: string | null;
  created_at?: string;
}

export interface StudentTokenResponse {
  access_token: string;
  token_type: string;
  user: StudentUser;
}

export interface BackendBookCopy {
  id: string;
  book_id: string;
  status: 'Available' | 'Issued';
  created_at: string;
}

export interface BackendBook {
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
  copies: BackendBookCopy[];
}

export interface BackendBookListResponse {
  items: BackendBook[];
  total: number;
  page: number;
  page_size: number;
}

export interface BackendCategory {
  id: string;
  category_name: string;
  description: string;
  book_count: number;
  total_copies: number;
  available_copies: number;
}

export interface BackendCategoryListResponse {
  items: BackendCategory[];
  total: number;
}

export interface BackendCategoryDistributionItem {
  category_id: string | null;
  category_name: string;
  book_count: number;
  total_copies: number;
  available_copies: number;
}

export interface BackendDashboardStats {
  total_books: number;
  total_copies: number;
  available_copies: number;
  unavailable_copies: number;
  category_distribution: BackendCategoryDistributionItem[];
}
