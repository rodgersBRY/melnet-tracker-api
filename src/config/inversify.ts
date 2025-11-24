import { Container } from "inversify";
import { AuthService } from "../modules/auth/auth.service";
import { SystemService } from "../system.service";

export function getContainer(): Container {
  const container = new Container();

  container.bind<AuthService>(AuthService).to(AuthService);
  
  container.bind<SystemService>(SystemService).to(SystemService);

  return container;
}
