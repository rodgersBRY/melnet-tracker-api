import { injectable } from "inversify";
import { User } from "./user.model";
import { JWT_SECRET } from "../../config/env";
import { UserDto } from "./authResponse.dto";
import jwt from "jsonwebtoken";
import { logger } from "../../config/logger";
import { CreateUserDto, LoginUserDto } from "./user.dto";

@injectable()
export class AuthService {
  private jwtSecret = JWT_SECRET;

  async register(data: CreateUserDto): Promise<UserDto> {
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
        business_name: user.business_name,
        business_description: user.business_description,
        phone: user.phone,
        is_active: user.is_active,
        created_at: user.created_at,
        updated_at: user.updated_at,
      },
    };
  }

  async login(data: LoginUserDto): Promise<UserDto> {
    const user = await User.findOne({ email: data.email });

    if (!user) throw new Error("Invalid credentials");

    const isValidPassword = await user.comparePassword(data.password);
    if (!isValidPassword) throw new Error("Invalid credentials");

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

  async getProfile(userId: string): Promise<Partial<UserDto['user']>> {
    const user = await User.findById(userId);

    if (!user) throw new Error("User not found");

    return {
      
      email: user.email,
      name: user.name,
      role: user.role,
      business_name: user.business_name,
      business_description: user.business_description,
      phone: user.phone,
      is_active: user.is_active,
      created_at: user.created_at,
      updated_at: user.updated_at,
    };
  }

  async verifyToken(token: string): Promise<{ id: string; email: string }> {
    try {
      const decoded = jwt.verify(token, this.jwtSecret) as { id: string; email: string };
      return decoded;
    } catch (error) {
      throw new Error("Invalid or expired token");
    }
  }

  async refreshToken(userId: string): Promise<{ token: string }> {
    const user = await User.findById(userId);

    if (!user || !user.is_active) {
      throw new Error("User not found or inactive");
    }

    const token = this.generateToken(user.id, user.email);

    return { token };
  }

  private generateToken(id: string, email: string): string {
    return jwt.sign({ id, email }, this.jwtSecret, { expiresIn: "7d" });
  }
}
