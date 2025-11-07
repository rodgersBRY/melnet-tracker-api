export interface CreateUserDto {
  email: string;
  name: string;
  password: string;
  phone?: string;
}

export interface LoginUserDto {
  email: string;
  password: string;
}


