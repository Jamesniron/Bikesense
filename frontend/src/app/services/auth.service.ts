import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { tap, catchError } from 'rxjs/operators';
import { Observable, of, throwError } from 'rxjs';
import {
  AuthResponse, UserLogin, UserRegister, TokenPayload,
  ForgotPasswordLookupResult, ResetPasswordRequest
} from '../models/models';
import { environment } from '../../environments/environment';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http   = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly baseUrl = `${environment.apiUrl}/auth`;

  readonly currentUser = signal<AuthResponse | null>(this.loadStoredUser());
  readonly isLoggedIn  = signal<boolean>(!!this.loadStoredUser());

  register(data: UserRegister): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.baseUrl}/register`, data).pipe(
      tap(res => this.storeUser(res))
    );
  }

  login(data: UserLogin): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.baseUrl}/login`, data).pipe(
      tap(res => this.storeUser(res)),
      catchError(err => throwError(() => err))
    );
  }

  /** Step 1 of password recovery: fetch the account's security question. */
  forgotPasswordLookup(email: string): Observable<ForgotPasswordLookupResult> {
    return this.http.post<ForgotPasswordLookupResult>(`${this.baseUrl}/forgot-password/lookup`, { email });
  }

  /** Step 2: answer the question and set a new password. */
  resetPassword(request: ResetPasswordRequest): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.baseUrl}/reset-password`, request);
  }

  logout(): void {
    localStorage.removeItem('bs_user');
    localStorage.removeItem('bs_token');
    this.currentUser.set(null);
    this.isLoggedIn.set(false);
    this.router.navigate(['/auth/login']);
  }

  getToken(): string | null {
    return localStorage.getItem('bs_token');
  }

  getRole(): string {
    return this.currentUser()?.role ?? '';
  }

  isAdmin(): boolean {
    return this.getRole() === 'Administrator';
  }

  private storeUser(user: AuthResponse): void {
    localStorage.setItem('bs_token', user.token);
    localStorage.setItem('bs_user', JSON.stringify(user));
    this.currentUser.set(user);
    this.isLoggedIn.set(true);
  }

  private loadStoredUser(): AuthResponse | null {
    try {
      const raw = localStorage.getItem('bs_user');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }
}
