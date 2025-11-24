import { inject } from "inversify";
import {
  BaseHttpController,
  controller,
  httpGet,
} from "inversify-express-utils";
import { ChapterService } from "../services/chapter.service";
import { authenticate } from "../../../shared/middleware/auth.middleware";
import { ValidationError, NotFoundError } from "../../../shared/errors/AppError";

@controller("/v1/chapters")
export class ChapterController extends BaseHttpController {
  @inject(ChapterService)
  private chapterService!: ChapterService;

  @httpGet("/", authenticate)
  async getChapters() {
    const { response } = this.httpContext;

    try {
      const chapters = await this.chapterService.getChapters();

      response.json({
        success: true,
        data: chapters,
      });
    } catch (error: any) {
      throw new ValidationError(error.message);
    }
  }

  @httpGet("/:chapterId", authenticate)
  async getChapterById() {
    const {
      response,
      request: {
        params: { chapterId },
      },
    } = this.httpContext;

    try {
      const chapter = await this.chapterService.getChapterById(chapterId);

      if (!chapter) {
        throw new NotFoundError("Chapter not found");
      }

      response.json({
        success: true,
        data: chapter,
      });
    } catch (error: any) {
      if (error instanceof NotFoundError) {
        throw error;
      }
      throw new ValidationError(error.message);
    }
  }
}