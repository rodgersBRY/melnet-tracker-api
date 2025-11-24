import { injectable } from "inversify";
import { Metric, Trade, MetricType } from "./member.model";
import { User } from "../auth/user.model";
import {
  CreateMetricDto,
  UpdateProfileDto,
  CreateTradeDto,
  MetricsSummaryDto,
  LeaderboardEntryDto,
  MetricResponseDto,
  TradeResponseDto,
} from "./member.dto";
import { logger } from "../../config/logger";
import { Types } from "mongoose";

@injectable()
export class MemberService {
  async addMetric(
    userId: string,
    data: CreateMetricDto
  ): Promise<MetricResponseDto> {
    try {
      const metric = new Metric({
        user_id: new Types.ObjectId(userId),
        chapter_id: new Types.ObjectId(data.chapter_id),
        metric_type: data.metric_type,
        value: data.value,
        description: data.description,
        date: new Date(data.date),
      });

      await metric.save();

      logger.info("metric-added %o", {
        user_id: userId,
        metric_type: data.metric_type,
        value: data.value,
      });

      return {
        id: (metric._id as Types.ObjectId).toString(),
        user_id: metric.user_id.toString(),
        chapter_id: metric.chapter_id.toString(),
        metric_type: metric.metric_type,
        value: metric.value,
        description: metric.description,
        date: metric.date.toISOString(),
        created_at: metric.created_at.toISOString(),
        updated_at: metric.updated_at.toISOString(),
      };
    } catch (error) {
      logger.error("add-metric-error %o", error);
      throw new Error("Failed to add metric");
    }
  }

  async getUserMetrics(
    userId: string,
    startDate?: string,
    endDate?: string
  ): Promise<MetricResponseDto[]> {
    try {
      let query: any = { user_id: new Types.ObjectId(userId) };

      if (startDate || endDate) {
        query.date = {};

        if (startDate) query.date.$gte = new Date(startDate);
        if (endDate) query.date.$lte = new Date(endDate);
      }

      const metrics = await Metric.find(query).sort({ date: -1 });

      return metrics.map((metric) => ({
        id: (metric._id as Types.ObjectId).toString(),
        user_id: metric.user_id.toString(),
        chapter_id: metric.chapter_id.toString(),
        metric_type: metric.metric_type,
        value: metric.value,
        description: metric.description,
        date: metric.date.toISOString(),
        created_at: metric.created_at.toISOString(),
        updated_at: metric.updated_at.toISOString(),
      }));
    } catch (error) {
      logger.error("get-user-metrics-error %o", error);
      throw new Error("Failed to retrieve metrics");
    }
  }

  async getMetricsSummary(
    userId: string,
    period: "month" | "quarter" | "year" = "month"
  ): Promise<MetricsSummaryDto> {
    try {
      const now = new Date();
      let startDate: Date;

      switch (period) {
        case "month":
          startDate = new Date(now.getFullYear(), now.getMonth(), 1);
          break;
        case "quarter":
          const quarterStart = Math.floor(now.getMonth() / 3) * 3;
          startDate = new Date(now.getFullYear(), quarterStart, 1);
          break;
        case "year":
          startDate = new Date(now.getFullYear(), 0, 1);
          break;
      }

      const metrics = await Metric.find({
        user_id: new Types.ObjectId(userId),
        date: { $gte: startDate },
      });

      const summary: MetricsSummaryDto = {
        participation: 0,
        learning: 0,
        activity: 0,
        networking: 0,
        trade: 0,
      };

      metrics.forEach((metric) => {
        summary[metric.metric_type] += metric.value;
      });

      return summary;
    } catch (error) {
      logger.error("get-metrics-summary-error %o", error);
      throw new Error("Failed to get metrics summary");
    }
  }

