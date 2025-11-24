import { inject } from "inversify";
import {
  BaseHttpController,
  controller,
  httpPost,
} from "inversify-express-utils";
import { ReportService, ReportType, ReportFormat } from "../services/report.service";
import { authenticate, authorize } from "../../../shared/middleware/auth.middleware";
import { validate } from "../../../shared/middleware/validation";
import { ValidationError } from "../../../shared/errors/AppError";

@controller("/v1/reports")
export class ReportController extends BaseHttpController {
  @inject(ReportService)
  private reportService!: ReportService;

  @httpPost(
    "/generate",
    authenticate,
    authorize(["administrator", "chapter_leader"]),
    validate([
      {
        field: "reportType",
        required: true,
        type: "string",
        custom: (value) =>
          ["metrics", "trades", "financial", "members", "chapters"].includes(value) ||
          "reportType must be one of: metrics, trades, financial, members, chapters",
      },
      {
        field: "format",
        required: true,
        type: "string",
        custom: (value) =>
          ["excel", "pdf"].includes(value) ||
          "format must be either 'excel' or 'pdf'",
      },
      { field: "startDate", required: true, type: "string" },
      { field: "endDate", required: true, type: "string" },
    ])
  )
  async generateReport() {
    const {
      response,
      request: {
        body: { reportType, format, startDate, endDate, chapterId },
        user,
      },
    } = this.httpContext;

    try {
      if (!user?.id) {
        throw new ValidationError("User authentication required");
      }

      const reportBuffer = await this.reportService.generateReport({
        reportType: reportType as ReportType,
        startDate: new Date(startDate),
        endDate: new Date(endDate),
        format: format as ReportFormat,
        userId: user.id,
        chapterId: chapterId || user.chapter_id,
      });

      const fileName = `${reportType}_report_${new Date(startDate).toISOString().split('T')[0]}_to_${new Date(endDate).toISOString().split('T')[0]}.${format === 'excel' ? 'xlsx' : 'pdf'}`;

      response.setHeader('Content-Type', format === 'excel' ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' : 'application/pdf');
      response.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);

      response.end(reportBuffer);
    } catch (error: any) {
      throw new ValidationError(error.message);
    }
  }
}