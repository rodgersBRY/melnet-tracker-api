import { inject } from "inversify";
import {
  BaseHttpController,
  controller,
  httpPost,
} from "inversify-express-utils";
import { PaymentService, PaymentCallbackData } from "../services/payment.service";
import { authenticate } from "../../../shared/middleware/auth.middleware";
import { validate } from "../../../shared/middleware/validation";
import { ValidationError } from "../../../shared/errors/AppError";

@controller("/v1/payments")
export class PaymentController extends BaseHttpController {
  @inject(PaymentService)
  private paymentService!: PaymentService;

  @httpPost(
    "/process",
    authenticate,
    validate([
      { field: "tradeId", required: true, type: "string" },
      { field: "phoneNumber", required: true, type: "string" },
      { field: "amount", required: true, type: "number" },
    ])
  )
  async processPayment() {
    const {
      response,
      request: {
        body: { tradeId, phoneNumber, amount },
      },
    } = this.httpContext;

    try {
      const result = await this.paymentService.processPayment({
        tradeId,
        phoneNumber,
        amount,
      });

      response.json({
        success: result.success,
        message: result.message,
        checkoutRequestId: result.checkoutRequestId,
      });
    } catch (error: any) {
      throw new ValidationError(error.message);
    }
  }

  @httpPost("/mpesa-callback")
  async handleMpesaCallback() {
    const {
      response,
      request: { body },
    } = this.httpContext;

    try {
      // MPESA callback structure varies, but typically contains:
      const callbackData: PaymentCallbackData = {
        MerchantRequestID: body.Body?.stkCallback?.MerchantRequestID || body.MerchantRequestID,
        CheckoutRequestID: body.Body?.stkCallback?.CheckoutRequestID || body.CheckoutRequestID,
        ResultCode: body.Body?.stkCallback?.ResultCode || body.ResultCode,
        ResultDesc: body.Body?.stkCallback?.ResultDesc || body.ResultDesc,
        Amount: body.Body?.stkCallback?.CallbackMetadata?.Item?.find((item: any) => item.Name === "Amount")?.Value,
        MpesaReceiptNumber: body.Body?.stkCallback?.CallbackMetadata?.Item?.find((item: any) => item.Name === "MpesaReceiptNumber")?.Value,
        TransactionDate: body.Body?.stkCallback?.CallbackMetadata?.Item?.find((item: any) => item.Name === "TransactionDate")?.Value,
        PhoneNumber: body.Body?.stkCallback?.CallbackMetadata?.Item?.find((item: any) => item.Name === "PhoneNumber")?.Value,
      };

      const result = await this.paymentService.handlePaymentCallback(callbackData);

      response.json({
        success: result.success,
        message: result.message,
      });
    } catch (error: any) {
      // Don't throw errors for callbacks as MPESA expects 200 response
      response.status(200).json({
        success: false,
        message: error.message,
      });
    }
  }

  @httpPost(
    "/generate-invoice",
    authenticate,
    validate([
      { field: "tradeId", required: true, type: "string" },
    ])
  )
  async generateInvoice() {
    const {
      response,
      request: {
        body: { tradeId },
      },
    } = this.httpContext;

    try {
      const result = await this.paymentService.generateInvoice(tradeId);

      response.json({
        success: result.success,
        message: result.message,
        invoiceId: result.invoiceId,
        invoiceNumber: result.invoiceNumber,
        fileUrl: result.fileUrl,
      });
    } catch (error: any) {
      throw new ValidationError(error.message);
    }
  }
}