  async updateProfile(userId: string, updates: UpdateProfileDto): Promise<any> {
    try {
      // Map full_name to name for the User model
      const updateData = { ...updates };
      if (updates.full_name) {
        (updateData as any).name = updates.full_name;
        delete updateData.full_name;
      }

      const user = await User.findByIdAndUpdate(
        userId,
        {
          ...updateData,
          updated_at: new Date(),
        },
        { new: true, runValidators: true }
      ).select("-password");

      if (!user) {
        throw new Error("User not found");
      }

      logger.info("profile-updated %o", { user_id: userId });

      return {
        email: user.email,
        name: user.name,
        role: user.role,
        business_name: user.business_name,
        business_description: user.business_description,
        phone: user.phone,
        is_active: user.is_active,
        created_at: user.created_at,
        updated_at: user.updated_at,
      };
    } catch (error) {
      logger.error("update-profile-error %o", error);
      throw new Error("Failed to update profile");
    }
  }

  async createTrade(
    sellerId: string,
    data: CreateTradeDto
  ): Promise<TradeResponseDto> {
    try {
      const trade = new Trade({
        seller_id: new Types.ObjectId(sellerId),
        buyer_id: new Types.ObjectId(data.buyer_id),
        seller_business: data.seller_business,
        buyer_business: data.buyer_business,
        amount: data.amount,
        description: data.description,
        date: new Date(data.date),
        chapter_id: new Types.ObjectId(data.chapter_id),
      });

      await trade.save();

      logger.info("trade-created %o", {
        seller_id: sellerId,
        buyer_id: data.buyer_id,
        amount: data.amount,
      });

      return {
        id: (trade._id as Types.ObjectId).toString(),
        seller_id: trade.seller_id.toString(),
        buyer_id: trade.buyer_id.toString(),
        seller_business: trade.seller_business,
        buyer_business: trade.buyer_business,
        amount: trade.amount,
        description: trade.description,
        date: trade.date.toISOString(),
        chapter_id: trade.chapter_id.toString(),
        created_at: trade.created_at.toISOString(),
        updated_at: trade.updated_at.toISOString(),
      };
    } catch (error) {
      logger.error("create-trade-error %o", error);
      throw new Error("Failed to create trade");
    }
  }

  async getUserTrades(userId: string): Promise<TradeResponseDto[]> {
    try {
      const trades = await Trade.find({
        $or: [
          { seller_id: new Types.ObjectId(userId) },
          { buyer_id: new Types.ObjectId(userId) },
        ],
      })
        .populate("seller_id", "name business_name")
        .populate("buyer_id", "name business_name")
        .sort({ date: -1 });

      return trades.map((trade) => ({
        id: (trade._id as Types.ObjectId).toString(),
        seller_id: trade.seller_id.toString(),
        buyer_id: trade.buyer_id.toString(),
        seller_business: trade.seller_business,
        buyer_business: trade.buyer_business,
        amount: trade.amount,
        description: trade.description,
        date: trade.date.toISOString(),
        chapter_id: trade.chapter_id.toString(),
        created_at: trade.created_at.toISOString(),
        updated_at: trade.updated_at.toISOString(),
        status: trade.status || "completed",
        mpesa_reference: trade.mpesa_reference,
        seller: (trade.seller_id as any)?.name
          ? {
              name: (trade.seller_id as any).name,
              business_name: (trade.seller_id as any).business_name,
            }
          : undefined,
        buyer: (trade.buyer_id as any)?.name
          ? {
              name: (trade.buyer_id as any).name,
              business_name: (trade.buyer_id as any).business_name,
            }
          : undefined,
      }));
    } catch (error) {
      logger.error("get-user-trades-error %o", error);
      throw new Error("Failed to retrieve trades");
    }
  }

