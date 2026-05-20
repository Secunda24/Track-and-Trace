const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';

class ApiClient {
  private async request<T>(endpoint: string, options?: RequestInit): Promise<T> {
    const url = `${API_BASE}${endpoint}`;
    const token = localStorage.getItem('token');

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
    };

    const response = await fetch(url, {
      ...options,
      headers: { ...headers, ...(options?.headers || {}) },
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ detail: 'Unknown error' }));
      throw new Error(error.detail || `HTTP ${response.status}`);
    }

    return response.json();
  }

  // Auth
  login(username: string, password: string) {
    const params = new URLSearchParams();
    params.append('username', username);
    params.append('password', password);
    return this.request('/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params.toString(),
    });
  }

  register(username: string, email: string, password: string, role?: string) {
    const params = new URLSearchParams();
    params.append('username', username);
    params.append('email', email);
    params.append('password', password);
    if (role) params.append('role', role);
    return this.request('/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params.toString(),
    });
  }

  // Cases
  getCases(params?: { status?: string; priority?: string; search?: string; skip?: number; limit?: number }) {
    const searchParams = new URLSearchParams();
    if (params?.status) searchParams.append('status', params.status);
    if (params?.priority) searchParams.append('priority', params.priority);
    if (params?.search) searchParams.append('search', params.search);
    if (params?.skip !== undefined) searchParams.append('skip', String(params.skip));
    if (params?.limit !== undefined) searchParams.append('limit', String(params.limit));
    return this.request(`/cases/?${searchParams.toString()}`);
  }

  getCase(id: number) {
    return this.request(`/cases/${id}`);
  }

  createCase(data: any) {
    return this.request('/cases/', { method: 'POST', body: JSON.stringify(data) });
  }

  updateCase(id: number, data: any) {
    return this.request(`/cases/${id}`, { method: 'PUT', body: JSON.stringify(data) });
  }

  deleteCase(id: number) {
    return this.request(`/cases/${id}`, { method: 'DELETE' });
  }

  // Graph
  getCaseGraph(caseId: number) {
    return this.request(`/graph/case/${caseId}`);
  }

  getGlobalGraph() {
    return this.request('/graph/global');
  }

  // Dashboard
  getDashboardStats() {
    return this.request('/dashboard/stats');
  }

  getIntelligenceFeed(limit?: number) {
    const params = new URLSearchParams();
    if (limit) params.append('limit', String(limit));
    return this.request(`/dashboard/feed?${params.toString()}`);
  }

  // Reports
  getReport(caseId: number) {
    return this.request(`/reports/case/${caseId}`);
  }

  // Entities
  getEntities(params?: { type?: string; search?: string }) {
    const searchParams = new URLSearchParams();
    if (params?.type) searchParams.append('type', params.type);
    if (params?.search) searchParams.append('search', params.search);
    return this.request(`/entities/?${searchParams.toString()}`);
  }

  createEntity(data: any) {
    return this.request('/entities/', { method: 'POST', body: JSON.stringify(data) });
  }
}

export const api = new ApiClient();
