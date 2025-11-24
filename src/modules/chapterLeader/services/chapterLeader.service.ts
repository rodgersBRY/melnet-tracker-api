import { injectable } from "inversify";
import { User } from "../../auth/user.model";
import { Chapter } from "../../admin/models/chapter.model";
import { Metric, Trade } from "../../member/member.model";
import {
  ChapterStatsDto,
  ChapterMemberDto,
  ChapterTradeDto,
  ChapterActivityDto,
  PendingActionDto,
  SendReminderDto,
  UpdateMemberStatusDto,
  ChapterTradesFilterDto,
  PaginatedChapterResponseDto,
} from "../dto/chapterLeader.dto";
import { logger } from "../../../config/logger";
import { Types } from "mongoose";

@injectable()
export class ChapterLeaderService {
  async getChapterStats(chapterId: string): Promise<ChapterStatsDto> {
    try {
      // Get total members
      const totalMembers = await User.countDocuments({
        chapter_id: new Types.ObjectId(chapterId),
      });

      // Date calculations
      const currentMonth = new Date();
      const startOfMonth = new Date(
        currentMonth.getFullYear(),
        currentMonth.getMonth(),
        1
      );
      const startOfLastMonth = new Date(
        currentMonth.getFullYear(),
        currentMonth.getMonth() - 1,
        1
      );
      const endOfLastMonth = new Date(
        currentMonth.getFullYear(),
        currentMonth.getMonth(),
        0
      );

      // Get member counts for growth calculation
      const [currentMonthMembers, lastMonthMembers] = await Promise.all([
        User.countDocuments({
          chapter_id: new Types.ObjectId(chapterId),
          created_at: { $gte: startOfMonth },
        }),
        User.countDocuments({
          chapter_id: new Types.ObjectId(chapterId),
          created_at: {
            $gte: startOfLastMonth,
            $lte: endOfLastMonth,
          },
        }),
      ]);

      // Get current month and last month metrics
      const [currentMetrics, lastMonthMetrics] = await Promise.all([
        Metric.find({
          chapter_id: new Types.ObjectId(chapterId),
          created_at: { $gte: startOfMonth },
        }),
        Metric.find({
          chapter_id: new Types.ObjectId(chapterId),
          created_at: {
            $gte: startOfLastMonth,
            $lte: endOfLastMonth,
          },
        }),
      ]);

      // Aggregate metrics
      const currentTotals = this.aggregateMetrics(currentMetrics);
      const lastMonthTotals = this.aggregateMetrics(lastMonthMetrics);

      // Get trade data
      const [currentTrades, lastMonthTrades] = await Promise.all([
        Trade.find({
          chapter_id: new Types.ObjectId(chapterId),
          created_at: { $gte: startOfMonth },
        }),
        Trade.find({
          chapter_id: new Types.ObjectId(chapterId),
          created_at: {
            $gte: startOfLastMonth,
            $lte: endOfLastMonth,
          },
        }),
      ]);

      const currentRevenue = currentTrades.reduce(
        (sum, trade) => sum + trade.amount,
        0
      );
      const lastMonthRevenue = lastMonthTrades.reduce(
        (sum, trade) => sum + trade.amount,
        0
      );

      const stats: ChapterStatsDto = {
        totalMembers,
        avgParticipation:
          currentTotals.participation > 0
            ? Math.round((currentTotals.participation / (totalMembers || 1)) * 100)
            : 0,
        totalLearningHours: currentTotals.learning,
        totalRevenue: currentRevenue,
        monthlyGrowth: {
          members: currentMonthMembers - lastMonthMembers,
          participation: currentTotals.participation - lastMonthTotals.participation,
          learningHours: currentTotals.learning - lastMonthTotals.learning,
          revenue: currentRevenue - lastMonthRevenue,
        },
      };

      return stats;
    } catch (error) {
      logger.error("get-chapter-stats-error %o", error);
      throw new Error("Failed to get chapter statistics");
    }
  }

  async getChapterMembers(
    chapterId: string,
    page: number = 1,
    limit: number = 20
  ): Promise<PaginatedChapterResponseDto<ChapterMemberDto>> {
    try {
      const skip = (page - 1) * limit;

      // Get members with pagination
      const [members, total] = await Promise.all([
        User.find({ chapter_id: new Types.ObjectId(chapterId) })
          .select("-password")
          .sort({ created_at: -1 })
          .skip(skip)
          .limit(limit)
          .lean(),
        User.countDocuments({ chapter_id: new Types.ObjectId(chapterId) }),
      ]);

      // Get metrics for each member (last 30 days)
      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      const memberIds = members.map((m) => m._id);
      const metrics = await Metric.find({
        user_id: { $in: memberIds },
        created_at: { $gte: thirtyDaysAgo },
      }).lean();

      // Aggregate metrics by user
      const memberMetrics = this.aggregateMetricsByUser(metrics);

      const formattedMembers: ChapterMemberDto[] = members.map((member) => ({
        id: (member._id as Types.ObjectId).toString(),
        full_name: member.name,
        business_name: member.business_name || "",
        email: member.email,
        phone: member.phone || "",
        role: member.role?.toString() || "member",
        created_at: member.created_at.toISOString(),
        lastActivity: this.getLastActivity(member._id.toString(), metrics),
        isInactive: this.isUserInactive(member._id.toString(), metrics),
        metrics: memberMetrics[member._id.toString()] || {
          participation: 0,
          learning: 0,
          activity: 0,
          networking: 0,
          trade: 0,
          total: 0,
        },
      }));

      return {
        data: formattedMembers,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      };
    } catch (error) {
      logger.error("get-chapter-members-error %o", error);
      throw new Error("Failed to get chapter members");
    }
  }

