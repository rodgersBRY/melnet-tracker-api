export interface RegisterDto {
  name: string;
  email: string;
  password: string;
  phone?: string;
  role?: "admin" | "member" | "chapter-leader";
}
