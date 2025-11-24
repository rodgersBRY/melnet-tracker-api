import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { JWT_SECRET } from "../../config/env";
import { UnauthorizedError } from "../errors/AppError";
import { User } from "../../modules/auth/user.model";

declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        email: string;
        role?: string;
        chapter_id?: string;
      };
    }
  }
}

export const authenticate = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      throw new UnauthorizedError("Access token required");
    }

    const token = authHeader.substring(7);

    if (!token) {
      throw new UnauthorizedError("Access token required");
    }

    const decoded = jwt.verify(token, JWT_SECRET) as {
      id: string;
      email: string;
    };

    const user = await User.findById(decoded.id);

    if (!user || !user.is_active) {
      throw new UnauthorizedError("Invalid or inactive user");
    }

    req.user = {
      id: decoded.id,
      email: decoded.email,
      role: user.role?.toString(),
      chapter_id: user.chapter_id?.toString(),
    };

    next();
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      throw new UnauthorizedError("Invalid token");
    }
    if (error instanceof jwt.TokenExpiredError) {
      throw new UnauthorizedError("Token expired");
    }
    next(error);
  }
};

export const authorize = (roles: string[]) => {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        throw new UnauthorizedError("Authentication required");
      }

      const user = await User.findById(req.user.id);

      if (!user) {
        throw new UnauthorizedError("User not found");
      }

      if (!roles.includes(user.role?.toString() || "member")) {
        throw new UnauthorizedError("Insufficient permissions");
      }

      next();
    } catch (error) {
      next(error);
    }
  };
};