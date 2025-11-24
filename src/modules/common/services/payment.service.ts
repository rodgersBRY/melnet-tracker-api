import { injectable } from "inversify";
import { Trade } from "../../member/member.model";
import { Invoice } from "../../admin/models/invoice.model";
import { AuditLog } from "../../admin/models/auditLog.model";
import { Types } from "mongoose";
import { logger } from "../../../config/logger";

export interface PaymentRequest {
  tradeId: string;
  phoneNumber: string;
  amount: number;
}

export interface MPESAResponse {
  ResponseCode: string;
  ResponseDescription: string;
  MerchantRequestID: string;
  CheckoutRequestID: string;
}

export interface PaymentCallbackData {
  MerchantRequestID: string;
  CheckoutRequestID: string;
  ResultCode: number;
  ResultDesc: string;
  Amount?: number;
  MpesaReceiptNumber?: string;
  TransactionDate?: string;
  PhoneNumber?: string;
}

@injectable()
export class PaymentService {
  async processPayment(paymentRequest: PaymentRequest): Promise<{
    success: boolean;
    message: string;
    checkoutRequestId?: string;
  }> {
    try {
      logger.info(`Processing payment for trade: ${paymentRequest.tradeId}, Amount: ${paymentRequest.amount}`);

      // Verify trade exists and is pending
      const trade = await Trade.findOne({
        _id: new Types.ObjectId(paymentRequest.tradeId),
        status: "pending"
      });

      if (!trade) {
        throw new Error("Trade not found or not in pending status");
      }

      // Initiate MPESA STK Push
      const mpesaResponse = await this.initiateMPESASTKPush(paymentRequest);

      if (mpesaResponse.ResponseCode === "0") {
        // Update trade with MPESA reference
        await Trade.findByIdAndUpdate(paymentRequest.tradeId, {
          mpesa_reference: mpesaResponse.CheckoutRequestID,
          status: "invoiced", // Will be updated to 'paid' when callback confirms
          updated_at: new Date(),
        });

        logger.info("MPESA STK Push initiated successfully:", mpesaResponse.CheckoutRequestID);

        return {
          success: true,
          message: "MPESA STK Push sent successfully",
          checkoutRequestId: mpesaResponse.CheckoutRequestID,
        };
      } else {
        throw new Error(`MPESA request failed: ${mpesaResponse.ResponseDescription}`);
      }
    } catch (error: any) {
      logger.error("Error processing payment:", error);
      throw new Error(`Failed to process payment: ${error.message}`);
    }
  }

  async handlePaymentCallback(callbackData: PaymentCallbackData): Promise<{
    success: boolean;
    message: string;
  }> {
    try {
      logger.info("Processing payment callback:", callbackData.CheckoutRequestID);

      // Find trade by checkout request ID
      const trade = await Trade.findOne({
        mpesa_reference: callbackData.CheckoutRequestID,
      });

      if (!trade) {
        logger.warn("Trade not found for checkout request:", callbackData.CheckoutRequestID);
        return {
          success: false,
          message: "Trade not found",
        };
      }

      if (callbackData.ResultCode === 0) {
        // Payment successful
        await Trade.findByIdAndUpdate((trade._id as Types.ObjectId), {
          status: "paid",
          mpesa_receipt: callbackData.MpesaReceiptNumber,
          payment_date: callbackData.TransactionDate ? new Date(callbackData.TransactionDate) : new Date(),
          updated_at: new Date(),
        });

        // Update invoice if exists
        await Invoice.findOneAndUpdate(
          { trade_id: (trade._id as Types.ObjectId) },
          {
            paid_at: new Date(),
            mpesa_reference: callbackData.MpesaReceiptNumber,
          }
        );

        // Log payment completion
        await this.logPaymentActivity((trade._id as Types.ObjectId).toString(), "payment_completed", {
          mpesa_receipt: callbackData.MpesaReceiptNumber,
          amount: callbackData.Amount,
        });

        logger.info("Payment completed successfully for trade:", trade._id);

        return {
          success: true,
          message: "Payment completed successfully",
        };
      } else {
        // Payment failed
        await Trade.findByIdAndUpdate((trade._id as Types.ObjectId), {
          status: "failed",
          payment_error: callbackData.ResultDesc,
          updated_at: new Date(),
        });

        // Log payment failure
        await this.logPaymentActivity((trade._id as Types.ObjectId).toString(), "payment_failed", {
          error_description: callbackData.ResultDesc,
          result_code: callbackData.ResultCode,
        });

        logger.warn("Payment failed for trade:", trade._id, callbackData.ResultDesc);

        return {
          success: false,
          message: `Payment failed: ${callbackData.ResultDesc}`,
        };
      }
    } catch (error: any) {
      logger.error("Error handling payment callback:", error);
      throw new Error(`Failed to handle payment callback: ${error.message}`);
    }
  }

