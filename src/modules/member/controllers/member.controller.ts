import { inject } from "inversify";
import {
  BaseHttpController,
  controller,
  httpPost,
  httpGet,
  httpPut,
} from "inversify-express-utils";
import { MemberService } from "../member.service";
import { validate } from "../../../shared/middleware/validation";
import { authenticate } from "../../../shared/middleware/auth.middleware";
import {
  ValidationError,
  NotFoundError,
} from "../../../shared/errors/AppError";

@controller("/v1/member")
export class MemberController extends BaseHttpController {
  @inject(MemberService)
  private memberService!: MemberService;

  @httpPost(
    "/metrics",
    authenticate,
    validate([
      {
        field: "metric_type",
        required: true,
        type: "string",
        custom: (value) =>
          ["participation", "learning", "activity", "networking", "trade"].includes(value) ||
          "metric_type must be one of: participation, learning, activity, networking, trade",
      },
      { field: "value", required: true, type: "number", min: 0 },
      { field: "description", required: false, type: "string" },
      { field: "date", required: true, type: "string" },
      { field: "chapter_id", required: true, type: "string" },
    ])
  )
  async addMetric() {
    const {
      response,
      request: {
        body: { metric_type, value, description, date, chapter_id },
        user,
      },
    } = this.httpContext;

    try {
      const metric = await this.memberService.addMetric(user!.id, {
        metric_type,
        value,
        description,
        date,
        chapter_id,
      });

      response.json({
        success: true,
        data: metric,
      });
    } catch (error: any) {
      throw new ValidationError(error.message);
    }
  }

  @httpGet("/metrics", authenticate)
  async getUserMetrics() {
    const {
      response,
      request: {
        user,
        query: { startDate, endDate },
      },
    } = this.httpContext;

    try {
      const metrics = await this.memberService.getUserMetrics(
        user!.id,
        startDate as string,
        endDate as string
      );

      response.json({
        success: true,
        data: metrics,
      });
    } catch (error: any) {
      throw new ValidationError(error.message);
    }
  }

  @httpGet("/metrics/summary", authenticate)
  async getMetricsSummary() {
    const {
      response,
      request: {
        user,
        query: { period },
      },
    } = this.httpContext;

    try {
      const summary = await this.memberService.getMetricsSummary(
        user!.id,
        (period as "month" | "quarter" | "year") || "month"
      );

      response.json({
        success: true,
        data: summary,
      });
    } catch (error: any) {
      throw new ValidationError(error.message);
    }
  }

  @httpPut(
    "/profile",
    authenticate,
    validate([
      { field: "full_name", required: false, type: "string", minLength: 2 },
      { field: "business_name", required: false, type: "string" },
      { field: "business_description", required: false, type: "string" },
      { field: "phone", required: false, type: "string" },
    ])
  )
  async updateProfile() {
    const {
      response,
      request: {
        body: { full_name, business_name, business_description, phone },
        user,
      },
    } = this.httpContext;

    try {
      const profile = await this.memberService.updateProfile(user!.id, {
        full_name,
        business_name,
        business_description,
        phone,
      });

      response.json({
        success: true,
        data: profile,
      });
    } catch (error: any) {
      if (error.message.includes("not found")) {
        throw new NotFoundError("User not found");
      }
      throw new ValidationError(error.message);
    }
  }

  @httpPost(
    "/trades",
    authenticate,
    validate([
      { field: "buyer_id", required: true, type: "string" },
      { field: "seller_business", required: true, type: "string" },
      { field: "buyer_business", required: true, type: "string" },
      { field: "amount", required: true, type: "number", min: 0 },
      { field: "description", required: true, type: "string" },
      { field: "date", required: true, type: "string" },
      { field: "chapter_id", required: true, type: "string" },
    ])
  )
  async createTrade() {
    const {
      response,
      request: {
        body: {
          buyer_id,
          seller_business,
          buyer_business,
          amount,
          description,
          date,
          chapter_id,
        },
        user,
      },
    } = this.httpContext;

    try {
      const trade = await this.memberService.createTrade(user!.id, {
        buyer_id,
        seller_business,
        buyer_business,
        amount,
        description,
        date,
        chapter_id,
      });

      response.json({
        success: true,
        data: trade,
      });
    } catch (error: any) {
      throw new ValidationError(error.message);
    }
  }

  @httpGet("/trades", authenticate)
  async getUserTrades() {
    const {
      response,
      request: { user },
    } = this.httpContext;

    try {
      const trades = await this.memberService.getUserTrades(user!.id);

      response.json({
        success: true,
        data: trades,
      });
    } catch (error: any) {
      throw new ValidationError(error.message);
    }
  }

  @httpGet("/leaderboard/:chapterId")
  async getChapterLeaderboard() {
    const {
      response,
      request: {
        params: { chapterId },
        query: { period },
      },
    } = this.httpContext;

    try {
      const leaderboard = await this.memberService.getChapterLeaderboard(
        chapterId,
        (period as "month" | "quarter" | "year") || "month"
      );

      response.json({
        success: true,
        data: leaderboard,
      });
    } catch (error: any) {
      throw new ValidationError(error.message);
    }
  }

  @httpGet("/chapters/:chapterId/members", authenticate)
  async getChapterMembers() {
    const {
      response,
      request: {
        params: { chapterId },
      },
    } = this.httpContext;

    try {
      const members = await this.memberService.getChapterMembers(chapterId);

      response.json({
        success: true,
        data: members,
      });
    } catch (error: any) {
      throw new ValidationError(error.message);
    }
  }

  @httpPut(
    "/trades/:tradeId/status",
    authenticate,
    validate([
      {
        field: "status",
        required: true,
        type: "string",
        custom: (value) =>
          ["pending", "invoiced", "paid", "failed", "cancelled"].includes(value) ||
          "status must be one of: pending, invoiced, paid, failed, cancelled",
      },
      { field: "mpesaReference", required: false, type: "string" },
    ])
  )
  async updateTradeStatus() {
    const {
      response,
      request: {
        params: { tradeId },
        body: { status, mpesaReference },
      },
    } = this.httpContext;

    try {
      const trade = await this.memberService.updateTradeStatus(
        tradeId,
        status,
        mpesaReference
      );

      response.json({
        success: true,
        data: trade,
      });
    } catch (error: any) {
      throw new ValidationError(error.message);
    }
  }
}
