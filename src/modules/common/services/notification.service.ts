import { injectable } from "inversify";
import { User } from "../../auth/user.model";
import { AuditLog } from "../../admin/models/auditLog.model";
import { Types } from "mongoose";
import { logger } from "../../../config/logger";

export type NotificationType = "invoice" | "reminder" | "payment_confirmation" | "chapter_announcement";

export interface NotificationData {
  type: NotificationType;
  recipients: string[]; // email addresses or user IDs
  data: any;
  senderId?: string;
}

export interface EmailTemplate {
  subject: string;
  html: string;
  text?: string;
}

@injectable()
export class NotificationService {
  async sendNotifications(notificationData: NotificationData): Promise<{
    success: boolean;
    message: string;
    results: any[];
  }> {
    try {
      logger.info(`Sending ${notificationData.type} notification to ${notificationData.recipients.length} recipients`);

      const emailTemplate = await this.generateEmailTemplate(notificationData);

      // In production, integrate with email service (SendGrid, AWS SES, etc.)
      const emailPromises = notificationData.recipients.map(async (recipient) => {
        try {
          // Simulate email sending for now
          logger.info(`Sending ${notificationData.type} email to ${recipient}`);
          logger.debug(`Subject: ${emailTemplate.subject}`);

          // TODO: Replace with actual email service integration
          const result = await this.simulateEmailSend(recipient, emailTemplate);

          return {
            recipient,
            success: true,
            messageId: result.messageId,
          };
        } catch (error: any) {
          logger.error(`Failed to send email to ${recipient}:`, error);
          return {
            recipient,
            success: false,
            error: error.message
          };
        }
      });

      const results = await Promise.all(emailPromises);
      const successful = results.filter((r) => r.success).length;
      const failed = results.filter((r) => !r.success).length;

      // Log notification activity
      await this.logNotificationActivity(notificationData, successful, failed);

      logger.info(`Notification batch completed: ${successful} successful, ${failed} failed`);

      return {
        success: true,
        message: `Notifications sent: ${successful} successful, ${failed} failed`,
        results,
      };
    } catch (error) {
      logger.error("Error sending notifications:", error);
      throw new Error("Failed to send notifications");
    }
  }

  async sendChapterReminder(chapterId: string, message: string, type: string, senderId: string): Promise<{
    success: boolean;
    message: string;
  }> {
    try {
      // Get all chapter members
      const members = await User.find({
        chapter_id: new Types.ObjectId(chapterId),
        is_active: true,
      }).select("email name").lean();

      if (members.length === 0) {
        return {
          success: false,
          message: "No active members found in this chapter",
        };
      }

      const recipients = members.map(m => m.email).filter(Boolean);

      const result = await this.sendNotifications({
        type: "reminder",
        recipients,
        senderId,
        data: {
          type,
          message,
          chapterId,
          dashboardUrl: process.env.FRONTEND_URL || "https://app.plant.com",
        },
      });

      return {
        success: result.success,
        message: `Reminder sent to ${recipients.length} members`,
      };
    } catch (error) {
      logger.error("Error sending chapter reminder:", error);
      throw new Error("Failed to send chapter reminder");
    }
  }

  private async generateEmailTemplate(notificationData: NotificationData): Promise<EmailTemplate> {
    switch (notificationData.type) {
      case "invoice":
        return this.generateInvoiceEmail(notificationData.data);
      case "reminder":
        return this.generateReminderEmail(notificationData.data);
      case "payment_confirmation":
        return this.generatePaymentConfirmationEmail(notificationData.data);
      case "chapter_announcement":
        return this.generateChapterAnnouncementEmail(notificationData.data);
      default:
        throw new Error("Invalid notification type");
    }
  }

