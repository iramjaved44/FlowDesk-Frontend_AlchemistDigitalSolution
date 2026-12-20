/**
 * FlowDesk API service layer.
 *
 * Every network call in the app goes through this file. It runs in two modes:
 *
 *  - Live mode  (VITE_USE_MOCK=false): talks to the FlowDesk Backend REST API at VITE_API_URL.
 *  - Mock mode  (VITE_USE_MOCK=true, default): a localStorage-backed fake backend that enforces
 *    the same role rules (admin vs client), so the whole UI can be demoed without a server.
 *
 * Pages never know which mode is active – they only call `api.*`.
 */
import {
  AuthResponse,
  Client,
  ClientInput,
  Invoice,
  InvoiceInput,
  InvoiceStatus,
  Milestone,
  Project,
  ProjectInput,
  RegisterPayload,
  Task,
  TaskInput,
  TaskStatus,
  TeamMember,
  User,
} from '../types';
import {
  INITIAL_CLIENTS,
  INITIAL_INVOICES,
  INITIAL_PROJECTS,
  INITIAL_TASKS,
  MOCK_USERS,
  TEAM_MEMBERS,
} from '../data/mockData';
import { calcInvoiceTotals, initialsOf, progressFromMilestones, todayISO, uid } from '../lib/utils';

export { calcInvoiceTotals };

/* ------------------------------------------------------------------ */
/* Config                                                              */
/* ------------------------------------------------------------------ */

export const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1').replace(/\/+$/, '');
export const isMockMode = import.meta.env.VITE_USE_MOCK !== 'false'; // defaults to mock for instant demo
/**
 * Live mode only. When "true" the backend keeps the session in an HttpOnly + Secure + SameSite cookie:
 * the browser sends it automatically (`credentials: 'include'`) and JavaScript never sees a token.
 * This is the recommended production setup. Default = Bearer token in the Authorization header.
 */
export const useCookieAuth = !isMockMode && import.meta.env.VITE_USE_COOKIE_AUTH === 'true';
export const UNAUTHORIZED_EVENT = 'flowdesk:unauthorized';
export const AUTH_STORAGE_KEYS = ['flowdesk_auth_token', 'flowdesk_auth_user'];
const REQUEST_TIMEOUT_MS = 15_000;
const MAX_GET_RETRIES = 2;

export class ApiError extends Error {
  status: number;
  constructor(message: string, status = 500) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

/* ------------------------------------------------------------------ */
/* Auth storage (token + user)                                         */
/* ------------------------------------------------------------------ */

const TOKEN_KEY = 'flowdesk_auth_token';
const USER_KEY = 'flowdesk_auth_user';
const MOCK_TOKEN_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours

const safe = <T>(fn: () => T, fallback: T): T => {
  try {
    return fn();
  } catch {
    return fallback;
  }
};

/**
 * "Remember me" -> localStorage (survives browser restarts)
 * otherwise     -> sessionStorage (cleared when the tab closes)
 * The token is only ever sent in the Authorization header and is never logged or put in a URL.
 */
const authStorage = {
  read: (key: string): string | null =>
    safe(() => sessionStorage.getItem(key), null) ?? safe(() => localStorage.getItem(key), null),
  write(token: string, user: User, remember: boolean) {
    authStorage.clear();
    const store = remember ? localStorage : sessionStorage;
    safe(() => {
      store.setItem(TOKEN_KEY, token);
      store.setItem(USER_KEY, JSON.stringify(user));
    }, undefined);
  },
  /** Update the stored profile in whichever storage currently holds the session */
  updateUser(user: User) {
    [sessionStorage, localStorage].forEach((s) =>
      safe(() => {
        if (s.getItem(USER_KEY)) s.setItem(USER_KEY, JSON.stringify(user));
      }, undefined)
    );
  },
  clear() {
    [sessionStorage, localStorage].forEach((s) =>
      safe(() => {
        s.removeItem(TOKEN_KEY);
        s.removeItem(USER_KEY);
      }, undefined)
    );
  },
};

const readUser = (): User | null => {
  const raw = authStorage.read(USER_KEY);
  return raw ? safe(() => JSON.parse(raw) as User, null) : null;
};

/** Mock tokens look like  mock.<userId>.<expiresAtMs>  and really expire. */
const mockTokenValid = (token: string): boolean => {
  if (!token.startsWith('mock.')) return false;
  const exp = Number(token.split('.').pop());
  return Number.isFinite(exp) && exp > Date.now();
};

const readValidToken = (): string | null => {
  const token = authStorage.read(TOKEN_KEY);
  if (!token) return null;
  if (useCookieAuth) return token === 'cookie-session' ? token : null; // the real credential is the HttpOnly cookie
  const isMockToken = token.startsWith('mock.');
  if (isMockMode !== isMockToken || (isMockToken && !mockTokenValid(token))) {
    authStorage.clear(); // stale token from another mode or an expired mock session
    return null;
  }
  return token;
};

/* ------------------------------------------------------------------ */
/* Live HTTP helper                                                    */
/* ------------------------------------------------------------------ */

/** Accept Mongo-style `_id` as well as `id` from the backend */
const mapIds = (v: unknown): unknown => {
  if (Array.isArray(v)) return v.map(mapIds);
  if (v && typeof v === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, val] of Object.entries(v as Record<string, unknown>)) out[k] = mapIds(val);
    if (out.id === undefined && out._id !== undefined) out.id = String(out._id);
    return out;
  }
  return v;
};

