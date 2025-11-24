export interface ChapterStatsDto {
  totalMembers: number;
  avgParticipation: number;
  totalLearningHours: number;
  totalRevenue: number;
  monthlyGrowth: {
    members: number;
    participation: number;
    learningHours: number;
    revenue: number;
  };
}

export interface ChapterMemberDto {
  id: string;
  full_name: string;
  business_name: string;
  email: string;
  phone: string;
  role: string;
  created_at: string;
  lastActivity?: string;
  isInactive?: boolean;
  metrics?: {
    participation: number;
    learning: number;
    activity: number;
    networking: number;
    trade: number;
    total: number;
  };
}

export interface ChapterTradeDto {
  id: string;
  amount: number;
  description: string;
  status: "pending" | "completed" | "cancelled";
  created_at: string;
  seller: {
    name: string;
    business_name: string;
  };
  buyer: {
    name: string;
    business_name: string;
  };
}

export interface ChapterActivityDto {
  id: string;
  type: "metric" | "trade" | "member_join";
  description: string;
  created_at: string;
  user: {
    name: string;
    business_name: string;
  };
  value?: number;
  metric_type?: string;
}

export interface PendingActionDto {
  type: string;
  description: string;
  priority: "high" | "medium" | "low";
  count: number;
}

export interface SendReminderDto {
  user_ids: string[];
  type: "metrics" | "payment" | "general";
  message: string;
}

export interface UpdateMemberStatusDto {
  status: "active" | "inactive";
}

export interface ChapterTradesFilterDto {
  status?: string;
  dateFrom?: string;
  dateTo?: string;
}

export interface PaginatedChapterResponseDto<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
