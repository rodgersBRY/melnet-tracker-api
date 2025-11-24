import { inject } from "inversify";
import {
  BaseHttpController,
  controller,
  httpPost,
  httpGet,
  httpPut,
  httpDelete,
} from "inversify-express-utils";
import { AdminService } from "../services/admin.service";
import { validate } from "../../../shared/middleware/validation";
import { authenticate } from "../../../shared/middleware/auth.middleware";
import {
  ValidationError,
  NotFoundError,
  ForbiddenError,
} from "../../../shared/errors/AppError";

// Middleware to check admin role
const requireAdmin = (req: any, res: any, next: any) => {
  if (!req.user || req.user.role !== "administrator") {
    throw new ForbiddenError("Administrator access required");
  }
  next();
};

@controller("/v1/admin")
export class AdminController extends BaseHttpController {
  @inject(AdminService)
  private adminService!: AdminService;

  @httpGet("/metrics", authenticate, requireAdmin)
  async getAdminMetrics() {
    const { response } = this.httpContext;

    try {
      const metrics = await this.adminService.getAdminMetrics();

      response.json({
        success: true,
        data: metrics,
      });
    } catch (error: any) {
      throw new ValidationError(error.message);
    }
  }

  @httpGet("/chapters/top", authenticate, requireAdmin)
  async getTopChapters() {
    const {
      response,
      request: {
        query: { limit },
      },
    } = this.httpContext;

    try {
      const chapters = await this.adminService.getTopChapters(
        limit ? parseInt(limit as string) : 10
      );

      response.json({
        success: true,
        data: chapters,
      });
    } catch (error: any) {
      throw new ValidationError(error.message);
    }
  }