/** Accept both `{ ...resource }` and `{ data: ...resource }` envelopes */
const unwrap = <T>(body: unknown): T => {
  const inner =
    body && typeof body === 'object' && !Array.isArray(body) && 'data' in (body as object)
      ? (body as { data: unknown }).data
      : body;
  return mapIds(inner) as T;
};

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

async function request<T>(
  endpoint: string,
  options: RequestInit & { public?: boolean } = {}
): Promise<T> {
  const token = useCookieAuth ? null : readValidToken();
  const { public: isPublic, ...init } = options;
  const method = (init.method || 'GET').toUpperCase();
  // Only idempotent reads are retried automatically (never POST/PUT/PATCH/DELETE)
  const maxAttempts = method === 'GET' ? MAX_GET_RETRIES + 1 : 1;

  let res: Response | undefined;
  let networkFailure = false;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      res = await fetch(`${API_BASE_URL}${endpoint}`, {
        ...init,
        signal: controller.signal,
        credentials: useCookieAuth ? 'include' : 'omit',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...((init.headers as Record<string, string>) || {}),
        },
      });
      networkFailure = false;
      if (![502, 503, 504].includes(res.status) || attempt === maxAttempts) break;
    } catch {
      networkFailure = true;
      if (attempt === maxAttempts) break;
    } finally {
      window.clearTimeout(timer);
    }
    await sleep(400 * attempt); // simple backoff
  }

  if (networkFailure || !res) {
    throw new ApiError(
      `Cannot reach the FlowDesk API at ${API_BASE_URL}. Check your connection, VITE_API_URL, or set VITE_USE_MOCK=true for demo data.`,
      0
    );
  }

  if (res.status === 401 && !isPublic) {
    authStorage.clear();
    window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    throw new ApiError('Your session has expired. Please sign in again.', 401);
  }
  if (res.status === 403) {
    const errBody = await res.json().catch(() => null);
    throw new ApiError(errBody?.message || 'You do not have permission to do that.', 403);
  }
  if (!res.ok) {
    const errBody = await res.json().catch(() => null);
    throw new ApiError(errBody?.message || errBody?.error || res.statusText || 'API request failed', res.status);
  }
  if (res.status === 204) return undefined as T;
  const body = await res.json().catch(() => undefined);
  return unwrap<T>(body);
}

const json = (data: unknown) => JSON.stringify(data);

/* ------------------------------------------------------------------ */
/* Mock backend (localStorage)                                         */
/* ------------------------------------------------------------------ */

const delay = (ms = 260) => new Promise<void>((res) => setTimeout(res, ms));

const db = {
  read<T>(key: string, seed: T): T {
    const raw = safe(() => localStorage.getItem(key), null);
    if (raw) {
      const parsed = safe(() => JSON.parse(raw) as T, null);
      if (parsed) return parsed;
    }
    return JSON.parse(JSON.stringify(seed)) as T;
  },
  write<T>(key: string, data: T) {
    safe(() => localStorage.setItem(key, JSON.stringify(data)), undefined);
  },
};

const K = {
  users: 'fd_users',
  clients: 'fd_clients',
  projects: 'fd_projects',
  tasks: 'fd_tasks',
  invoices: 'fd_invoices',
};

/**
 * Mock data is cached in localStorage. Bump DATA_VERSION whenever src/data/mockData.ts changes
 * (names, invoices, …) so returning visitors automatically get the fresh demo data and must log in again.
 */
