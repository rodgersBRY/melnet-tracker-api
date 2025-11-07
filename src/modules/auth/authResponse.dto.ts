import { UserRole } from "./user.model";

export interface UserDto {
  token: string;
  user: {
    email: string;
    name: string;
    role?: UserRole;
    chapter_id?: string;
    business_name?: string;
    business_description?: string;
    phone?: string;
    is_active: boolean;
    created_at: Date;
    updated_at: Date;
  };
}
