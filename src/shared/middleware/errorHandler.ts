import { Request, Response, NextFunction } from "express";
import { AppError } from "../errors/AppError";
import { logger } from "../../config/logger";
import { NODE_ENV } from "../../config/env";

export interface ErrorResponse {
  success: false;
  error: {
    message: string;
    code: number;
    stack?: string;
  };
}

export function errorHandler(
  err: Error,
  req: Request,
  res: Response,
  next: NextFunction
): void {
  let error = err;

  // Convert known errors to AppError
  if (!(error instanceof AppError)) {
    // Handle Mongoose validation errors
    if (error.name === "ValidationError") {
      const message = Object.values((error as any).errors).map((val: any) => val.message).join(", ");
      error = new AppError(message, 400);
    }
    // Handle Mongoose duplicate key error
    else if ((error as any).code === 11000) {
      const field = Object.keys((error as any).keyValue)[0];
      const message = `${field} already exists`;
      error = new AppError(message, 409);
    }
    // Handle Mongoose cast errors
    else if (error.name === "CastError") {
      const message = "Invalid ID format";
      error = new AppError(message, 400);
    }
    // Handle JWT errors
    else if (error.name === "JsonWebTokenError") {
      error = new AppError("Invalid token", 401);
    }
    else if (error.name === "TokenExpiredError") {
      error = new AppError("Token expired", 401);
    }
    // Default to internal server error
    else {
      error = new AppError("Something went wrong", 500, false);
    }
  }

  const appError = error as AppError;

  // Log error details
  if (!appError.isOperational || appError.statusCode >= 500) {
    logger.error("Error occurred:", {
      message: appError.message,
      stack: appError.stack,
      statusCode: appError.statusCode,
      url: req.originalUrl,
      method: req.method,
      ip: req.ip,
      userAgent: req.get("User-Agent"),
    });
  }

  const response: ErrorResponse = {
    success: false,
    error: {
      message: appError.message,
      code: appError.statusCode,
    },
  };

  // Include stack trace in development
  if (NODE_ENV === "development") {
    response.error.stack = appError.stack;
  }

  res.status(appError.statusCode).json(response);
}

export function notFoundHandler(req: Request, res: Response, next: NextFunction): void {
  const error = new AppError(`Route ${req.originalUrl} not found`, 404);
  next(error);
}