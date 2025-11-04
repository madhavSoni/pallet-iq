const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

class API {
  private static async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const url = `${API_BASE_URL}${endpoint}`;
    const email = typeof window !== 'undefined' ? localStorage.getItem('userEmail') : null;

    const headers: HeadersInit = {
      'Content-Type': 'application/json',
      ...(email ? { 'X-User-Email': email } : {}),
      ...options.headers,
    };

    const response = await fetch(url, {
      ...options,
      headers,
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: 'Request failed' }));
      throw new Error(error.message || 'Request failed');
    }

    return response.json();
  }

  static async registerEmail(email: string) {
    return this.request<{ message: string; user: { email: string } }>('/api/user/register', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  }

  static async verifyEmail(email: string) {
    return this.request<{ exists: boolean }>(`/api/user/verify/${encodeURIComponent(email)}`);
  }

  static async processAnalysis(file: File): Promise<{
    overview: {
      totalItems: number;
      lineItems: number;
      cost: number;
      costPerPiece: number;
      averageRetailPerItem: number;
      retail: number;
      totalRetailValue: number;
      totalManifestLineItems: number;
    };
    priceBands: Array<{
      band: string;
      items: number;
      retail: number;
      percentItems: number;
      percentRetail: number;
    }>;
    categorySummary: Array<{
      category: string;
      retail: number;
      units: number;
      percentRetail: number;
      percentUnits: number;
    }>;
    top5DeepSKUs: Array<{
      dedupKey: string;
      itemDesc: string;
      totalItems: number;
      totalRetail: number;
      percentItems: number;
      percentRetail: number;
    }>;
    top10DeepSKUs: Array<{
      dedupKey: string;
      itemDesc: string;
      totalItems: number;
      totalRetail: number;
      percentItems: number;
      percentRetail: number;
    }>;
  }> {
    const formData = new FormData();
    formData.append('file', file);

    const email = typeof window !== 'undefined' ? localStorage.getItem('userEmail') : null;
    if (!email) {
      throw new Error('Email is required');
    }

    const response = await fetch(`${API_BASE_URL}/api/analysis/process`, {
      method: 'POST',
      headers: {
        'X-User-Email': email,
      },
      body: formData,
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: 'Request failed' }));
      throw new Error(error.message || 'Request failed');
    }

    return response.json();
  }
}

export default API;

