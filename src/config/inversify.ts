import { Container } from "inversify";
import { AuthService } from "../modules/auth/auth.service";
import { MemberService } from "../modules/member/member.service";
import { AdminService } from "../modules/admin/services/admin.service";
import { ChapterLeaderService } from "../modules/chapterLeader/services/chapterLeader.service";
import { ChapterService } from "../modules/common/services/chapter.service";
import { ReportService } from "../modules/common/services/report.service";
import { NotificationService } from "../modules/common/services/notification.service";
import { PaymentService } from "../modules/common/services/payment.service";
import { SystemService } from "../system.service";

export function getContainer(): Container {
  const container = new Container();

  container.bind<AuthService>(AuthService).to(AuthService);
  container.bind<MemberService>(MemberService).to(MemberService);
  container.bind<AdminService>(AdminService).to(AdminService);
  container.bind<ChapterLeaderService>(ChapterLeaderService).to(ChapterLeaderService);

  // Common services
  container.bind<ChapterService>(ChapterService).to(ChapterService);
  container.bind<ReportService>(ReportService).to(ReportService);
  container.bind<NotificationService>(NotificationService).to(NotificationService);
  container.bind<PaymentService>(PaymentService).to(PaymentService);

  container.bind<SystemService>(SystemService).to(SystemService);

  return container;
}
