import { injectable } from "inversify";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import { User } from "../../auth/user.model";
import { Metric, Trade } from "../../member/member.model";
import { Chapter } from "../../admin/models/chapter.model";
import { Invoice } from "../../admin/models/invoice.model";
import { AuditLog } from "../../admin/models/auditLog.model";
import { Types } from "mongoose";
import { logger } from "../../../config/logger";

export type ReportType = "metrics" | "trades" | "financial" | "members" | "chapters";
export type ReportFormat = "excel" | "pdf";

export interface ReportRequest {
  reportType: ReportType;
  startDate: Date;
  endDate: Date;
  format: ReportFormat;
  userId: string;
  chapterId?: string;
}

@injectable()
export class ReportService {
  async generateReport(request: ReportRequest): Promise<Buffer> {
    try {
      switch (request.reportType) {
        case "metrics":
          return await this.generateMetricsReport(request);
        case "trades":
          return await this.generateTradesReport(request);
        case "financial":
          return await this.generateFinancialReport(request);
        case "members":
          return await this.generateMembersReport(request);
        case "chapters":
          return await this.generateChaptersReport(request);
        default:
          throw new Error("Invalid report type");
      }
    } catch (error) {
      logger.error("generate-report-error %o", error);
      throw new Error("Failed to generate report");
    } finally {
      // Log report generation
      try {
        await this.logReportGeneration(request);
      } catch (logError) {
        logger.warn("Failed to log report generation", logError);
      }
    }
  }

  private async generateMetricsReport(request: ReportRequest): Promise<Buffer> {
    const query: any = {
      created_at: {
        $gte: request.startDate,
        $lte: request.endDate,
      },
    };

    if (request.chapterId) {
      query.chapter_id = new Types.ObjectId(request.chapterId);
    }

    const metrics = await Metric.find(query)
      .populate("user_id", "name email business_name")
      .populate("chapter_id", "name")
      .sort({ created_at: -1 })
      .lean();

    if (request.format === "excel") {
      return this.generateMetricsExcel(metrics, request);
    } else {
      return this.generateMetricsPDF(metrics, request);
    }
  }

  private async generateTradesReport(request: ReportRequest): Promise<Buffer> {
    const query: any = {
      created_at: {
        $gte: request.startDate,
        $lte: request.endDate,
      },
    };

    if (request.chapterId) {
      query.chapter_id = new Types.ObjectId(request.chapterId);
    }

    const trades = await Trade.find(query)
      .populate("seller_id", "name email business_name")
      .populate("buyer_id", "name email business_name")
      .populate("chapter_id", "name")
      .sort({ created_at: -1 })
      .lean();

    if (request.format === "excel") {
      return this.generateTradesExcel(trades, request);
    } else {
      return this.generateTradesPDF(trades, request);
    }
  }

  private async generateFinancialReport(request: ReportRequest): Promise<Buffer> {
    const query: any = {
      created_at: {
        $gte: request.startDate,
        $lte: request.endDate,
      },
    };

    if (request.chapterId) {
      query.chapter_id = new Types.ObjectId(request.chapterId);
    }

    const [trades, invoices] = await Promise.all([
      Trade.find(query).lean(),
      Invoice.find(query).lean(),
    ]);

    if (request.format === "excel") {
      return this.generateFinancialExcel(trades, invoices, request);
    } else {
      return this.generateFinancialPDF(trades, invoices, request);
    }
  }

  private async generateMembersReport(request: ReportRequest): Promise<Buffer> {
    const query: any = {
      created_at: {
        $gte: request.startDate,
        $lte: request.endDate,
      },
    };

    if (request.chapterId) {
      query.chapter_id = new Types.ObjectId(request.chapterId);
    }

    const members = await User.find(query)
      .populate("chapter_id", "name")
      .sort({ created_at: -1 })
      .lean();

    if (request.format === "excel") {
      return this.generateMembersExcel(members, request);
    } else {
      return this.generateMembersPDF(members, request);
    }
  }

