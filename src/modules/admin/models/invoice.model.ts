import { model, Schema, Document, Types } from "mongoose";

export interface IInvoice extends Document {
  id: Types.ObjectId;
  trade_id: Types.ObjectId;
  invoice_number: string;
  amount: number;
  issued_at: Date;
  paid_at?: Date;
  file_url?: string;
  created_at: Date;
  updated_at: Date;
}

const invoiceSchema = new Schema<IInvoice>(
  {
    trade_id: {
      type: Schema.Types.ObjectId,
      ref: "Trade",
      required: true,
    },
    invoice_number: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    issued_at: {
      type: Date,
      required: true,
    },
    paid_at: {
      type: Date,
      required: false,
    },
    file_url: {
      type: String,
      required: false,
      trim: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

invoiceSchema.index({ trade_id: 1 });
invoiceSchema.index({ invoice_number: 1 });
invoiceSchema.index({ issued_at: 1 });

export const Invoice = model<IInvoice>("Invoice", invoiceSchema);