  private generateInvoiceEmail(data: any): EmailTemplate {
    return {
      subject: `PLANT Invoice ${data.invoiceNumber} - Payment Required`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #2563eb;">PLANT Metrics Trade Invoice</h2>
          <p>Dear ${data.memberName},</p>
          <p>Your trade declaration has been processed and an invoice has been generated.</p>

          <div style="background-color: #f3f4f6; padding: 20px; border-radius: 8px; margin: 20px 0;">
            <h3>Invoice Details</h3>
            <p><strong>Invoice Number:</strong> ${data.invoiceNumber}</p>
            <p><strong>Amount:</strong> KES ${Number(data.amount).toLocaleString()}</p>
            <p><strong>Trade Description:</strong> ${data.description}</p>
            <p><strong>Due Date:</strong> ${data.dueDate}</p>
          </div>

          <h3>Payment Options</h3>
          <ol>
            <li>Use the MPESA STK Push sent to your phone</li>
            <li>Pay manually via MPESA Paybill: 522533, Account: PLANT</li>
            <li>Use invoice number ${data.invoiceNumber} as reference</li>
          </ol>

          <p style="margin-top: 30px;">Thank you for your participation in PLANT Metrics!</p>
          <p>Best regards,<br>PLANT Metrics Team</p>
        </div>
      `,
    };
  }

  private generateReminderEmail(data: any): EmailTemplate {
    return {
      subject: "PLANT Metrics Reminder - Update Your Progress",
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #2563eb;">PLANT Metrics Reminder</h2>
          <p>Dear ${data.memberName || "Member"},</p>
          <p>This is a friendly reminder: ${data.message}</p>

          <div style="background-color: #f3f4f6; padding: 20px; border-radius: 8px; margin: 20px 0;">
            <h3>Your Current Progress</h3>
            <p><strong>Participation:</strong> ${data.currentMetrics?.participation || 0}</p>
            <p><strong>Learning:</strong> ${data.currentMetrics?.learning || 0}</p>
            <p><strong>Activity:</strong> ${data.currentMetrics?.activity || 0}</p>
            <p><strong>Networking:</strong> ${data.currentMetrics?.networking || 0}</p>
            <p><strong>Trade:</strong> ${data.currentMetrics?.trade || 0}</p>
          </div>

          <p>Don't forget to log your business activities and track your networking progress!</p>
          <p><a href="${data.dashboardUrl}" style="background-color: #2563eb; color: white; padding: 10px 20px; text-decoration: none; border-radius: 4px;">Update Metrics Now</a></p>

          <p style="margin-top: 30px;">Keep growing your business network!</p>
          <p>Best regards,<br>PLANT Metrics Team</p>
        </div>
      `,
    };
  }

  private generatePaymentConfirmationEmail(data: any): EmailTemplate {
    return {
      subject: "PLANT Payment Confirmation - Thank You",
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #10b981;">Payment Confirmed!</h2>
          <p>Dear ${data.memberName},</p>
          <p>Your payment has been successfully processed. Thank you!</p>

          <div style="background-color: #ecfdf5; padding: 20px; border-radius: 8px; margin: 20px 0;">
            <h3>Payment Details</h3>
            <p><strong>Invoice Number:</strong> ${data.invoiceNumber}</p>
            <p><strong>Amount Paid:</strong> KES ${Number(data.amount).toLocaleString()}</p>
            <p><strong>MPESA Reference:</strong> ${data.mpesaReference}</p>
            <p><strong>Payment Date:</strong> ${data.paymentDate}</p>
          </div>

          <p>Your trade declaration is now complete and has been recorded in the system.</p>
          <p>You can view your transaction history in your dashboard.</p>

          <p style="margin-top: 30px;">Thank you for your business!</p>
          <p>Best regards,<br>PLANT Metrics Team</p>
        </div>
      `,
    };
  }

  private generateChapterAnnouncementEmail(data: any): EmailTemplate {
    return {
      subject: data.subject || "PLANT Chapter Announcement",
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #2563eb;">Chapter Announcement</h2>
          <p>Dear Chapter Members,</p>

          <div style="background-color: #f3f4f6; padding: 20px; border-radius: 8px; margin: 20px 0;">
            <h3>${data.title}</h3>
            <div>${data.content}</div>
          </div>

          <p>From: ${data.senderName} (Chapter Leader)</p>
          <p>Date: ${new Date().toLocaleDateString()}</p>

          <p style="margin-top: 30px;">Best regards,<br>${data.chapterName} Chapter</p>
        </div>
      `,
    };
  }

  private async simulateEmailSend(_recipient: string, _template: EmailTemplate): Promise<{ messageId: string }> {
    // Simulate email service delay
    await new Promise(resolve => setTimeout(resolve, 100));

    // In production, replace with actual email service
    // Example: SendGrid, AWS SES, Nodemailer, etc.

    return {
      messageId: `sim_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`,
    };
  }

  private async logNotificationActivity(
    notificationData: NotificationData,
    successful: number,
    failed: number
  ): Promise<void> {
    try {
      await AuditLog.create({
        user_id: notificationData.senderId ? new Types.ObjectId(notificationData.senderId) : undefined,
        action: "notification_sent",
        table_name: "notifications",
        new_values: {
          type: notificationData.type,
          recipients_count: notificationData.recipients.length,
          successful_count: successful,
          failed_count: failed,
        },
      });
    } catch (error) {
      logger.warn("Failed to log notification activity", error);
    }
  }
}