import { UserRole } from "../../auth/user.model";

export interface AdminMetricsDto {
  totalMembers: number;
  activeChapters: number;
  totalRevenue: number;
  memberGrowth: number;
  chapterGrowth: number;
  revenueGrowth: number;
  successfulPayments: number;
  pendingPayments: number;
  failedPayments: number;
  dailyActiveUsers: number;
  metricsSubmitted: number;
  reportsGenerated: number;
}

export interface CreateChapterDto {
  name: string;
  leader_id?: string;
}

export interface UpdateChapterDto {
  name?: string;
  leader_id?: string;
}

export interface CreateUserDto {
  email: string;
  name: string;
  password: string;
  role: UserRole;
  chapter_id?: string;
  business_name?: string;
  business_description?: string;
  phone?: string;
}

export interface UpdateUserDto {
  email?: string;
  name?: string;
  role?: UserRole;
  chapter_id?: string;
  business_name?: string;
  business_description?: string;
  phone?: string;
  is_active?: boolean;
}

export interface UserWithChapterDto {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  chapter_id?: string;
  business_name?: string;
  business_description?: string;
  phone?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  chapter?: {
    id: string;
    name: string;
  };
}

export interface ChapterWithStatsDto {
  id: string;
  name: string;
  leader_id?: string;
  created_at: string;
  updated_at: string;
  leader?: {
    id: string;
    name: string;
    email: string;
  };
  member_count: number;
  total_revenue: number;
  metrics_count: number;
}

export interface TradeWithDetailsDto {
  id: string;
  seller_id: string;
  buyer_id: string;
  seller_business: string;
  buyer_business: string;
  amount: number;
  description: string;
  date: string;
  chapter_id: string;
  created_at: string;
  updated_at: string;
  status?: "pending" | "completed" | "cancelled";
  seller?: {
    name: string;
    email: string;
  };
  buyer?: {
    name: string;
    email: string;
  };
  chapter?: {
    name: string;
  };
  invoices?: Array<{
    id: string;
    invoice_number: string;
    amount: number;
    issued_at: string;
    paid_at?: string;
    file_url?: string;
  }>;
}

export interface AuditLogDto {
  id: string;
  action: string;
  table_name?: string;
  old_values?: any;
  new_values?: any;
  user_id?: string;
  created_at: string;
  user?: {
    name: string;
    email: string;
  };
}

export interface CreateInvoiceDto {
  trade_id: string;
  invoice_number: string;
  amount: number;
  issued_at: string;
  file_url?: string;
}

export interface UpdateInvoiceDto {
  paid_at?: string;
  file_url?: string;
}

export interface PaginationDto {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginatedResponseDto<T> {
  data: T[];
  pagination: PaginationDto;
}

export interface UsersFilterDto {
  role?: string;
  chapter_id?: string;
  search?: string;
  is_active?: boolean;
}

export interface TradesFilterDto {
  status?: string;
  chapter_id?: string;
  date_from?: string;
  date_to?: string;
}