  async getChapterTrades(
    chapterId: string,
    page: number = 1,
    limit: number = 20,
    filters?: ChapterTradesFilterDto
  ): Promise<PaginatedChapterResponseDto<ChapterTradeDto>> {
    try {
      const skip = (page - 1) * limit;
      let query: any = { chapter_id: new Types.ObjectId(chapterId) };

      // Apply filters
      if (filters?.status && filters.status !== "all") {
        // Map status if needed
        query.status = filters.status;
      }

      if (filters?.dateFrom) {
        query.created_at = { ...query.created_at, $gte: new Date(filters.dateFrom) };
      }

      if (filters?.dateTo) {
        query.created_at = { ...query.created_at, $lte: new Date(filters.dateTo) };
      }

      const [trades, total] = await Promise.all([
        Trade.find(query)
          .populate("seller_id", "name business_name")
          .populate("buyer_id", "name business_name")
          .sort({ created_at: -1 })
          .skip(skip)
          .limit(limit)
          .lean(),
        Trade.countDocuments(query),
      ]);

      const formattedTrades: ChapterTradeDto[] = trades.map((trade) => ({
        id: (trade._id as Types.ObjectId).toString(),
        amount: trade.amount,
        description: trade.description,
        status: "completed", // Map from your status field if different
        created_at: trade.created_at.toISOString(),
        seller: {
          name: (trade.seller_id as any)?.name || "Unknown",
          business_name: (trade.seller_id as any)?.business_name || "",
        },
        buyer: {
          name: (trade.buyer_id as any)?.name || "Unknown",
          business_name: (trade.buyer_id as any)?.business_name || "",
        },
      }));

      return {
        data: formattedTrades,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      };
    } catch (error) {
      logger.error("get-chapter-trades-error %o", error);
      throw new Error("Failed to get chapter trades");
    }
  }

