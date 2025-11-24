import { inject } from "inversify";
import {
  BaseHttpController,
  controller,
  httpPost,
  httpGet,
} from "inversify-express-utils";
import { AuthService } from "../auth.service";
import { asyncHandler } from "../../../shared/middleware/asyncHandler";
import { validate } from "../../../shared/middleware/validation";
import { authenticate } from "../../../shared/middleware/auth.middleware";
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
        field: "phone",
        required: false,
        type: "string",
        minLength: 10,
        maxLength: 12,
      },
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
        body: { name, email, password, phone },
      },
    } = this.httpContext;

    try {
      const user = await this.authService.register({
        name,
        email,
        phone,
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

  @httpGet("/profile", authenticate)
  async getProfile() {
    const { response, request } = this.httpContext;

    try {
      const userId = request.user!.id;
      const profile = await this.authService.getProfile(userId);

      response.json({
        success: true,
        data: profile,
      });
    } catch (error: any) {
      throw error;
    }
  }

  @httpPost("/refresh", authenticate)
  async refreshToken() {
    const { response, request } = this.httpContext;

    try {
      const userId = request.user!.id;
      const result = await this.authService.refreshToken(userId);

      response.json({
        success: true,
        data: result,
      });
    } catch (error: any) {
      throw new UnauthorizedError("Unable to refresh token");
    }
  }

  @httpPost("/logout")
  async logout() {
    const { response } = this.httpContext;

    response.json({
      success: true,
      message: "Logged out successfully",
    });
  }
}