  private async generateChaptersReport(request: ReportRequest): Promise<Buffer> {
    const chapters = await Chapter.find()
      .populate("leader_id", "name email business_name")
      .sort({ created_at: -1 })
      .lean();

    // Get member counts for each chapter
    const chapterMemberCounts = await User.aggregate([
      { $group: { _id: "$chapter_id", count: { $sum: 1 } } },
    ]);

    const memberCountMap = new Map(
      chapterMemberCounts.map((item) => [item._id?.toString(), item.count])
    );

    const chaptersWithCounts = chapters.map((chapter) => ({
      ...chapter,
      memberCount: memberCountMap.get((chapter._id as Types.ObjectId).toString()) || 0,
    }));

    if (request.format === "excel") {
      return this.generateChaptersExcel(chaptersWithCounts, request);
    } else {
      return this.generateChaptersPDF(chaptersWithCounts, request);
    }
  }

  private generateMetricsExcel(metrics: any[], request: ReportRequest): Buffer {
    const wb = XLSX.utils.book_new();

    // Summary Sheet
    const totalByType = metrics.reduce((acc, m) => {
      acc[m.metric_type] = (acc[m.metric_type] || 0) + Number(m.value);
      return acc;
    }, {} as Record<string, number>);

    const summaryData = [
      ["PLANT Metrics Report"],
      [`Period: ${request.startDate.toLocaleDateString()} - ${request.endDate.toLocaleDateString()}`],
      [`Total Entries: ${metrics.length}`],
      [],
      ["Metric Type", "Total Value"],
      ...Object.entries(totalByType).map(([type, value]) => [type, value]),
    ];

    const summaryWS = XLSX.utils.aoa_to_sheet(summaryData);
    XLSX.utils.book_append_sheet(wb, summaryWS, "Summary");

    // Detailed Metrics
    const detailedData = [
      ["Date", "Member", "Business", "Chapter", "Type", "Value", "Description"],
    ];

    metrics.forEach((m) => {
      detailedData.push([
        m.date,
        (m.user_id as any)?.name || "N/A",
        (m.user_id as any)?.business_name || "N/A",
        (m.chapter_id as any)?.name || "N/A",
        m.metric_type,
        m.value.toString(),
        m.description || "",
      ]);
    });

    const detailedWS = XLSX.utils.aoa_to_sheet(detailedData);
    XLSX.utils.book_append_sheet(wb, detailedWS, "Detailed Metrics");

    return Buffer.from(XLSX.write(wb, { type: "buffer", bookType: "xlsx" }));
  }

  private generateTradesExcel(trades: any[], request: ReportRequest): Buffer {
    const wb = XLSX.utils.book_new();

    // Summary
    const totalValue = trades.reduce((sum, t) => sum + Number(t.amount), 0);
    const avgTransaction = trades.length ? totalValue / trades.length : 0;

    const summaryData = [
      ["PLANT Trades Report"],
      [`Period: ${request.startDate.toLocaleDateString()} - ${request.endDate.toLocaleDateString()}`],
      [`Total Trades: ${trades.length}`],
      [`Total Value (KES): ${totalValue.toLocaleString()}`],
      [`Average Transaction (KES): ${avgTransaction.toFixed(2)}`],
    ];

    const summaryWS = XLSX.utils.aoa_to_sheet(summaryData);
    XLSX.utils.book_append_sheet(wb, summaryWS, "Summary");

    // All Trades
    const tradesData = [
      ["Date", "Amount (KES)", "Status", "Seller", "Buyer", "Chapter", "Description"],
    ];

    trades.forEach((t) => {
      tradesData.push([
        new Date(t.created_at).toLocaleDateString(),
        t.amount.toString(),
        t.status || "completed",
        (t.seller_id as any)?.name || "N/A",
        (t.buyer_id as any)?.name || "N/A",
        (t.chapter_id as any)?.name || "N/A",
        t.description || "",
      ]);
    });

    const tradesWS = XLSX.utils.aoa_to_sheet(tradesData);
    XLSX.utils.book_append_sheet(wb, tradesWS, "All Trades");

    return Buffer.from(XLSX.write(wb, { type: "buffer", bookType: "xlsx" }));
  }

