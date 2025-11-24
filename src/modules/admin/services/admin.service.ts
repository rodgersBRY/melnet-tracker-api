import { injectable } from "inversify";
import { Chapter, AuditLog, Invoice } from "../models";
import { User, UserRole } from "../../auth/user.model";
import { Metric, Trade } from "../../member/member.model";
import {
  AdminMetricsDto,
  CreateChapterDto,
  UpdateChapterDto,
  CreateUserDto,
  UpdateUserDto,
  UserWithChapterDto,
  ChapterWithStatsDto,
  TradeWithDetailsDto,
  AuditLogDto,
  PaginatedResponseDto,
  UsersFilterDto,
  TradesFilterDto,
} from "../dto/admin.dto";
import { logger } from "../../../config/logger";
import { Types } from "mongoose";
import bcrypt from "bcrypt";

@injectable()
export class AdminService {
  async getAdminMetrics(): Promise<AdminMetricsDto> {
    try {
      const [totalMembers, activeChapters, trades, recentMembers, invoices, recentMetrics] = await Promise.all([
        User.countDocuments({}),
        Chapter.countDocuments({}),
        Trade.find({ /* Add status filter if needed */ }),
        User.countDocuments({
          created_at: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
        }),
        Invoice.find({}),
        Metric.countDocuments({
          created_at: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
        }),
      ]);

      const totalRevenue = trades.reduce((sum, trade) => sum + trade.amount, 0);
      const paidInvoices = invoices.filter(inv => inv.paid_at).length;
      const successfulPayments = invoices.length > 0 ? (paidInvoices / invoices.length) * 100 : 0;

      // Calculate previous month's members for growth rate
      const previousMonthMembers = await User.countDocuments({
        created_at: {
          $gte: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000),
          $lt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
        },
      });

      const memberGrowth = previousMonthMembers > 0 ? ((recentMembers - previousMonthMembers) / previousMonthMembers) * 100 : 0;

      return {
        totalMembers,
        activeChapters,
        totalRevenue,
        memberGrowth,
        chapterGrowth: 2, // Placeholder - could calculate from chapter creation dates
        revenueGrowth: 15.2, // Placeholder - could calculate from trade history
        successfulPayments,
        pendingPayments: 100 - successfulPayments,
        failedPayments: 0.5, // Placeholder
        dailyActiveUsers: Math.floor(totalMembers * 0.7), // Estimate
        metricsSubmitted: recentMetrics,
        reportsGenerated: 89, // Placeholder - would track from report generation
      };
    } catch (error) {
      logger.error("get-admin-metrics-error %o", error);
      throw new Error("Failed to get admin metrics");
    }
  }

  async getTopChapters(limit: number = 10): Promise<ChapterWithStatsDto[]> {
    try {
      const chapters = await Chapter.find({})
        .populate("leader_id", "name email")
        .lean();

      const chaptersWithStats = await Promise.all(
        chapters.map(async (chapter) => {
          const [memberCount, trades, metricsCount] = await Promise.all([
            User.countDocuments({ chapter_id: chapter._id }),
            Trade.find({ chapter_id: chapter._id }),
            Metric.countDocuments({ chapter_id: chapter._id }),
          ]);

          const totalRevenue = trades.reduce((sum, trade) => sum + trade.amount, 0);

          return {
            id: (chapter._id as Types.ObjectId).toString(),
            name: chapter.name,
            leader_id: chapter.leader_id?.toString(),
            created_at: chapter.created_at.toISOString(),
            updated_at: chapter.updated_at.toISOString(),
            leader: chapter.leader_id ? {
              id: (chapter.leader_id as any)._id.toString(),
              name: (chapter.leader_id as any).name,
              email: (chapter.leader_id as any).email,
            } : undefined,
            member_count: memberCount,
            total_revenue: totalRevenue,
            metrics_count: metricsCount,
          };
        })
      );

      return chaptersWithStats
        .sort((a, b) => b.total_revenue - a.total_revenue)
        .slice(0, limit);
    } catch (error) {
      logger.error("get-top-chapters-error %o", error);
      throw new Error("Failed to get top chapters");
    }
  }

  async getUsers(
    page: number = 1,
    limit: number = 20,
    filters?: UsersFilterDto
  ): Promise<PaginatedResponseDto<UserWithChapterDto>> {
    try {
      let query: any = {};

      if (filters?.role) query.role = filters.role;
      if (filters?.chapter_id) query.chapter_id = new Types.ObjectId(filters.chapter_id);
      if (filters?.is_active !== undefined) query.is_active = filters.is_active;
      if (filters?.search) {
        query.$or = [
          { name: { $regex: filters.search, $options: "i" } },
          { email: { $regex: filters.search, $options: "i" } },
        ];
      }

      const skip = (page - 1) * limit;
      const [users, total] = await Promise.all([
        User.find(query)
          .populate("chapter_id", "name")
          .select("-password")
          .sort({ created_at: -1 })
          .skip(skip)
          .limit(limit)
          .lean(),
        User.countDocuments(query),
      ]);

      const formattedUsers: UserWithChapterDto[] = users.map((user) => ({
        id: (user._id as Types.ObjectId).toString(),
        email: user.email,
        name: user.name,
        role: user.role || UserRole.member,
        chapter_id: user.chapter_id?.toString(),
        business_name: user.business_name,
        business_description: user.business_description,
        phone: user.phone,
        is_active: user.is_active,
        created_at: user.created_at.toISOString(),
        updated_at: user.updated_at.toISOString(),
        chapter: user.chapter_id ? {
          id: (user.chapter_id as any)._id.toString(),
          name: (user.chapter_id as any).name,
        } : undefined,
      }));

      return {
        data: formattedUsers,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      };
    } catch (error) {
      logger.error("get-users-error %o", error);
      throw new Error("Failed to get users");
    }
  }

  async createUser(userData: CreateUserDto): Promise<UserWithChapterDto> {
    try {
      const existingUser = await User.findOne({ email: userData.email });
      if (existingUser) {
        throw new Error("Email already exists");
      }

      const hashedPassword = await bcrypt.hash(userData.password, 10);

      const user = new User({
        ...userData,
        password: hashedPassword,
        chapter_id: userData.chapter_id ? new Types.ObjectId(userData.chapter_id) : undefined,
      });

      await user.save();

      await this.logAdminAction("user_created", {
        target_user_id: user._id,
        user_data: userData,
      });

      logger.info("admin-user-created %o", { user_id: user._id, email: userData.email });

      return {
        id: (user._id as Types.ObjectId).toString(),
        email: user.email,
        name: user.name,
        role: user.role || UserRole.member,
        chapter_id: user.chapter_id?.toString(),
        business_name: user.business_name,
        business_description: user.business_description,
        phone: user.phone,
        is_active: user.is_active,
        created_at: user.created_at.toISOString(),
        updated_at: user.updated_at.toISOString(),
      };
    } catch (error) {
      logger.error("create-user-error %o", error);
      throw new Error(error instanceof Error ? error.message : "Failed to create user");
    }
  }

  async updateUser(userId: string, updates: UpdateUserDto): Promise<UserWithChapterDto> {
    try {
      const updateData: any = { ...updates };
      if (updates.chapter_id) {
        updateData.chapter_id = new Types.ObjectId(updates.chapter_id);
      } else if (updates.chapter_id === "") {
        updateData.chapter_id = null;
      }

      const user = await User.findByIdAndUpdate(
        userId,
        updateData,
        { new: true, runValidators: true }
      )
        .populate("chapter_id", "name")
        .select("-password")
        .lean();

      if (!user) {
        throw new Error("User not found");
      }

      await this.logAdminAction("user_updated", {
        target_user_id: userId,
        updated_fields: updates,
      });

      logger.info("admin-user-updated %o", { user_id: userId });

      return {
        id: (user._id as Types.ObjectId).toString(),
        email: user.email,
        name: user.name,
        role: user.role || UserRole.member,
        chapter_id: user.chapter_id?.toString(),
        business_name: user.business_name,
        business_description: user.business_description,
        phone: user.phone,
        is_active: user.is_active,
        created_at: user.created_at.toISOString(),
        updated_at: user.updated_at.toISOString(),
        chapter: user.chapter_id ? {
          id: (user.chapter_id as any)._id.toString(),
          name: (user.chapter_id as any).name,
        } : undefined,
      };
    } catch (error) {
      logger.error("update-user-error %o", error);
      throw new Error(error instanceof Error ? error.message : "Failed to update user");
    }
  }

  async deleteUser(userId: string): Promise<void> {
    try {
      const user = await User.findById(userId);
      if (!user) {
        throw new Error("User not found");
      }

      await User.findByIdAndDelete(userId);

      await this.logAdminAction("user_deleted", {
        target_user_id: userId,
        deleted_user: {
          email: user.email,
          name: user.name,
          role: user.role,
        },
      });

      logger.info("admin-user-deleted %o", { user_id: userId });
    } catch (error) {
      logger.error("delete-user-error %o", error);
      throw new Error(error instanceof Error ? error.message : "Failed to delete user");
    }
  }

  async getChapters(): Promise<ChapterWithStatsDto[]> {
    try {
      return await this.getTopChapters(1000); // Get all chapters
    } catch (error) {
      logger.error("get-chapters-error %o", error);
      throw new Error("Failed to get chapters");
    }
  }

  async createChapter(chapterData: CreateChapterDto): Promise<ChapterWithStatsDto> {
    try {
      const existingChapter = await Chapter.findOne({ name: chapterData.name });
      if (existingChapter) {
        throw new Error("Chapter name already exists");
      }

      const chapter = new Chapter({
        name: chapterData.name,
        leader_id: chapterData.leader_id ? new Types.ObjectId(chapterData.leader_id) : undefined,
      });

      await chapter.save();

      await this.logAdminAction("chapter_created", {
        chapter_id: chapter._id as Types.ObjectId,
        chapter_data: chapterData,
      });

      logger.info("admin-chapter-created %o", { chapter_id: chapter._id, name: chapterData.name });

      return {
        id: (chapter._id as Types.ObjectId).toString(),
        name: chapter.name,
        leader_id: chapter.leader_id?.toString(),
        created_at: chapter.created_at.toISOString(),
        updated_at: chapter.updated_at.toISOString(),
        member_count: 0,
        total_revenue: 0,
        metrics_count: 0,
      };
    } catch (error) {
      logger.error("create-chapter-error %o", error);
      throw new Error(error instanceof Error ? error.message : "Failed to create chapter");
    }
  }

  async updateChapter(chapterId: string, updates: UpdateChapterDto): Promise<ChapterWithStatsDto> {
    try {
      if (updates.name) {
        const existingChapter = await Chapter.findOne({
          name: updates.name,
          _id: { $ne: chapterId },
        });
        if (existingChapter) {
          throw new Error("Chapter name already exists");
        }
      }

      const updateData: any = { ...updates };
      if (updates.leader_id) {
        updateData.leader_id = new Types.ObjectId(updates.leader_id);
      } else if (updates.leader_id === "") {
        updateData.leader_id = null;
      }

      const chapter = await Chapter.findByIdAndUpdate(
        chapterId,
        updateData,
        { new: true, runValidators: true }
      )
        .populate("leader_id", "name email")
        .lean();

      if (!chapter) {
        throw new Error("Chapter not found");
      }

      await this.logAdminAction("chapter_updated", {
        chapter_id: chapterId,
        updated_fields: updates,
      });

      logger.info("admin-chapter-updated %o", { chapter_id: chapterId });

      // Get stats
      const [memberCount, trades, metricsCount] = await Promise.all([
        User.countDocuments({ chapter_id: chapter._id as Types.ObjectId }),
        Trade.find({ chapter_id: chapter._id as Types.ObjectId }),
        Metric.countDocuments({ chapter_id: chapter._id as Types.ObjectId }),
      ]);

      const totalRevenue = trades.reduce((sum, trade) => sum + trade.amount, 0);

      return {
        id: chapter._id.toString(),
        name: chapter.name,
        leader_id: chapter.leader_id?.toString(),
        created_at: chapter.created_at.toISOString(),
        updated_at: chapter.updated_at.toISOString(),
        leader: chapter.leader_id ? {
          id: (chapter.leader_id as any)._id.toString(),
          name: (chapter.leader_id as any).name,
          email: (chapter.leader_id as any).email,
        } : undefined,
        member_count: memberCount,
        total_revenue: totalRevenue,
        metrics_count: metricsCount,
      };
    } catch (error) {
      logger.error("update-chapter-error %o", error);
      throw new Error(error instanceof Error ? error.message : "Failed to update chapter");
    }
  }

  async deleteChapter(chapterId: string): Promise<void> {
    try {
      const chapter = await Chapter.findById(chapterId);
      if (!chapter) {
        throw new Error("Chapter not found");
      }

      // Check if chapter has members
      const memberCount = await User.countDocuments({ chapter_id: chapterId });
      if (memberCount > 0) {
        throw new Error("Cannot delete chapter with existing members");
      }

      await Chapter.findByIdAndDelete(chapterId);

      await this.logAdminAction("chapter_deleted", {
        chapter_id: chapterId,
        deleted_chapter: {
          name: chapter.name,
          leader_id: chapter.leader_id,
        },
      });

      logger.info("admin-chapter-deleted %o", { chapter_id: chapterId });
    } catch (error) {
      logger.error("delete-chapter-error %o", error);
      throw new Error(error instanceof Error ? error.message : "Failed to delete chapter");
    }
  }

  async getTrades(
    page: number = 1,
    limit: number = 20,
    filters?: TradesFilterDto
  ): Promise<PaginatedResponseDto<TradeWithDetailsDto>> {
    try {
      let query: any = {};

      if (filters?.chapter_id) query.chapter_id = new Types.ObjectId(filters.chapter_id);
      if (filters?.date_from) query.date = { ...query.date, $gte: new Date(filters.date_from) };
      if (filters?.date_to) query.date = { ...query.date, $lte: new Date(filters.date_to) };

      const skip = (page - 1) * limit;
      const [trades, total] = await Promise.all([
        Trade.find(query)
          .populate("seller_id", "name email")
          .populate("buyer_id", "name email")
          .populate("chapter_id", "name")
          .sort({ created_at: -1 })
          .skip(skip)
          .limit(limit)
          .lean(),
        Trade.countDocuments(query),
      ]);

      // Get invoices for each trade
      const tradeIds = trades.map(trade => trade._id as Types.ObjectId);
      const invoices = await Invoice.find({ trade_id: { $in: tradeIds } }).lean();
      const invoicesByTradeId = invoices.reduce((acc: any, invoice) => {
        const tradeId = invoice.trade_id.toString();
        if (!acc[tradeId]) acc[tradeId] = [];
        acc[tradeId].push({
          id: (invoice._id as Types.ObjectId).toString(),
          invoice_number: invoice.invoice_number,
          amount: invoice.amount,
          issued_at: invoice.issued_at.toISOString(),
          paid_at: invoice.paid_at?.toISOString(),
          file_url: invoice.file_url,
        });
        return acc;
      }, {});

      const formattedTrades: TradeWithDetailsDto[] = trades.map((trade) => ({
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
        seller: {
          name: (trade.seller_id as any).name,
          email: (trade.seller_id as any).email,
        },
        buyer: {
          name: (trade.buyer_id as any).name,
          email: (trade.buyer_id as any).email,
        },
        chapter: {
          name: (trade.chapter_id as any).name,
        },
        invoices: invoicesByTradeId[(trade._id as Types.ObjectId).toString()] || [],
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
      logger.error("get-trades-error %o", error);
      throw new Error("Failed to get trades");
    }
  }

  async getAuditLogs(
    page: number = 1,
    limit: number = 20
  ): Promise<PaginatedResponseDto<AuditLogDto>> {
    try {
      const skip = (page - 1) * limit;
      const [logs, total] = await Promise.all([
        AuditLog.find({})
          .populate("user_id", "name email")
          .sort({ created_at: -1 })
          .skip(skip)
          .limit(limit)
          .lean(),
        AuditLog.countDocuments({}),
      ]);

      const formattedLogs: AuditLogDto[] = logs.map((log) => ({
        id: (log._id as Types.ObjectId).toString(),
        action: log.action,
        table_name: log.table_name,
        old_values: log.old_values,
        new_values: log.new_values,
        user_id: log.user_id?.toString(),
        created_at: log.created_at.toISOString(),
        user: log.user_id ? {
          name: (log.user_id as any).name,
          email: (log.user_id as any).email,
        } : undefined,
      }));

      return {
        data: formattedLogs,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      };
    } catch (error) {
      logger.error("get-audit-logs-error %o", error);
      throw new Error("Failed to get audit logs");
    }
  }

  private async logAdminAction(
    action: string,
    metadata?: any,
    userId?: string
  ): Promise<void> {
    try {
      const auditLog = new AuditLog({
        action,
        table_name: "admin_actions",
        new_values: metadata,
        user_id: userId ? new Types.ObjectId(userId) : undefined,
      });

      await auditLog.save();
    } catch (error) {
      logger.error("log-admin-action-error %o", error);
      // Don't throw error for logging failures
    }
  }
}
