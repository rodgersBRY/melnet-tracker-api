import { Container } from "inversify";
import { AuthService } from "../modules/auth/auth.service";

export function getContainer(): Container {
  const container = new Container();

  container.bind<AuthService>(AuthService).to(AuthService);

  return container;
}
