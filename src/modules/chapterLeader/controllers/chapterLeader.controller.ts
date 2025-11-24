import { inject } from "inversify";
import {
  BaseHttpController,
  controller,
  httpPost,
  httpGet,
  httpPut,
} from "inversify-express-utils";
import { ChapterLeaderService } from "../services/chapterLeader.service";
import { validate } from "../../../shared/middleware/validation";
import { authenticate } from "../../../shared/middleware/auth.middleware";
import {
  ValidationError,
  NotFoundError,
  ForbiddenError,
} from "../../../shared/errors/AppError";

// Middleware to check chapter leader role and access
const requireChapterLeader = (req: any, res: any, next: any) => {
  if (!req.user || !req.user.chapter_id) {
    throw new ForbiddenError("Chapter assignment required");
  }
  if (req.user.role !== "chapter_leader" && req.user.role !== "administrator") {
    throw new ForbiddenError("Chapter leader access required");
  }
  next();
};

// Middleware to verify chapter access
const verifyChapterAccess = (req: any, res: any, next: any) => {
  const { chapterId } = req.params;
  const userChapterId = req.user?.chapter_id;
  
  // Admins can access any chapter
  if (req.user?.role === "administrator") {
    return next();
  }
  
  // Chapter leaders can only access their own chapter
  if (!userChapterId || userChapterId.toString() !== chapterId) {
    throw new ForbiddenError("Access denied to this chapter");
  }
  next();
};

@controller("/v1/chapter-leader")
export class ChapterLeaderController extends BaseHttpController {
  @inject(ChapterLeaderService)
  private chapterLeaderService!: ChapterLeaderService;

  @httpGet("/stats/:chapterId", authenticate, requireChapterLeader, verifyChapterAccess)
  async getChapterStats() {
    const {
      response,
      request: {
        params: { chapterId },
      },
    } = this.httpContext;

    try {
      const stats = await this.chapterLeaderService.getChapterStats(chapterId);

      response.json({
        success: true,
        data: stats,
      });
    } catch (error: any) {
      throw new ValidationError(error.message);
    }
  }

  @httpGet("/members/:chapterId", authenticate, requireChapterLeader, verifyChapterAccess)
  async getChapterMembers() {
    const {
      response,
      request: {
        params: { chapterId },
        query: { page, limit },
      },
    } = this.httpContext;

    try {
      const result = await this.chapterLeaderService.getChapterMembers(
        chapterId,
        page ? parseInt(page as string) : 1,
        limit ? parseInt(limit as string) : 20
      );

      response.json({
        success: true,
        data: result.data,
        pagination: result.pagination,
      });
    } catch (error: any) {
      throw new ValidationError(error.message);
    }
  }

  @httpGet("/trades/:chapterId", authenticate, requireChapterLeader, verifyChapterAccess)
  async getChapterTrades() {
    const {
      response,
      request: {
        params: { chapterId },
        query: { page, limit, status, dateFrom, dateTo },
      },
    } = this.httpContext;

    try {
      const result = await this.chapterLeaderService.getChapterTrades(
        chapterId,
        page ? parseInt(page as string) : 1,
        limit ? parseInt(limit as string) : 20,
        {
          status: status as string,
          dateFrom: dateFrom as string,
          dateTo: dateTo as string,
        }
      );

      response.json({
        success: true,
        data: result.data,
        pagination: result.pagination,
      });
    } catch (error: any) {
      throw new ValidationError(error.message);
    }
  }

  @httpGet("/activity/:chapterId", authenticate, requireChapterLeader, verifyChapterAccess)
  async getChapterActivity() {
    const {
      response,
      request: {
        params: { chapterId },
        query: { limit },
      },
    } = this.httpContext;

    try {
      const activities = await this.chapterLeaderService.getChapterActivity(
        chapterId,
        limit ? parseInt(limit as string) : 50
      );

      response.json({
        success: true,
        data: activities,
      });
    } catch (error: any) {
      throw new ValidationError(error.message);
    }
  }

  @httpGet("/pending-actions/:chapterId", authenticate, requireChapterLeader, verifyChapterAccess)
  async getPendingActions() {
    const {
      response,
      request: {
        params: { chapterId },
      },
    } = this.httpContext;

    try {
      const actions = await this.chapterLeaderService.getPendingActions(chapterId);

      response.json({
        success: true,
        data: actions,
      });
    } catch (error: any) {
      throw new ValidationError(error.message);
    }
  }

