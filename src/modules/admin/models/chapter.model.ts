import { model, Schema, Document, Types } from "mongoose";

export interface IChapter extends Document {
  id: Types.ObjectId;
  name: string;
  leader_id?: Types.ObjectId;
  created_at: Date;
  updated_at: Date;
}

const chapterSchema = new Schema<IChapter>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      unique: true,
    },
    leader_id: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: false,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

chapterSchema.index({ name: 1 });
chapterSchema.index({ leader_id: 1 });

export const Chapter = model<IChapter>("Chapter", chapterSchema);
