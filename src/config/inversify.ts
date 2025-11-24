import { Container } from "inversify";
import { AuthService } from "../modules/auth/auth.service";
import { MemberService } from "../modules/member/member.service";
import { AdminService } from "../modules/admin/services/admin.service";
import { SystemService } from "../system.service";

export function getContainer(): Container {
  const container = new Container();

  container.bind<AuthService>(AuthService).to(AuthService);
  container.bind<MemberService>(MemberService).to(MemberService);
  container.bind<AdminService>(AdminService).to(AdminService);

  container.bind<SystemService>(SystemService).to(SystemService);

  return container;
}
