import { inject } from "inversify";
import {
  BaseHttpController,
  controller,
  httpPost,
} from "inversify-express-utils";
import { NotificationService, NotificationType } from "../services/notification.service";
import { authenticate, authorize } from "../../../shared/middleware/auth.middleware";
import { validate } from "../../../shared/middleware/validation";
import { ValidationError } from "../../../shared/errors/AppError";

@controller("/v1/notifications")
export class NotificationController extends BaseHttpController {
  @inject(NotificationService)
  private notificationService!: NotificationService;

  @httpPost(
    "/send",
    authenticate,
    authorize(["administrator", "chapter_leader"]),
    validate([
      {
        field: "type",
        required: true,
        type: "string",
        custom: (value) =>
          ["invoice", "reminder", "payment_confirmation", "chapter_announcement"].includes(value) ||
          "type must be one of: invoice, reminder, payment_confirmation, chapter_announcement",
      },
      { field: "recipients", required: true },
      { field: "data", required: true },
    ])
  )
  async sendNotifications() {
    const {
      response,
      request: {
        body: { type, recipients, data },
        user,
      },
    } = this.httpContext;

    try {
      if (!user?.id) {
        throw new ValidationError("User authentication required");
      }

      const result = await this.notificationService.sendNotifications({
        type: type as NotificationType,
        recipients: Array.isArray(recipients) ? recipients : [recipients],
        data,
        senderId: user.id,
      });

      response.json({
        success: true,
        message: result.message,
        results: result.results,
      });
    } catch (error: any) {
      throw new ValidationError(error.message);
    }
  }

  @httpPost(
    "/chapter-reminder",
    authenticate,
    authorize(["chapter_leader", "administrator"]),
    validate([
      { field: "chapterId", required: true, type: "string" },
      { field: "message", required: true, type: "string", minLength: 10 },
      {
        field: "type",
        required: true,
        type: "string",
        custom: (value) =>
          ["metrics", "payment", "general"].includes(value) ||
          "type must be one of: metrics, payment, general",
      },
    ])
  )
  async sendChapterReminder() {
    const {
      response,
      request: {
        body: { chapterId, message, type },
        user,
      },
    } = this.httpContext;

    try {
      if (!user?.id) {
        throw new ValidationError("User authentication required");
      }

      // Verify user has access to this chapter
      if (user.role !== "administrator" && user.chapter_id !== chapterId) {
        throw new ValidationError("Access denied to this chapter");
      }

      const result = await this.notificationService.sendChapterReminder(
        chapterId,
        message,
        type,
        user.id
      );

      response.json({
        success: result.success,
        message: result.message,
      });
    } catch (error: any) {
      throw new ValidationError(error.message);
    }
  }
}