const DATA_VERSION = '2026-12-20-v3';
if (isMockMode) {
  safe(() => {
    if (localStorage.getItem('fd_data_version') !== DATA_VERSION) {
      Object.values(K).forEach((key) => localStorage.removeItem(key));
      authStorage.clear();
      localStorage.setItem('fd_data_version', DATA_VERSION);
    }
  }, undefined);
}

const loadClients = () => db.read<Client[]>(K.clients, INITIAL_CLIENTS);
const loadProjects = () => db.read<Project[]>(K.projects, INITIAL_PROJECTS);
const loadTasks = () => db.read<Task[]>(K.tasks, INITIAL_TASKS);
const loadInvoices = () => db.read<Invoice[]>(K.invoices, INITIAL_INVOICES);
const loadUsers = () => db.read<(User & { password: string })[]>(K.users, MOCK_USERS);

const me = (): User => {
  const u = readValidToken() ? readUser() : null;
  if (!u) throw new ApiError('You are not signed in.', 401);
  return u;
};
const requireAdmin = (): User => {
  const u = me();
  if (u.role !== 'admin') throw new ApiError('Only agency admins can perform this action.', 403);
  return u;
};

const visibleProjects = (u: User): Project[] =>
  loadProjects().filter((p) => u.role === 'admin' || p.clientId === u.id);

const normalizeMilestones = (ms: Milestone[]): Milestone[] =>
  ms.map((m) => {
    const progress = Math.max(0, Math.min(100, Number(m.progress) || 0));
    return { ...m, id: m.id || uid('m'), progress, completed: progress >= 100 };
  });

const makeToken = (userId: string) => `mock.${userId}.${Date.now() + MOCK_TOKEN_TTL_MS}`;

const publicUser = (u: User & { password?: string }): User => {
  const { password: _pw, ...rest } = u;
  return rest;
};

/* ------------------------------------------------------------------ */
/* Live response normalisation                                         */
/* ------------------------------------------------------------------ */

const toAuthResponse = (raw: any): AuthResponse => {
  const token: string | undefined = useCookieAuth
    ? 'cookie-session'
    : raw?.token ?? raw?.accessToken ?? raw?.access_token;
  const u = raw?.user ?? raw?.profile;
  if (!token || !u) throw new ApiError('Unexpected response from the auth endpoint.', 500);
  const name: string = u.name ?? u.fullName ?? u.email ?? 'User';
  return {
    token,
    user: {
      id: String(u.id ?? u._id),
      name,
      email: u.email,
      role: String(u.role).toLowerCase() === 'admin' ? 'admin' : 'client',
      company: u.company,
      avatarInitials: u.avatarInitials ?? initialsOf(name),
    },
  };
};

/* ------------------------------------------------------------------ */
/* Public API                                                          */
/* ------------------------------------------------------------------ */