  private generateFinancialExcel(trades: any[], invoices: any[], request: ReportRequest): Buffer {
    const wb = XLSX.utils.book_new();

    // Revenue Summary
    const totalRevenue = trades.reduce((sum, t) => sum + Number(t.amount), 0);
    const paidInvoices = invoices.filter((i) => i.paid_at);
    const pendingInvoices = invoices.filter((i) => !i.paid_at);
    const paidAmount = paidInvoices.reduce((sum, i) => sum + Number(i.amount), 0);
    const pendingAmount = pendingInvoices.reduce((sum, i) => sum + Number(i.amount), 0);

    const summaryData = [
      ["PLANT Financial Report"],
      [`Period: ${request.startDate.toLocaleDateString()} - ${request.endDate.toLocaleDateString()}`],
      [],
      [`Total Trade Revenue (KES): ${totalRevenue.toLocaleString()}`],
      [`Invoices Paid (KES): ${paidAmount.toLocaleString()}`],
      [`Invoices Pending (KES): ${pendingAmount.toLocaleString()}`],
      [`Total Invoices: ${invoices.length}`],
      [`Paid Invoices: ${paidInvoices.length}`],
      [`Pending Invoices: ${pendingInvoices.length}`],
    ];

    const summaryWS = XLSX.utils.aoa_to_sheet(summaryData);
    XLSX.utils.book_append_sheet(wb, summaryWS, "Summary");

    return Buffer.from(XLSX.write(wb, { type: "buffer", bookType: "xlsx" }));
  }

