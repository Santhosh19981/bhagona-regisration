import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export interface SubscriptionPlan {
  id: number;
  name: string;
  tagline: string;
  applies_to: 'chef' | 'vendor' | 'both';
  price: number;
  duration_months: number | null;
  priority: number;
  features: string[];
  theme: string;
  is_popular: number;
  is_free: boolean;
}

@Injectable({
  providedIn: 'root'
})
export class ApiService {
  get baseUrl(): string {
    if (typeof window !== 'undefined' && window.location) {
      const host = (window.location.hostname || '').toLowerCase();
      if (host === 'registration.bhagona.in' || host === 'bhagona.in') {
        return 'https://api.bhagona.in';
      }
      // Local dev server -> local backend (only the dev environment.ts sets localApiUrl)
      const localApi = (environment as any).localApiUrl;
      if (localApi && (host === 'localhost' || host === '127.0.0.1')) {
        return localApi;
      }
      if (host === 'localhost' || host === '127.0.0.1' || host.includes('qa')) {
        return 'https://qa-api.bhagona.in';
      }
    }
    return environment.apiUrl || 'https://qa-api.bhagona.in';
  }

  constructor(private http: HttpClient) { }

  addUser(data: any): Observable<any> {
    return this.http.post(`${this.baseUrl}/addUser`, data);
  }

  getServices(): Observable<any> {
    return this.http.get(`${this.baseUrl}/services`);
  }

  /** Active subscription plans for a chef or vendor sign-up. */
  getPlans(role: 'chef' | 'vendor'): Observable<any> {
    return this.http.get(`${this.baseUrl}/subscriptions/plans`, { params: { role } });
  }

  /** Razorpay order for a paid plan, created before the account exists. */
  createRegistrationOrder(data: { plan_id: number; role: number; email: string; mobile: string; name: string }): Observable<any> {
    return this.http.post(`${this.baseUrl}/subscriptions/registration/order`, data);
  }
}