export const api = {
  /* ------------------------------ AUTH ------------------------------ */
  getStoredToken: (): string | null => readValidToken(),
  getStoredUser: (): User | null => (readValidToken() ? readUser() : null),
  clearAuth: () => authStorage.clear(),

  async login(email: string, password: string, remember = true): Promise<AuthResponse> {
    if (!isMockMode) {
      const raw = await request<unknown>('/auth/login', {
        method: 'POST',
        body: json({ email, password }),
        public: true,
      });
      const res = toAuthResponse(raw);
      authStorage.write(res.token, res.user, remember);
      return res;
    }
    await delay(450);
    const found = loadUsers().find((u) => u.email.toLowerCase() === email.trim().toLowerCase() && u.password === password);
    if (!found) throw new ApiError('Invalid email or password. Try the demo credentials below.', 401);
    const user = publicUser(found);
    const token = makeToken(user.id);
    authStorage.write(token, user, remember);
    return { token, user };
  },

  /**
   * Public registration creates CLIENT accounts only. Agency admin accounts can never be
   * self-registered – they are provisioned by an existing admin / the backend.
   */
  async register(payload: RegisterPayload, remember = true): Promise<AuthResponse> {
    const body = { name: payload.name, email: payload.email, password: payload.password, company: payload.company, role: 'client' as const };
    if (!isMockMode) {
      const raw = await request<unknown>('/auth/register', { method: 'POST', body: json(body), public: true });
      const res = toAuthResponse(raw);
      authStorage.write(res.token, res.user, remember);
      return res;
    }
    await delay(500);
    const users = loadUsers();
    if (users.some((u) => u.email.toLowerCase() === body.email.trim().toLowerCase())) {
      throw new ApiError('An account with this email already exists.', 409);
    }
    const id = uid('client');
    const company = body.company?.trim() || 'Independent Client';
    const user: User = {
      id,
      name: body.name.trim(),
      email: body.email.trim(),
      role: 'client',
      company,
      avatarInitials: initialsOf(body.name),
    };
    db.write(K.users, [...users, { ...user, password: body.password }]);
    // A new client gets their own (empty) workspace and shows up in the admin's client list
    db.write(K.clients, [
      { id, name: user.name, company, email: user.email, phone: '', projectsCount: 0, totalBilled: 0, status: 'Active', joinedDate: todayISO() } as Client,
      ...loadClients(),
    ]);
    const token = makeToken(id);
    authStorage.write(token, user, remember);
    return { token, user };
  },

  /** Best-effort server logout (clears the HttpOnly cookie in cookie mode) – local state is always cleared */
  async logout(): Promise<void> {
    try {
      if (!isMockMode) await request<void>('/auth/logout', { method: 'POST', public: true });
    } catch {
      /* ignore – we are signing out anyway */
    } finally {
      authStorage.clear();
    }
  },

  /** Always resolves, so the UI never reveals whether an email is registered */
  async forgotPassword(email: string): Promise<void> {
    if (!isMockMode) {
      try {
        await request<void>('/auth/forgot-password', { method: 'POST', body: json({ email }), public: true });
      } catch (e) {
        if ((e as ApiError).status === 0) throw e; // surface real network failures only
      }
      return;
    }
    await delay(600);
  },

  async updateProfile(patch: { name: string; company?: string }): Promise<User> {
    if (!isMockMode) {
      const updated = await request<User>('/auth/me', { method: 'PATCH', body: json(patch) });
      const merged: User = { ...(readUser() as User), ...updated, avatarInitials: initialsOf(updated.name ?? patch.name) };
      authStorage.updateUser(merged);
      return merged;
    }
    await delay(300);
    const u = me();
    const merged: User = { ...u, name: patch.name.trim(), company: patch.company?.trim() || u.company, avatarInitials: initialsOf(patch.name) };
    db.write(K.users, loadUsers().map((x) => (x.id === u.id ? { ...x, ...merged } : x)));
    if (u.role === 'client') {
      db.write(K.clients, loadClients().map((c) => (c.id === u.id ? { ...c, name: merged.name, company: merged.company ?? c.company } : c)));
    }
    authStorage.updateUser(merged);
    return merged;
  },

  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    if (!isMockMode) {
      await request<void>('/auth/change-password', { method: 'POST', body: json({ currentPassword, newPassword }) });
      return;
    }
    await delay(400);
    const u = me();
    const users = loadUsers();
    const rec = users.find((x) => x.id === u.id);
    if (!rec || rec.password !== currentPassword) throw new ApiError('Your current password is incorrect.', 400);
    db.write(K.users, users.map((x) => (x.id === u.id ? { ...x, password: newPassword } : x)));
  },

  /* ------------------------------ TEAM ------------------------------ */
  async getTeam(): Promise<TeamMember[]> {
    if (!isMockMode) {
      try {
        return await request<TeamMember[]>('/team');
      } catch (e) {
        if ((e as ApiError).status === 401) throw e;
        return TEAM_MEMBERS; // optional endpoint – fall back to a static roster
      }
    }
    await delay(120);
    me();
    return TEAM_MEMBERS;
  },

  /* ----------------------------- CLIENTS ---------------------------- */
  async getClients(): Promise<Client[]> {
    if (!isMockMode) return request<Client[]>('/clients');
    await delay();
    const u = me();
    const projects = loadProjects();
    const invoices = loadInvoices().filter((i) => i.status !== 'Draft');
    const all = loadClients().map((c) => ({
      ...c,
      projectsCount: projects.filter((p) => p.clientId === c.id).length,
      totalBilled: invoices.filter((i) => i.clientId === c.id).reduce((s, i) => s + calcInvoiceTotals(i).total, 0),
    }));
    return u.role === 'admin' ? all : all.filter((c) => c.id === u.id);
  },

  async createClient(payload: ClientInput): Promise<Client> {
    if (!isMockMode) return request<Client>('/clients', { method: 'POST', body: json(payload) });
    await delay();
    requireAdmin();
    const clients = loadClients();
    if (clients.some((c) => c.email.toLowerCase() === payload.email.toLowerCase())) {
      throw new ApiError('A client with this email already exists.', 409);
    }
    const created: Client = { ...payload, id: uid('client'), projectsCount: 0, totalBilled: 0, joinedDate: todayISO() };
    db.write(K.clients, [created, ...clients]);
    return created;
  },

  async updateClient(id: string, payload: ClientInput): Promise<Client> {
    if (!isMockMode) return request<Client>(`/clients/${id}`, { method: 'PUT', body: json(payload) });
    await delay();
    requireAdmin();
    const clients = loadClients();
    const idx = clients.findIndex((c) => c.id === id);
    if (idx === -1) throw new ApiError('Client not found.', 404);
    clients[idx] = { ...clients[idx], ...payload };
    db.write(K.clients, clients);
    // keep denormalised names in sync
    db.write(K.projects, loadProjects().map((p) => (p.clientId === id ? { ...p, clientName: payload.company } : p)));
    db.write(
      K.invoices,
      loadInvoices().map((i) =>
        i.clientId === id
          ? { ...i, clientName: payload.name, clientCompany: payload.company, clientEmail: payload.email }
          : i
      )
    );
    return clients[idx];
  },

  /* ---------------------------- PROJECTS ---------------------------- */
  async getProjects(): Promise<Project[]> {
    if (!isMockMode) return request<Project[]>('/projects');
    await delay();
    return visibleProjects(me());
  },

  async getProjectById(id: string): Promise<Project> {
    if (!isMockMode) return request<Project>(`/projects/${id}`);
    await delay(200);
    const p = visibleProjects(me()).find((x) => x.id === id);
    if (!p) throw new ApiError('Project not found, or you do not have access to it.', 404);
    return p;
  },

  async createProject(payload: ProjectInput): Promise<Project> {
    if (!isMockMode) return request<Project>('/projects', { method: 'POST', body: json(payload) });
    await delay(300);
    requireAdmin();
    const milestones = normalizeMilestones(payload.milestones);
    const created: Project = { ...payload, id: uid('proj'), milestones, progress: progressFromMilestones(milestones) };
    db.write(K.projects, [created, ...loadProjects()]);
    return created;
  },

  async updateProject(id: string, payload: ProjectInput): Promise<Project> {
    if (!isMockMode) return request<Project>(`/projects/${id}`, { method: 'PUT', body: json(payload) });
    await delay(300);
    requireAdmin();
    const all = loadProjects();
    const idx = all.findIndex((p) => p.id === id);
    if (idx === -1) throw new ApiError('Project not found.', 404);
    const milestones = normalizeMilestones(payload.milestones);
    all[idx] = { ...all[idx], ...payload, milestones, progress: progressFromMilestones(milestones, all[idx].progress) };
    db.write(K.projects, all);
    return all[idx];
  },

  async deleteProject(id: string): Promise<void> {
    if (!isMockMode) return request<void>(`/projects/${id}`, { method: 'DELETE' });
    await delay(250);
    requireAdmin();
    db.write(K.projects, loadProjects().filter((p) => p.id !== id));
    db.write(K.tasks, loadTasks().filter((t) => t.projectId !== id));
  },

  /* ------------------------------ TASKS ----------------------------- */
  async getTasks(projectId?: string): Promise<Task[]> {
    if (!isMockMode) return request<Task[]>(projectId ? `/projects/${projectId}/tasks` : '/tasks');
    await delay(220);
    const ids = new Set(visibleProjects(me()).map((p) => p.id));
    return loadTasks().filter((t) => ids.has(t.projectId) && (!projectId || t.projectId === projectId));
  },

  async createTask(payload: TaskInput): Promise<Task> {
    if (!isMockMode) return request<Task>('/tasks', { method: 'POST', body: json(payload) });
    await delay(220);
    requireAdmin();
    const created: Task = { ...payload, id: uid('task'), comments: [] };
    db.write(K.tasks, [created, ...loadTasks()]);
    return created;
  },

  async updateTask(taskId: string, patch: Partial<TaskInput>): Promise<Task> {
    if (!isMockMode) return request<Task>(`/tasks/${taskId}`, { method: 'PATCH', body: json(patch) });
    await delay(180);
    requireAdmin();
    const tasks = loadTasks();
    const idx = tasks.findIndex((t) => t.id === taskId);
    if (idx === -1) throw new ApiError('Task not found.', 404);
    tasks[idx] = { ...tasks[idx], ...patch };
    db.write(K.tasks, tasks);
    return tasks[idx];
  },

  updateTaskStatus(taskId: string, status: TaskStatus): Promise<Task> {
    return api.updateTask(taskId, { status });
  },

  async deleteTask(taskId: string): Promise<void> {
    if (!isMockMode) return request<void>(`/tasks/${taskId}`, { method: 'DELETE' });
    await delay(200);
    requireAdmin();
    db.write(K.tasks, loadTasks().filter((t) => t.id !== taskId));
  },

  /** Author name/role are derived from the signed-in user (a real backend reads them from the JWT) */
  async addTaskComment(taskId: string, content: string): Promise<Task> {
    if (!isMockMode) {
      const u = readUser();
      return request<Task>(`/tasks/${taskId}/comments`, {
        method: 'POST',
        body: json({ content, authorName: u?.name, authorRole: u?.role }),
      });
    }
    await delay(180);
    const u = me();
    const tasks = loadTasks();
    const idx = tasks.findIndex((t) => t.id === taskId);
    if (idx === -1 || !visibleProjects(u).some((p) => p.id === tasks[idx].projectId)) {
      throw new ApiError('Task not found, or you do not have access to it.', 404);
    }
    tasks[idx] = {
      ...tasks[idx],
      comments: [
        ...tasks[idx].comments,
        { id: uid('c'), authorName: u.name, authorRole: u.role, content, createdAt: new Date().toISOString() },
      ],
    };
    db.write(K.tasks, tasks);
    return tasks[idx];
  },

  /* ---------------------------- INVOICES ---------------------------- */
  async getInvoices(): Promise<Invoice[]> {
    if (!isMockMode) return request<Invoice[]>('/invoices');
    await delay();
    const u = me();
    const all = loadInvoices();
    // clients only see invoices that were actually sent to them (never drafts)
    return u.role === 'admin' ? all : all.filter((i) => i.clientId === u.id && i.status !== 'Draft');
  },

  async getInvoiceById(id: string): Promise<Invoice> {
    if (!isMockMode) return request<Invoice>(`/invoices/${id}`);
    await delay(200);
    const u = me();
    const inv = loadInvoices().find((i) => i.id === id);
    if (!inv || (u.role === 'client' && (inv.clientId !== u.id || inv.status === 'Draft'))) {
      throw new ApiError('Invoice not found, or you do not have access to it.', 404);
    }
    return inv;
  },

  async createInvoice(payload: InvoiceInput): Promise<Invoice> {
    if (!isMockMode) return request<Invoice>('/invoices', { method: 'POST', body: json(payload) });
    await delay(300);
    requireAdmin();
    const all = loadInvoices();
    if (all.some((i) => i.invoiceNumber.toLowerCase() === payload.invoiceNumber.toLowerCase())) {
      throw new ApiError(`Invoice number ${payload.invoiceNumber} already exists.`, 409);
    }
    const created: Invoice = { ...payload, id: uid('inv') };
    db.write(K.invoices, [created, ...all]);
    return created;
  },

  async updateInvoice(id: string, payload: InvoiceInput): Promise<Invoice> {
    if (!isMockMode) return request<Invoice>(`/invoices/${id}`, { method: 'PUT', body: json(payload) });
    await delay(300);
    requireAdmin();
    const all = loadInvoices();
    const idx = all.findIndex((i) => i.id === id);
    if (idx === -1) throw new ApiError('Invoice not found.', 404);
    if (all.some((i) => i.id !== id && i.invoiceNumber.toLowerCase() === payload.invoiceNumber.toLowerCase())) {
      throw new ApiError(`Invoice number ${payload.invoiceNumber} already exists.`, 409);
    }
    all[idx] = { ...payload, id };
    db.write(K.invoices, all);
    return all[idx];
  },

  async updateInvoiceStatus(id: string, status: InvoiceStatus): Promise<Invoice> {
    if (!isMockMode) return request<Invoice>(`/invoices/${id}`, { method: 'PATCH', body: json({ status }) });
    await delay(200);
    requireAdmin();
    const all = loadInvoices();
    const idx = all.findIndex((i) => i.id === id);
    if (idx === -1) throw new ApiError('Invoice not found.', 404);
    all[idx] = { ...all[idx], status };
    db.write(K.invoices, all);
    return all[idx];
  },

  async deleteInvoice(id: string): Promise<void> {
    if (!isMockMode) return request<void>(`/invoices/${id}`, { method: 'DELETE' });
    await delay(200);
    requireAdmin();
    db.write(K.invoices, loadInvoices().filter((i) => i.id !== id));
  },
};