  async getChapterActivity(
    chapterId: string,
    limit: number = 50
  ): Promise<ChapterActivityDto[]> {
    try {
      // Get recent metrics
      const metrics = await Metric.find({
        chapter_id: new Types.ObjectId(chapterId),
      })
        .populate("user_id", "name business_name")
        .sort({ created_at: -1 })
        .limit(25)
        .lean();

      // Get recent trades
      const trades = await Trade.find({
        chapter_id: new Types.ObjectId(chapterId),
      })
        .populate("seller_id", "name business_name")
        .sort({ created_at: -1 })
        .limit(25)
        .lean();

      const activities: ChapterActivityDto[] = [];

      // Add metric activities
      metrics.forEach((metric) => {
        activities.push({
          id: (metric._id as Types.ObjectId).toString(),
          type: "metric",
          description: this.formatMetricActivity(metric.metric_type, metric.value),
          created_at: metric.created_at.toISOString(),
          user: {
            name: (metric.user_id as any)?.name || "Unknown",
            business_name: (metric.user_id as any)?.business_name || "",
          },
          value: metric.value,
          metric_type: metric.metric_type,
        });
      });

      // Add trade activities
      trades.forEach((trade) => {
        activities.push({
          id: (trade._id as Types.ObjectId).toString(),
          type: "trade",
          description: `Recorded ${this.formatCurrency(trade.amount)} trade${
            trade.description ? ` - ${trade.description}` : ""
          }`,
          created_at: trade.created_at.toISOString(),
          user: {
            name: (trade.seller_id as any)?.name || "Unknown",
            business_name: (trade.seller_id as any)?.business_name || "",
          },
          value: trade.amount,
        });
      });

      // Sort by date and limit
      activities.sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );

      return activities.slice(0, limit);
    } catch (error) {
      logger.error("get-chapter-activity-error %o", error);
      throw new Error("Failed to get chapter activity");
    }
  }

  async getPendingActions(chapterId: string): Promise<PendingActionDto[]> {
    try {
      const actions: PendingActionDto[] = [];

      // Check for inactive members
      const members = await User.find({
        chapter_id: new Types.ObjectId(chapterId),
      }).lean();

      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      const recentMetrics = await Metric.find({
        chapter_id: new Types.ObjectId(chapterId),
        created_at: { $gte: thirtyDaysAgo },
      }).lean();

      const activeUserIds = new Set(
        recentMetrics.map((m) => m.user_id.toString())
      );
      const inactiveCount = members.filter(
        (m) => !activeUserIds.has(m._id.toString())
      ).length;

      if (inactiveCount > 0) {
        actions.push({
          type: "Members",
          description: `${inactiveCount} inactive member${
            inactiveCount > 1 ? "s" : ""
          } need attention`,
          priority: inactiveCount > 5 ? "high" : "medium",
          count: inactiveCount,
        });
      }

      // Check for pending trades (if you have status field)
      const pendingTrades = await Trade.countDocuments({
        chapter_id: new Types.ObjectId(chapterId),
        // Add status filter if you have it
      });

      if (pendingTrades > 0) {
        actions.push({
          type: "Trades",
          description: `${pendingTrades} trade${pendingTrades > 1 ? "s" : ""} to review`,
          priority: "medium",
          count: pendingTrades,
        });
      }

      // Check for monthly report (if it's after the 5th of the month)
      const today = new Date();
      if (today.getDate() > 5) {
        actions.push({
          type: "Reports",
          description: "Monthly chapter report due",
          priority: "high",
          count: 1,
        });
      }

      return actions;
    } catch (error) {
      logger.error("get-pending-actions-error %o", error);
      throw new Error("Failed to get pending actions");
    }
  }

  async sendMemberReminder(
    reminderData: SendReminderDto
  ): Promise<{ success: boolean; message: string }> {
    try {
      // In a real implementation, this would integrate with email service
      // For now, we'll log the action
      logger.info("member-reminder-sent %o", {
        user_ids: reminderData.user_ids,
        type: reminderData.type,
        message_length: reminderData.message.length,
      });

      // Here you would:
      // 1. Validate users exist and belong to the chapter
      // 2. Send emails/notifications
      // 3. Log the communication

      return {
        success: true,
        message: `Reminder sent to ${reminderData.user_ids.length} member${
          reminderData.user_ids.length > 1 ? "s" : ""
        }`,
      };
    } catch (error) {
      logger.error("send-member-reminder-error %o", error);
      throw new Error("Failed to send reminder");
    }
  }

  async updateMemberStatus(
    userId: string,
    statusData: UpdateMemberStatusDto
  ): Promise<{ success: boolean; message: string }> {
    try {
      // Update user status - you might add an is_active field to User model
      await User.findByIdAndUpdate(userId, {
        is_active: statusData.status === "active",
        updated_at: new Date(),
      });

      logger.info("member-status-updated %o", {
        user_id: userId,
        status: statusData.status,
      });

      return {
        success: true,
        message: `Member status updated to ${statusData.status}`,
      };
    } catch (error) {
      logger.error("update-member-status-error %o", error);
      throw new Error("Failed to update member status");
    }
  }

  async getChapterName(chapterId: string): Promise<string> {
    try {
      const chapter = await Chapter.findById(chapterId).lean();
      return chapter?.name || "Unknown Chapter";
    } catch (error) {
      logger.error("get-chapter-name-error %o", error);
      return "Unknown Chapter";
    }
  }

  // Helper methods
  private aggregateMetrics(metrics: any[]): {
    participation: number;
    learning: number;
    activity: number;
    networking: number;
    trade: number;
  } {
    return metrics.reduce(
      (acc, metric) => {
        acc[metric.metric_type] = (acc[metric.metric_type] || 0) + metric.value;
        return acc;
      },
      {
        participation: 0,
        learning: 0,
        activity: 0,
        networking: 0,
        trade: 0,
      }
    );
  }

  private aggregateMetricsByUser(metrics: any[]): Record<string, any> {
    const userMetrics: Record<string, any> = {};

    metrics.forEach((metric) => {
      const userId = metric.user_id.toString();
      if (!userMetrics[userId]) {
        userMetrics[userId] = {
          participation: 0,
          learning: 0,
          activity: 0,
          networking: 0,
          trade: 0,
          total: 0,
        };
      }

      userMetrics[userId][metric.metric_type] += metric.value;
    });

    // Calculate totals
    Object.keys(userMetrics).forEach((userId) => {
      const user = userMetrics[userId];
      user.total =
        user.participation + user.learning + user.activity + user.networking + user.trade;
    });

    return userMetrics;
  }

  private getLastActivity(userId: string, metrics: any[]): string | undefined {
    const userMetrics = metrics.filter((m) => m.user_id.toString() === userId);
    if (userMetrics.length === 0) return undefined;

    const lastMetric = userMetrics.sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    )[0];
    return lastMetric.created_at.toISOString();
  }

  private isUserInactive(userId: string, metrics: any[]): boolean {
    const lastActivity = this.getLastActivity(userId, metrics);
    if (!lastActivity) return true;

    const daysSinceActivity = Math.floor(
      (Date.now() - new Date(lastActivity).getTime()) / (1000 * 60 * 60 * 24)
    );
    return daysSinceActivity > 14; // Inactive if no activity in 14 days
  }

  private formatMetricActivity(metricType: string, value: number): string {
    const typeMap: Record<string, string> = {
      participation: "participation points",
      learning: "learning hours",
      activity: "activity points",
      networking: "networking points",
      trade: "trade value",
    };

    return `Recorded ${value} ${typeMap[metricType] || metricType}`;
  }

  private formatCurrency(amount: number): string {
    return new Intl.NumberFormat("en-KE", {
      style: "currency",
      currency: "KES",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount);
  }
}
