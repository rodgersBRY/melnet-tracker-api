import { model, Schema, Document, Types } from "mongoose";

export interface IAuditLog extends Document {
  id: Types.ObjectId;
  action: string;
  table_name?: string;
  old_values?: any;
  new_values?: any;
  user_id?: Types.ObjectId;
  created_at: Date;
}

const auditLogSchema = new Schema<IAuditLog>(
  {
    action: {
      type: String,
      required: true,
      trim: true,
    },
    table_name: {
      type: String,
      required: false,
      trim: true,
    },
    old_values: {
      type: Schema.Types.Mixed,
      required: false,
    },
    new_values: {
      type: Schema.Types.Mixed,
      required: false,
    },
    user_id: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: false,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    versionKey: false,
  }
);

auditLogSchema.index({ action: 1 });
auditLogSchema.index({ user_id: 1 });
auditLogSchema.index({ created_at: -1 });

export const AuditLog = model<IAuditLog>("AuditLog", auditLogSchema);
