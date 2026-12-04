export interface AdminUser {
  id: string;
  email: string;
  name: string;
  role: 'admin';
}

export interface AuthSession {
  token: string;
  user: AdminUser;
  expiresAt: number;
}
