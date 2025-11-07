import { injectable } from "inversify";
import { User } from "./user.model";
import { JWT_SECRET } from "../../config/env";
import { RegisterDto } from "./register.dto";
import { UserDto } from "./authResponse.dto";
import jwt from "jsonwebtoken";
import { logger } from "../../config/logger";
import { LoginDto } from "./login.dto";

@injectable()
export class AuthService {
  private jwtSecret = JWT_SECRET;

  async register(data: RegisterDto): Promise<UserDto> {
    const existing = await User.findOne({ email: data.email });

    if (existing) throw new Error("Email already in use");

    const user = new User(data);

    await user.save();

    const token = this.generateToken(user.id, user.email);

    logger.info("user-created %o", user.email);

    return {
      token,
      user: {
        email: user.email,
        name: user.name,
        role: user.role,
        // chapter_id: user.chapter_id,
        business_name: user.business_name,
        business_description: user.business_description,
        phone: user.phone,
        is_active: user.is_active,
        created_at: user.created_at,
        updated_at: user.updated_at,
      },
    };
  }

  async login(data: LoginDto): Promise<UserDto> {
    const user = await User.findOne({ email: data.email });

    if (!user) throw new Error("Invalid credentials");

    const token = this.generateToken(user.id, user.email);

    return {
      token,
      user: {
        email: user.email,
        name: user.name,
        role: user.role,
        // chapter_id: user.chapter_id,
        business_name: user.business_name,
        business_description: user.business_description,
        phone: user.phone,
        is_active: user.is_active,
        created_at: user.created_at,
        updated_at: user.updated_at,
      },
    };
  }

  private generateToken(id: string, email: string): string {
    return jwt.sign({ id, email }, this.jwtSecret, { expiresIn: "7d" });
  }
}