  async generateInvoice(tradeId: string): Promise<{
    success: boolean;
    message: string;
    invoiceId?: string;
    invoiceNumber?: string;
    fileUrl?: string;
  }> {
    try {
      logger.info("Generating invoice for trade:", tradeId);

      // Get trade details
      const trade = await Trade.findById(tradeId)
        .populate("seller_id", "name email business_name phone")
        .populate("chapter_id", "name");

      if (!trade) {
        throw new Error("Trade not found");
      }

      // Check if invoice already exists
      const existingInvoice = await Invoice.findOne({ trade_id: trade._id });

      if (existingInvoice) {
        return {
          success: true,
          message: "Invoice already exists",
          invoiceId: (existingInvoice._id as Types.ObjectId).toString(),
          invoiceNumber: existingInvoice.invoice_number,
          fileUrl: existingInvoice.file_url,
        };
      }

      // Generate invoice number
      const invoiceNumber = `INV-${new Date().getFullYear()}-${Date.now()}`;

      // For now, we'll create a placeholder file URL
      // In production, generate actual PDF and upload to storage
      const fileUrl = `/invoices/${invoiceNumber}.pdf`;

      // Create invoice record
      const invoice = await Invoice.create({
        trade_id: trade._id,
        invoice_number: invoiceNumber,
        amount: trade.amount,
        file_url: fileUrl,
        issued_at: new Date(),
      });

      // Update trade status
      await Trade.findByIdAndUpdate(tradeId, {
        status: "invoiced",
        updated_at: new Date(),
      });

      logger.info("Invoice generated successfully:", invoiceNumber);

      return {
        success: true,
        message: "Invoice generated successfully",
        invoiceId: (invoice._id as Types.ObjectId).toString(),
        invoiceNumber,
        fileUrl,
      };
    } catch (error: any) {
      logger.error("Error generating invoice:", error);
      throw new Error(`Failed to generate invoice: ${error.message}`);
    }
  }

  private async initiateMPESASTKPush(paymentRequest: PaymentRequest): Promise<MPESAResponse> {
    // In production, this would make a real MPESA API call
    // For now, simulate the response

    logger.info(`Simulating MPESA STK Push for phone: ${paymentRequest.phoneNumber}, Amount: ${paymentRequest.amount}`);

    // Simulate successful response for development
    return {
      ResponseCode: "0",
      ResponseDescription: "Success. Request accepted for processing",
      MerchantRequestID: `MR${Date.now()}`,
      CheckoutRequestID: `ws_CO_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`,
    };

    // In production, implement actual MPESA API integration:
    /*
    try {
      const timestamp = new Date().toISOString().replace(/[^0-9]/g, '').slice(0, -3);
      const password = Buffer.from(businessShortCode + passkey + timestamp).toString('base64');

      const mpesaToken = await this.getMPESAAccessToken();

      const response = await fetch('https://sandbox.safaricom.co.ke/mpesa/stkpush/v1/processrequest', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${mpesaToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          BusinessShortCode: businessShortCode,
          Password: password,
          Timestamp: timestamp,
          TransactionType: 'CustomerPayBillOnline',
          Amount: paymentRequest.amount,
          PartyA: paymentRequest.phoneNumber,
          PartyB: businessShortCode,
          PhoneNumber: paymentRequest.phoneNumber,
          CallBackURL: `${process.env.API_BASE_URL}/v1/payments/mpesa-callback`,
          AccountReference: `PLANT_${paymentRequest.tradeId}`,
          TransactionDesc: 'PLANT Metrics Trade Payment'
        })
      });

      return await response.json();
    } catch (error) {
      logger.error('MPESA API error:', error);
      throw new Error('Failed to initiate MPESA payment');
    }
    */
  }

  // private async getMPESAAccessToken(): Promise<string> {
  //   // In production, implement MPESA OAuth token retrieval
  //   const consumerKey = process.env.MPESA_CONSUMER_KEY;
  //   const consumerSecret = process.env.MPESA_CONSUMER_SECRET;

  //   if (!consumerKey || !consumerSecret) {
  //     throw new Error("MPESA credentials not configured");
  //   }

  //   // Implementation would go here
  //   return "sandbox_token";
  // }

  private async logPaymentActivity(tradeId: string, action: string, data: any): Promise<void> {
    try {
      await AuditLog.create({
        action,
        table_name: "trades",
        record_id: new Types.ObjectId(tradeId),
        new_values: data,
      });
    } catch (error) {
      logger.warn("Failed to log payment activity", error);
    }
  }
}