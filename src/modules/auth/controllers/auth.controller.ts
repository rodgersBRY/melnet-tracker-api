import { inject } from "inversify";
import {
  BaseHttpController,
  controller,
  httpGet,
  httpPost,
  requestBody,
} from "inversify-express-utils";
import { AuthService } from "../auth.service";
import { asyncHandler } from "../../../shared/middleware/asyncHandler";
import { validate } from "../../../shared/middleware/validation";
import {
  ConflictError,
  UnauthorizedError,
} from "../../../shared/errors/AppError";

@controller("/v1/auth")
export class AuthController extends BaseHttpController {
  @inject(AuthService)
  private authService!: AuthService;

  @httpPost(
    "/register",
    validate([
      {
        field: "name",
        required: true,
        type: "string",
        minLength: 2,
        maxLength: 50,
      },
      { field: "email", required: true, type: "email" },
      {
        field: "password",
        required: true,
        type: "string",
        minLength: 6,
        maxLength: 100,
      },
    ])
  )
  async register() {
    const {
      response,
      request: {
        body: { name, email, password },
      },
    } = this.httpContext;

    try {
      const user = await this.authService.register({
        name,
        email,
        password,
      });

      response.json({
        success: true,
        data: user,
      });
    } catch (error: any) {
      if (error.message.includes("already in use")) {
        throw new ConflictError("Email already in use");
      }

      throw error;
    }
  }

  @httpPost(
    "/login",
    validate([
      { field: "email", required: true, type: "email" },
      { field: "password", required: true, type: "string" },
    ])
  )
  async login() {
    const {
      response,
      request: {
        body: { email, password },
      },
    } = this.httpContext;

    try {
      const user = await this.authService.login({
        email,
        password,
      });

      response.json({
        success: true,
        data: user,
      });
    } catch (error: any) {
      if (error.message.includes("Invalid credentials")) {
        throw new UnauthorizedError("Invalid email or password");
      }
      throw error;
    }
  }
}