  async getChapterMembers(chapterId: string): Promise<{ id: string; name: string; email: string; business_name: string; }[]> {
    try {
      const members = await User.find({
        chapter_id: new Types.ObjectId(chapterId),
        is_active: true,
      })
        .select("name email business_name")
        .lean();

      return members.map((member) => ({
        id: (member._id as Types.ObjectId).toString(),
        name: member.name || "",
        email: member.email || "",
        business_name: member.business_name || "",
      }));
    } catch (error) {
      logger.error("get-chapter-members-error %o", error);
      throw new Error("Failed to get chapter members");
    }
  }

  async updateTradeStatus(
    tradeId: string,
    status: string,
    mpesaReference?: string
  ): Promise<TradeResponseDto> {
    try {
      const updateData: any = {
        status,
        updated_at: new Date(),
      };

      if (mpesaReference) {
        updateData.mpesa_reference = mpesaReference;
      }

      const trade = await Trade.findByIdAndUpdate(tradeId, updateData, { new: true })
        .populate("seller_id", "name business_name")
        .populate("buyer_id", "name business_name")
        .lean();

      if (!trade) {
        throw new Error("Trade not found");
      }

      return {
        id: (trade._id as Types.ObjectId).toString(),
        seller_id: (trade.seller_id as any)?._id?.toString() || "",
        buyer_id: (trade.buyer_id as any)?._id?.toString() || "",
        seller_business: trade.seller_business,
        buyer_business: trade.buyer_business,
        amount: trade.amount,
        description: trade.description,
        date: trade.date.toISOString(),
        chapter_id: trade.chapter_id.toString(),
        created_at: trade.created_at?.toISOString() || "",
        updated_at: trade.updated_at?.toISOString() || "",
        status: trade.status || "completed",
        mpesa_reference: trade.mpesa_reference,
        seller: (trade.seller_id as any)?.name
          ? {
              name: (trade.seller_id as any).name,
              business_name: (trade.seller_id as any).business_name,
            }
          : undefined,
        buyer: (trade.buyer_id as any)?.name
          ? {
              name: (trade.buyer_id as any).name,
              business_name: (trade.buyer_id as any).business_name,
            }
          : undefined,
      };
    } catch (error) {
      logger.error("update-trade-status-error %o", error);
      throw new Error("Failed to update trade status");
    }
  }

  async getChapterLeaderboard(
    chapterId: string,
    period: "month" | "quarter" | "year" = "month"
  ): Promise<LeaderboardEntryDto[]> {
    try {
      const now = new Date();
      let startDate: Date;

      switch (period) {
        case "month":
          startDate = new Date(now.getFullYear(), now.getMonth(), 1);
          break;
        case "quarter":
          const quarterStart = Math.floor(now.getMonth() / 3) * 3;
          startDate = new Date(now.getFullYear(), quarterStart, 1);
          break;
        case "year":
          startDate = new Date(now.getFullYear(), 0, 1);
          break;
      }

      const metrics = await Metric.find({
        chapter_id: new Types.ObjectId(chapterId),
        date: { $gte: startDate },
      }).populate("user_id", "name business_name");

      const userMetrics: Record<string, LeaderboardEntryDto> = {};

      metrics.forEach((metric) => {
        const userId = metric.user_id.toString();
        const user = metric.user_id as any;

        if (!userMetrics[userId]) {
          userMetrics[userId] = {
            user_id: userId,
            full_name: user.name,
            business_name: user.business_name || "",
            total: 0,
            rank: 0,
            metrics: {
              participation: 0,
              learning: 0,
              activity: 0,
              networking: 0,
              trade: 0,
            },
          };
        }

        userMetrics[userId].metrics[metric.metric_type] += metric.value;
        userMetrics[userId].total += metric.value;
      });

      const leaderboard = Object.values(userMetrics)
        .sort((a, b) => b.total - a.total)
        .map((user, index) => ({ ...user, rank: index + 1 }));

      return leaderboard;
    } catch (error) {
      logger.error("get-chapter-leaderboard-error %o", error);
      throw new Error("Failed to get chapter leaderboard");
    }
  }
}
