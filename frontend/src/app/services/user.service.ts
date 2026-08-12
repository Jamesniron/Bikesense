import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { map, catchError } from 'rxjs/operators';
import { User } from '../models/models';
import { environment } from '../../environments/environment';

@Injectable({ providedIn: 'root' })
export class UserService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/users`;

  getUsers(): Observable<User[]> {
    return this.http.get<User[]>(this.baseUrl).pipe(
      map(users => users ?? []),
      catchError(() => of([]))
    );
  }

  getAllUsers(): Observable<User[]> {
    return this.getUsers();
  }

  getUserById(id: number): Observable<User | undefined> {
    return this.http.get<User>(`${this.baseUrl}/${id}`).pipe(
      catchError(() => of(undefined))
    );
  }

  updateUser(id: number, data: Partial<User>): Observable<User> {
    return this.http.put<User>(`${this.baseUrl}/${id}`, {
      fullName: data.fullName,
      email: data.email,
      phoneNumber: data.phoneNumber ?? null,
      role: data.role ?? null
    });
  }

  updateUserStatus(id: number, isSuspended: boolean): Observable<User> {
    return this.http.patch<User>(`${this.baseUrl}/${id}/status`, {
      status: isSuspended ? 'Suspended' : 'Active'
    });
  }

  deleteUser(id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`);
  }
}
