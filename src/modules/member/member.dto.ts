import { MetricType } from "./member.model";

export interface CreateMetricDto {
  metric_type: MetricType;
  value: number;
  description?: string;
  date: string;
  chapter_id: string;
}

export interface UpdateProfileDto {
  full_name?: string;
  business_name?: string;
  business_description?: string;
  phone?: string;
}

export interface CreateTradeDto {
  buyer_id: string;
  seller_business: string;
  buyer_business: string;
  amount: number;
  description: string;
  date: string;
  chapter_id: string;
}

export interface MetricsSummaryDto {
  participation: number;
  learning: number;
  activity: number;
  networking: number;
  trade: number;
}

export interface LeaderboardEntryDto {
  user_id: string;
  full_name: string;
  business_name: string;
  total: number;
  rank: number;
  metrics: MetricsSummaryDto;
}

export interface MetricResponseDto {
  id: string;
  user_id: string;
  chapter_id: string;
  metric_type: MetricType;
  value: number;
  description?: string;
  date: string;
  created_at: string;
  updated_at: string;
}

export interface TradeResponseDto {
  id: string;
  seller_id: string;
  buyer_id: string;
  seller_business: string;
  buyer_business: string;
  amount: number;
  description: string;
  date: string;
  chapter_id: string;
  status?: string;
  mpesa_reference?: string;
  mpesa_receipt?: string;
  payment_date?: string;
  created_at: string;
  updated_at: string;
  seller?: {
    name: string;
    business_name?: string;
  };
  buyer?: {
    name: string;
    business_name?: string;
  };
}
