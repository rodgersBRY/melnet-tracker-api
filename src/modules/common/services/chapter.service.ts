import { injectable } from "inversify";
import { Chapter } from "../../admin/models/chapter.model";
import { User } from "../../auth/user.model";
import { Types } from "mongoose";
import { logger } from "../../../config/logger";

@injectable()
export class ChapterService {
  async getChapters() {
    try {
      const chapters = await Chapter.find()
        .populate("leader_id", "name email")
        .sort({ created_at: -1 })
        .lean();

      return chapters.map((chapter) => ({
        id: (chapter._id as Types.ObjectId).toString(),
        name: chapter.name,
        leader_id: chapter.leader_id ? (chapter.leader_id as any)._id?.toString() : null,
        leader_name: chapter.leader_id ? (chapter.leader_id as any).name : null,
        leader_email: chapter.leader_id ? (chapter.leader_id as any).email : null,
        created_at: chapter.created_at?.toISOString(),
        updated_at: chapter.updated_at?.toISOString(),
      }));
    } catch (error) {
      logger.error("get-chapters-error %o", error);
      throw new Error("Failed to get chapters");
    }
  }

  async getChapterById(id: string) {
    try {
      const chapter = await Chapter.findById(id)
        .populate("leader_id", "name email business_name")
        .lean();

      if (!chapter) {
        return null;
      }

      // Get member count
      const memberCount = await User.countDocuments({
        chapter_id: new Types.ObjectId(id),
      });

      return {
        id: (chapter._id as Types.ObjectId).toString(),
        name: chapter.name,
        leader_id: chapter.leader_id ? (chapter.leader_id as any)._id?.toString() : null,
        leader: chapter.leader_id ? {
          name: (chapter.leader_id as any).name,
          email: (chapter.leader_id as any).email,
          business_name: (chapter.leader_id as any).business_name,
        } : null,
        member_count: memberCount,
        created_at: chapter.created_at?.toISOString(),
        updated_at: chapter.updated_at?.toISOString(),
      };
    } catch (error) {
      logger.error("get-chapter-by-id-error %o", error);
      throw new Error("Failed to get chapter");
    }
  }
}