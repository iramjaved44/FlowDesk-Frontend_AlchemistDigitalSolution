export type UserRole = 'admin' | 'client';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  company?: string;
  avatarInitials: string;
}

export interface AuthResponse {
  token: string;
  user: User;
}

/** Public registration is for clients only – admins are provisioned by the agency / backend */
export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
  company?: string;
}

export interface TeamMember {
  id: string;
  name: string;
  title: string;
}

export interface Client {
  id: string;
  name: string;
  company: string;
  email: string;
  phone: string;
  projectsCount: number;
  totalBilled: number;
  status: 'Active' | 'Inactive';
  joinedDate: string;
}

export type ClientInput = Pick<Client, 'name' | 'company' | 'email' | 'phone' | 'status'>;

export type ProjectStatus = 'Active' | 'In Review' | 'Completed' | 'On Hold';
export type Priority = 'Low' | 'Medium' | 'High' | 'Urgent';

export interface Milestone {
  id: string;
  title: string;
  dueDate: string;
  progress: number; // 0 - 100
  completed: boolean;
}

export interface Project {
  id: string;
  name: string;
  description: string;
  clientId: string;
  clientName: string;
  status: ProjectStatus;
  priority: Priority;
  budget: number;
  startDate: string;
  deadline: string;
  progress: number;
  milestones: Milestone[];
}

export type ProjectInput = Omit<Project, 'id' | 'progress'>;

export type TaskStatus = 'To Do' | 'In Progress' | 'Review' | 'Done';

export interface TaskComment {
  id: string;
  authorName: string;
  authorRole: UserRole;
  content: string;
  createdAt: string; // ISO timestamp
}

export interface Task {
  id: string;
  projectId: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: Priority;
  assignee: string;
  dueDate: string;
  comments: TaskComment[];
}

export type TaskInput = Omit<Task, 'id' | 'comments'>;

export type InvoiceStatus = 'Draft' | 'Sent' | 'Paid' | 'Overdue';

export interface InvoiceLineItem {
  id: string;
  description: string;
  quantity: number;
  unitPrice: number;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  clientId: string;
  clientName: string;
  clientEmail: string;
  clientCompany: string;
  projectId?: string;
  projectName?: string;
  issueDate: string;
  dueDate: string;
  status: InvoiceStatus;
  taxRate: number; // percentage, e.g. 10
  items: InvoiceLineItem[];
  notes?: string;
}

export type InvoiceInput = Omit<Invoice, 'id'>;

export interface DashboardStats {
  activeProjects: number;
  pendingTasks: number;
  overdueInvoices: number;
  overdueAmount: number;
  totalRevenue: number;
  outstandingBalance: number;
}
