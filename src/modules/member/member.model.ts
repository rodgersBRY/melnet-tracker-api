import { model, Schema, Document, Types } from "mongoose";

export type MetricType = "participation" | "learning" | "activity" | "networking" | "trade";

export interface IMetric extends Document {
  id: Types.ObjectId;
  user_id: Types.ObjectId;
  chapter_id: Types.ObjectId;
  metric_type: MetricType;
  value: number;
  description?: string;
  date: Date;
  created_at: Date;
  updated_at: Date;
}

const metricSchema = new Schema<IMetric>(
  {
    user_id: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    chapter_id: {
      type: Schema.Types.ObjectId,
      ref: "Chapter",
      required: true,
    },
    metric_type: {
      type: String,
      required: true,
      enum: ["participation", "learning", "activity", "networking", "trade"],
    },
    value: {
      type: Number,
      required: true,
      min: 0,
    },
    description: {
      type: String,
      required: false,
      trim: true,
    },
    date: {
      type: Date,
      required: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

metricSchema.index({ user_id: 1 });
metricSchema.index({ chapter_id: 1 });
metricSchema.index({ metric_type: 1 });
metricSchema.index({ date: 1 });

export const Metric = model<IMetric>("Metric", metricSchema);

export interface ITrade extends Document {
  id: Types.ObjectId;
  seller_id: Types.ObjectId;
  buyer_id: Types.ObjectId;
  seller_business: string;
  buyer_business: string;
  amount: number;
  description: string;
  date: Date;
  chapter_id: Types.ObjectId;
  status?: string;
  mpesa_reference?: string;
  mpesa_receipt?: string;
  payment_date?: Date;
  payment_error?: string;
  created_at: Date;
  updated_at: Date;
}

const tradeSchema = new Schema<ITrade>(
  {
    seller_id: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    buyer_id: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    seller_business: {
      type: String,
      required: true,
      trim: true,
    },
    buyer_business: {
      type: String,
      required: true,
      trim: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    description: {
      type: String,
      required: true,
      trim: true,
    },
    date: {
      type: Date,
      required: true,
    },
    chapter_id: {
      type: Schema.Types.ObjectId,
      ref: "Chapter",
      required: true,
    },
    status: {
      type: String,
      required: false,
      enum: ["pending", "invoiced", "paid", "failed", "cancelled"],
      default: "pending",
    },
    mpesa_reference: {
      type: String,
      required: false,
    },
    mpesa_receipt: {
      type: String,
      required: false,
    },
    payment_date: {
      type: Date,
      required: false,
    },
    payment_error: {
      type: String,
      required: false,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

tradeSchema.index({ seller_id: 1 });
tradeSchema.index({ buyer_id: 1 });
tradeSchema.index({ chapter_id: 1 });
tradeSchema.index({ date: 1 });

export const Trade = model<ITrade>("Trade", tradeSchema);
