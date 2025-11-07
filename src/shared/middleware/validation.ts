import { Request, Response, NextFunction } from "express";
import { ValidationError } from "../errors/AppError";

export interface ValidationRule {
  field: string;
  required?: boolean;
  type?: "string" | "number" | "email" | "boolean";
  minLength?: number;
  maxLength?: number;
  min?: number;
  max?: number;
  pattern?: RegExp;
  custom?: (value: any) => boolean | string;
}

export function validate(rules: ValidationRule[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    const errors: string[] = [];
    const data = req.body;

    for (const rule of rules) {
      const value = data[rule.field];

      // Check required fields
      if (rule.required && (value === undefined || value === null || value === "")) {
        errors.push(`${rule.field} is required`);
        continue;
      }

      // Skip validation if field is not provided and not required
      if (value === undefined || value === null) {
        continue;
      }

      // Type validation
      if (rule.type) {
        switch (rule.type) {
          case "string":
            if (typeof value !== "string") {
              errors.push(`${rule.field} must be a string`);
            }
            break;
          case "number":
            if (typeof value !== "number" && isNaN(Number(value))) {
              errors.push(`${rule.field} must be a number`);
            }
            break;
          case "email":
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!emailRegex.test(value)) {
              errors.push(`${rule.field} must be a valid email`);
            }
            break;
          case "boolean":
            if (typeof value !== "boolean") {
              errors.push(`${rule.field} must be a boolean`);
            }
            break;
        }
      }

      // String length validation
      if (rule.minLength && typeof value === "string" && value.length < rule.minLength) {
        errors.push(`${rule.field} must be at least ${rule.minLength} characters long`);
      }

      if (rule.maxLength && typeof value === "string" && value.length > rule.maxLength) {
        errors.push(`${rule.field} must be at most ${rule.maxLength} characters long`);
      }

      // Number range validation
      if (rule.min && Number(value) < rule.min) {
        errors.push(`${rule.field} must be at least ${rule.min}`);
      }

      if (rule.max && Number(value) > rule.max) {
        errors.push(`${rule.field} must be at most ${rule.max}`);
      }

      // Pattern validation
      if (rule.pattern && !rule.pattern.test(value)) {
        errors.push(`${rule.field} format is invalid`);
      }

      // Custom validation
      if (rule.custom) {
        const result = rule.custom(value);
        if (result !== true) {
          errors.push(typeof result === "string" ? result : `${rule.field} is invalid`);
        }
      }
    }

    if (errors.length > 0) {
      throw new ValidationError(errors.join(", "));
    }

    next();
  };
}