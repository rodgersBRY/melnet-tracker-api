import { model, Schema, Document, Types } from "mongoose";
import bcrypt from "bcrypt";

export enum UserRole {
  "admin",
  "member",
  "chapter-leader",
}

export interface IProfile extends Document {
  id: Types.ObjectId;
  email: string;
  name: string;
  role?: UserRole;
  chapter_id?: Types.ObjectId;
  business_name?: string;
  business_description?: string;
  phone?: string;
  is_active: boolean;
  password: string;
  created_at: Date;
  updated_at: Date;
  comparePassword(candidate: string): Promise<boolean>;
}

const profileSchema = new Schema<IProfile>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    phone: {
      type: String,
      required: false,
    },
    role: {
      type: String,
      required: false,
      enum: ["admin", "member", "chapter-leader"],
      lowercase: true,
    },
    chapter_id: {
      type: Schema.Types.ObjectId,
      ref: "Chapter",
      required: false,
    },
    business_name: {
      type: String,
      required: false,
      trim: true,
    },
    business_description: {
      type: String,
      required: false,
      trim: true,
    },
    is_active: { type: Boolean, default: true },
    password: {
      type: String,
      required: true,
      minlength: 6,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

profileSchema.index({ role: 1 });
profileSchema.index({ chapter_id: 1 });

profileSchema.pre("save", async function (next) {
  if (!this.isModified("password")) return next();
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);

  next();
});

profileSchema.methods.comparePassword = async function (candidate: string) {
  return bcrypt.compare(candidate, this.password);
};

// profileSchema.set("toJSON", {
//   transform: (_, ret) => {
//     delete ret.password;
//     return ret;
//   },
// });

export const User = model<IProfile>("User", profileSchema);
