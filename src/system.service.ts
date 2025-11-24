import { inject, injectable } from "inversify";
import { logger } from "./config/logger";
import { AuthService } from "./modules/auth/auth.service";
import {
  ADMIN_EMAIL,
  ADMIN_NAME,
  ADMIN_PASSWORD,
  CREATE_ADMIN,
} from "./config/env";
import { UserRole } from "./modules/auth/user.model";

@injectable()
export class SystemService {
  @inject(AuthService)
  private authService!: AuthService;

  async init(): Promise<void> {
    if (CREATE_ADMIN == "enabled") {
      try {
        await this.createAdmin();
      } catch (e) {
        logger.error("create-admin-error", e);
      }
    }
  }

  async createAdmin() {
    const data = {
      name: ADMIN_NAME,
      email: ADMIN_EMAIL,
      password: ADMIN_PASSWORD,
      role: UserRole.admin,
    };

    const admin = await this.authService.register(data);

    logger.info("admin-created: %o", admin.user.email);
  }
}