  private generateMembersExcel(members: any[], request: ReportRequest): Buffer {
    const wb = XLSX.utils.book_new();

    // Summary
    const byRole = members.reduce((acc, m) => {
      acc[m.role] = (acc[m.role] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const summaryData = [
      ["PLANT Members Report"],
      [`Period: ${request.startDate.toLocaleDateString()} - ${request.endDate.toLocaleDateString()}`],
      [`Total Members: ${members.length}`],
      [],
      ["Role", "Count"],
      ...Object.entries(byRole).map(([role, count]) => [role, count]),
    ];

    const summaryWS = XLSX.utils.aoa_to_sheet(summaryData);
    XLSX.utils.book_append_sheet(wb, summaryWS, "Summary");

    // Directory
    const directoryData = [
      ["Name", "Email", "Phone", "Business", "Description", "Chapter", "Role", "Join Date"],
    ];

    members.forEach((m) => {
      directoryData.push([
        m.name || "",
        m.email || "",
        m.phone || "",
        m.business_name || "",
        m.business_description || "",
        (m.chapter_id as any)?.name || "N/A",
        m.role || "",
        new Date(m.created_at).toLocaleDateString(),
      ]);
    });

    const directoryWS = XLSX.utils.aoa_to_sheet(directoryData);
    XLSX.utils.book_append_sheet(wb, directoryWS, "Directory");

    return Buffer.from(XLSX.write(wb, { type: "buffer", bookType: "xlsx" }));
  }

  private generateChaptersExcel(chapters: any[], request: ReportRequest): Buffer {
    const wb = XLSX.utils.book_new();

    // Overview
    const overviewData = [
      ["PLANT Chapters Report"],
      [`Generated: ${new Date().toLocaleDateString()}`],
      [`Total Chapters: ${chapters.length}`],
      [],
      ["Chapter", "Leader", "Members", "Created"],
    ];

    chapters.forEach((c) => {
      overviewData.push([
        c.name,
        (c.leader_id as any)?.name || "N/A",
        c.memberCount || 0,
        new Date(c.created_at).toLocaleDateString(),
      ]);
    });

    const overviewWS = XLSX.utils.aoa_to_sheet(overviewData);
    XLSX.utils.book_append_sheet(wb, overviewWS, "Overview");

    return Buffer.from(XLSX.write(wb, { type: "buffer", bookType: "xlsx" }));
  }

  // PDF generation methods (simplified versions)
  private generateMetricsPDF(metrics: any[], request: ReportRequest): Buffer {
    const pdf = new jsPDF();

    pdf.setFontSize(20);
    pdf.text("PLANT Metrics Report", 20, 30);

    pdf.setFontSize(12);
    pdf.text(`Period: ${request.startDate.toLocaleDateString()} - ${request.endDate.toLocaleDateString()}`, 20, 50);
    pdf.text(`Total Entries: ${metrics.length}`, 20, 60);

    return Buffer.from(pdf.output("arraybuffer"));
  }

  private generateTradesPDF(trades: any[], request: ReportRequest): Buffer {
    const pdf = new jsPDF();

    pdf.setFontSize(20);
    pdf.text("PLANT Trades Report", 20, 30);

    const totalValue = trades.reduce((sum, t) => sum + Number(t.amount), 0);
    pdf.setFontSize(12);
    pdf.text(`Period: ${request.startDate.toLocaleDateString()} - ${request.endDate.toLocaleDateString()}`, 20, 50);
    pdf.text(`Total Trades: ${trades.length}`, 20, 60);
    pdf.text(`Total Value: KES ${totalValue.toLocaleString()}`, 20, 70);

    return Buffer.from(pdf.output("arraybuffer"));
  }

  private generateFinancialPDF(trades: any[], invoices: any[], request: ReportRequest): Buffer {
    const pdf = new jsPDF();

    pdf.setFontSize(20);
    pdf.text("PLANT Financial Report", 20, 30);

    const totalRevenue = trades.reduce((sum, t) => sum + Number(t.amount), 0);
    pdf.setFontSize(12);
    pdf.text(`Period: ${request.startDate.toLocaleDateString()} - ${request.endDate.toLocaleDateString()}`, 20, 50);
    pdf.text(`Total Revenue: KES ${totalRevenue.toLocaleString()}`, 20, 60);
    pdf.text(`Total Invoices: ${invoices.length}`, 20, 70);

    return Buffer.from(pdf.output("arraybuffer"));
  }

  private generateMembersPDF(members: any[], request: ReportRequest): Buffer {
    const pdf = new jsPDF();

    pdf.setFontSize(20);
    pdf.text("PLANT Members Report", 20, 30);

    pdf.setFontSize(12);
    pdf.text(`Period: ${request.startDate.toLocaleDateString()} - ${request.endDate.toLocaleDateString()}`, 20, 50);
    pdf.text(`Total Members: ${members.length}`, 20, 60);

    return Buffer.from(pdf.output("arraybuffer"));
  }

  private generateChaptersPDF(chapters: any[], request: ReportRequest): Buffer {
    const pdf = new jsPDF();

    pdf.setFontSize(20);
    pdf.text("PLANT Chapters Report", 20, 30);

    pdf.setFontSize(12);
    pdf.text(`Generated: ${new Date().toLocaleDateString()}`, 20, 50);
    pdf.text(`Total Chapters: ${chapters.length}`, 20, 60);

    return Buffer.from(pdf.output("arraybuffer"));
  }

  private async logReportGeneration(request: ReportRequest): Promise<void> {
    try {
      await AuditLog.create({
        user_id: new Types.ObjectId(request.userId),
        action: "report_generated",
        table_name: "reports",
        new_values: {
          report_type: request.reportType,
          format: request.format,
          period: `${request.startDate.toISOString()} to ${request.endDate.toISOString()}`,
          chapter_id: request.chapterId,
        },
      });
    } catch (error) {
      logger.warn("Failed to log report generation", error);
    }
  }
}