  @httpPost(
    "/send-reminder",
    authenticate,
    requireChapterLeader,
    validate([
      { field: "user_ids", required: true },
      {
        field: "type",
        required: true,
        type: "string",
        custom: (value) =>
          ["metrics", "payment", "general"].includes(value) ||
          "type must be one of: metrics, payment, general",
      },
      { field: "message", required: true, type: "string", minLength: 10 },
    ])
  )
  async sendMemberReminder() {
    const {
      response,
      request: {
        body: { user_ids, type, message },
      },
    } = this.httpContext;

    try {
      const result = await this.chapterLeaderService.sendMemberReminder({
        user_ids,
        type,
        message,
      });

      response.json({
        success: true,
        message: result.message,
      });
    } catch (error: any) {
      throw new ValidationError(error.message);
    }
  }

  @httpPut(
    "/member-status/:userId",
    authenticate,
    requireChapterLeader,
    validate([
      {
        field: "status",
        required: true,
        type: "string",
        custom: (value) =>
          ["active", "inactive"].includes(value) ||
          "status must be either 'active' or 'inactive'",
      },
    ])
  )
  async updateMemberStatus() {
    const {
      response,
      request: {
        params: { userId },
        body: { status },
      },
    } = this.httpContext;

    try {
      const result = await this.chapterLeaderService.updateMemberStatus(userId, {
        status,
      });

      response.json({
        success: true,
        message: result.message,
      });
    } catch (error: any) {
      throw new ValidationError(error.message);
    }
  }

  @httpGet("/chapter-name/:chapterId", authenticate, requireChapterLeader, verifyChapterAccess)
  async getChapterName() {
    const {
      response,
      request: {
        params: { chapterId },
      },
    } = this.httpContext;

    try {
      const chapterName = await this.chapterLeaderService.getChapterName(chapterId);

      response.json({
        success: true,
        data: { name: chapterName },
      });
    } catch (error: any) {
      throw new ValidationError(error.message);
    }
  }

  // Convenience endpoint for current user's chapter
  @httpGet("/my-stats", authenticate, requireChapterLeader)
  async getMyChapterStats() {
    const {
      response,
      request: { user },
    } = this.httpContext;

    try {
      if (!user?.chapter_id) {
        throw new ForbiddenError("Chapter assignment required");
      }

      const stats = await this.chapterLeaderService.getChapterStats(
        user.chapter_id
      );

      response.json({
        success: true,
        data: stats,
      });
    } catch (error: any) {
      throw new ValidationError(error.message);
    }
  }

  @httpGet("/my-members", authenticate, requireChapterLeader)
  async getMyChapterMembers() {
    const {
      response,
      request: {
        user,
        query: { page, limit },
      },
    } = this.httpContext;

    try {
      if (!user?.chapter_id) {
        throw new ForbiddenError("Chapter assignment required");
      }

      const result = await this.chapterLeaderService.getChapterMembers(
        user.chapter_id,
        page ? parseInt(page as string) : 1,
        limit ? parseInt(limit as string) : 20
      );

      response.json({
        success: true,
        data: result.data,
        pagination: result.pagination,
      });
    } catch (error: any) {
      throw new ValidationError(error.message);
    }
  }

  @httpGet("/my-trades", authenticate, requireChapterLeader)
  async getMyChapterTrades() {
    const {
      response,
      request: {
        user,
        query: { page, limit, status, dateFrom, dateTo },
      },
    } = this.httpContext;

    try {
      if (!user?.chapter_id) {
        throw new ForbiddenError("Chapter assignment required");
      }

      const result = await this.chapterLeaderService.getChapterTrades(
        user.chapter_id,
        page ? parseInt(page as string) : 1,
        limit ? parseInt(limit as string) : 20,
        {
          status: status as string,
          dateFrom: dateFrom as string,
          dateTo: dateTo as string,
        }
      );

      response.json({
        success: true,
        data: result.data,
        pagination: result.pagination,
      });
    } catch (error: any) {
      throw new ValidationError(error.message);
    }
  }

  @httpGet("/my-activity", authenticate, requireChapterLeader)
  async getMyChapterActivity() {
    const {
      response,
      request: {
        user,
        query: { limit },
      },
    } = this.httpContext;

    try {
      if (!user?.chapter_id) {
        throw new ForbiddenError("Chapter assignment required");
      }

      const activities = await this.chapterLeaderService.getChapterActivity(
        user.chapter_id,
        limit ? parseInt(limit as string) : 50
      );

      response.json({
        success: true,
        data: activities,
      });
    } catch (error: any) {
      throw new ValidationError(error.message);
    }
  }

  @httpGet("/my-pending-actions", authenticate, requireChapterLeader)
  async getMyPendingActions() {
    const {
      response,
      request: { user },
    } = this.httpContext;

    try {
      if (!user?.chapter_id) {
        throw new ForbiddenError("Chapter assignment required");
      }

      const actions = await this.chapterLeaderService.getPendingActions(
        user.chapter_id
      );

      response.json({
        success: true,
        data: actions,
      });
    } catch (error: any) {
      throw new ValidationError(error.message);
    }
  }
}
