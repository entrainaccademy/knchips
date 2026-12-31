export type Role = "admin" | "staff";

export type User = {
  id: string;
  name: string;
  email: string;
  role: Role;
  active: boolean;
  createdAt: string;
};

export type DashboardStats = {
  totalUsers: number;
  activeUsers: number;
  admins: number;
};