  @httpGet("/users", authenticate, requireAdmin)
  async getUsers() {
    const {
      response,
      request: {
        query: { page, limit, role, chapter_id, search, is_active },
      },
    } = this.httpContext;

    try {
      const result = await this.adminService.getUsers(
        page ? parseInt(page as string) : 1,
        limit ? parseInt(limit as string) : 20,
        {
          role: role as string,
          chapter_id: chapter_id as string,
          search: search as string,
          is_active: is_active ? is_active === "true" : undefined,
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

  @httpPost(
    "/users",
    authenticate,
    requireAdmin,
    validate([
      { field: "email", required: true, type: "email" },
      { field: "name", required: true, type: "string", minLength: 2 },
      { field: "password", required: true, type: "string", minLength: 6 },
      {
        field: "role",
        required: true,
        type: "string",
        custom: (value) =>
          ["administrator", "member", "chapter_leader"].includes(value) ||
          "role must be one of: administrator, member, chapter_leader",
      },
      { field: "chapter_id", required: false, type: "string" },
      { field: "business_name", required: false, type: "string" },
      { field: "business_description", required: false, type: "string" },
      { field: "phone", required: false, type: "string" },
    ])
  )
  async createUser() {
    const {
      response,
      request: {
        body: {
          email,
          name,
          password,
          role,
          chapter_id,
          business_name,
          business_description,
          phone,
        },
      },
    } = this.httpContext;

    try {
      const user = await this.adminService.createUser({
        email,
        name,
        password,
        role,
        chapter_id,
        business_name,
        business_description,
        phone,
      });

      response.json({
        success: true,
        data: user,
      });
    } catch (error: any) {
      throw new ValidationError(error.message);
    }
  }

  @httpPut(
    "/users/:userId",
    authenticate,
    requireAdmin,
    validate([
      { field: "email", required: false, type: "email" },
      { field: "name", required: false, type: "string", minLength: 2 },
      {
        field: "role",
        required: false,
        type: "string",
        custom: (value) =>
          !value || ["administrator", "member", "chapter_leader"].includes(value) ||
          "role must be one of: administrator, member, chapter_leader",
      },
      { field: "chapter_id", required: false, type: "string" },
      { field: "business_name", required: false, type: "string" },
      { field: "business_description", required: false, type: "string" },
      { field: "phone", required: false, type: "string" },
      { field: "is_active", required: false, type: "boolean" },
    ])
  )
  async updateUser() {
    const {
      response,
      request: {
        params: { userId },
        body: {
          email,
          name,
          role,
          chapter_id,
          business_name,
          business_description,
          phone,
          is_active,
        },
      },
    } = this.httpContext;

    try {
      const user = await this.adminService.updateUser(userId, {
        email,
        name,
        role,
        chapter_id,
        business_name,
        business_description,
        phone,
        is_active,
      });

      response.json({
        success: true,
        data: user,
      });
    } catch (error: any) {
      if (error.message.includes("not found")) {
        throw new NotFoundError("User not found");
      }
      throw new ValidationError(error.message);
    }
  }

  @httpDelete("/users/:userId", authenticate, requireAdmin)
  async deleteUser() {
    const {
      response,
      request: {
        params: { userId },
      },
    } = this.httpContext;

    try {
      await this.adminService.deleteUser(userId);

      response.json({
        success: true,
        message: "User deleted successfully",
      });
    } catch (error: any) {
      if (error.message.includes("not found")) {
        throw new NotFoundError("User not found");
      }
      throw new ValidationError(error.message);
    }
  }

  @httpGet("/chapters", authenticate, requireAdmin)
  async getChapters() {
    const { response } = this.httpContext;

    try {
      const chapters = await this.adminService.getChapters();

      response.json({
        success: true,
        data: chapters,
      });
    } catch (error: any) {
      throw new ValidationError(error.message);
    }
  }

  @httpPost(
    "/chapters",
    authenticate,
    requireAdmin,
    validate([
      { field: "name", required: true, type: "string", minLength: 2 },
      { field: "leader_id", required: false, type: "string" },
    ])
  )
  async createChapter() {
    const {
      response,
      request: {
        body: { name, leader_id },
      },
    } = this.httpContext;

    try {
      const chapter = await this.adminService.createChapter({
        name,
        leader_id,
      });

      response.json({
        success: true,
        data: chapter,
      });
    } catch (error: any) {
      throw new ValidationError(error.message);
    }
  }

  @httpPut(
    "/chapters/:chapterId",
    authenticate,
    requireAdmin,
    validate([
      { field: "name", required: false, type: "string", minLength: 2 },
      { field: "leader_id", required: false, type: "string" },
    ])
  )
  async updateChapter() {
    const {
      response,
      request: {
        params: { chapterId },
        body: { name, leader_id },
      },
    } = this.httpContext;

    try {
      const chapter = await this.adminService.updateChapter(chapterId, {
        name,
        leader_id,
      });

      response.json({
        success: true,
        data: chapter,
      });
    } catch (error: any) {
      if (error.message.includes("not found")) {
        throw new NotFoundError("Chapter not found");
      }
      throw new ValidationError(error.message);
    }
  }

  @httpDelete("/chapters/:chapterId", authenticate, requireAdmin)
  async deleteChapter() {
    const {
      response,
      request: {
        params: { chapterId },
      },
    } = this.httpContext;

    try {
      await this.adminService.deleteChapter(chapterId);

      response.json({
        success: true,
        message: "Chapter deleted successfully",
      });
    } catch (error: any) {
      if (error.message.includes("not found")) {
        throw new NotFoundError("Chapter not found");
      }
      throw new ValidationError(error.message);
    }
  }

  @httpGet("/trades", authenticate, requireAdmin)
  async getTrades() {
    const {
      response,
      request: {
        query: { page, limit, status, chapter_id, date_from, date_to },
      },
    } = this.httpContext;

    try {
      const result = await this.adminService.getTrades(
        page ? parseInt(page as string) : 1,
        limit ? parseInt(limit as string) : 20,
        {
          status: status as string,
          chapter_id: chapter_id as string,
          date_from: date_from as string,
          date_to: date_to as string,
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

  @httpGet("/audit-logs", authenticate, requireAdmin)
  async getAuditLogs() {
    const {
      response,
      request: {
        query: { page, limit },
      },
    } = this.httpContext;

    try {
      const result = await this.adminService.getAuditLogs(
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
}
