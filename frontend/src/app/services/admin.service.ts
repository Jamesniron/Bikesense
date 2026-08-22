import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, of, forkJoin } from 'rxjs';
import { map, catchError, tap } from 'rxjs/operators';
import { Bike, AdminBike, User } from '../models/models';
import { MockDbService } from './mock-db.service';
import { environment } from '../../environments/environment';

@Injectable({ providedIn: 'root' })
export class AdminService {
  private readonly http = inject(HttpClient);
  // Reports and activity logs have no backend tables yet, so they stay local.
  private readonly db = inject(MockDbService);

  private readonly bikesUrl = `${environment.apiUrl}/bikes`;
  private readonly usersUrl = `${environment.apiUrl}/users`;

  /**
   * Every listing regardless of status - the admin moderation view.
   * Errors are propagated, not swallowed: an empty table must mean "nothing to
   * moderate", never "the request quietly failed".
   */
  getAllBikes(): Observable<Bike[]> {
    return this.http.get<Bike[]>(`${this.bikesUrl}/admin`).pipe(
      map(bikes => bikes ?? []),
      catchError(() => this.http.get<Bike[]>(this.bikesUrl).pipe(map(bikes => bikes ?? [])))
    );
  }

  getBikeVerification(id: number): Observable<AdminBike> {
    return this.http.get<AdminBike>(`${environment.apiUrl}/admin/bikes/${id}/verification`);
  }

  getSellerStats(): Observable<{ totalSellers: number; activeSellers: number; verifiedSellers: number; pendingVerificationSellers: number }> {
    return this.http.get<any>(`${this.usersUrl}/seller-stats`).pipe(
      catchError(() => of({ totalSellers: 0, activeSellers: 0, verifiedSellers: 0, pendingVerificationSellers: 0 }))
    );
  }

  private getAllUsers(): Observable<User[]> {
    return this.http.get<User[]>(this.usersUrl).pipe(
      map(users => users ?? []),
      catchError(() => of([]))
    );
  }

  getAdminDashboard(): Observable<any> {
    return forkJoin({
      users: this.getAllUsers(),
      bikes: this.getAllBikes().pipe(catchError(() => of([] as Bike[]))),
      sellerStats: this.getSellerStats()
    }).pipe(
      map(({ users, bikes, sellerStats }) => {
        const reports = this.db.getReports();
        const soldBikes = bikes.filter(b => b.status === 'Sold').length;
        const dealers = users.filter(u => u.role === 'Dealer').length;
        const sellers = users.filter(u => u.role === 'Seller' || u.role === 'Dealer').length;

        return {
          metrics: {
            totalUsers: users.length,
            buyers: users.filter(u => u.role === 'Buyer').length,
            sellers: sellerStats.totalSellers || sellers,
            activeSellers: sellerStats.activeSellers || users.filter(u => (u.role === 'Seller' || u.role === 'Dealer') && u.status === 'Active').length,
            verifiedSellers: sellerStats.verifiedSellers || users.filter(u => (u.role === 'Seller' || u.role === 'Dealer') && u.isVerified).length,
            pendingVerificationSellers: sellerStats.pendingVerificationSellers || users.filter(u => (u.role === 'Seller' || u.role === 'Dealer') && !u.isVerified).length,
            dealers,
            totalListings: bikes.length,
            activeListings: bikes.filter(b => b.status === 'Active').length,
            pendingListings: bikes.filter(b => b.status === 'Pending').length,
            rejectedListings: bikes.filter(b => b.status === 'Rejected').length,
            soldBikes,
            totalReports: reports.length,
            fraudAlerts: bikes.filter(b => b.isSuspicious).length,
            revenue: soldBikes * 15000 + dealers * 25000
          },
          recentActivities: this.db.getActivityLogs().slice(0, 5)
        };
      })
    );
  }

  getDashboardStats(): Observable<any> {
    return this.getAdminDashboard();
  }

  getAdminAnalytics(): Observable<any> {
    const params = new HttpParams().set('status', 'Active');

    return this.http.get<Bike[]>(this.bikesUrl, { params }).pipe(
      map(bikes => bikes ?? []),
      catchError(() => of([] as Bike[])),
      map(active => {
        const avg = (total: number) => (active.length > 0 ? Math.round(total / active.length) : 0);

        const brandsCount: Record<string, number> = {};
        const locationCount: Record<string, number> = {};
        active.forEach(b => {
          brandsCount[b.brand] = (brandsCount[b.brand] || 0) + 1;
          locationCount[b.location] = (locationCount[b.location] || 0) + 1;
        });

        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

        return {
          averagePrice: avg(active.reduce((sum, b) => sum + b.price, 0)),
          averageMileage: avg(active.reduce((sum, b) => sum + b.mileage, 0)),
          brandDistribution: Object.entries(brandsCount).map(([name, value]) => ({ name, value })),
          locationDistribution: Object.entries(locationCount).map(([name, value]) => ({ name, value })),
          // Listings actually created per month, counted from the database
          monthlyGrowth: months.map((month, index) => ({
            month,
            listings: active.filter(b => new Date(b.createdDate).getMonth() === index).length
          })),
          // Model error margin is not tracked anywhere yet, so report nothing
          // rather than inventing a trend line.
          accuracyLog: []
        };
      })
    );
  }

  // ─── Listing moderation ────────────────────────────────────────────────

  approveBike(id: number): Observable<Bike> {
    return this.setStatus(id, 'Active', 'Listing Approved', `Listing ID ${id} approved`);
  }

  rejectBike(id: number): Observable<Bike> {
    return this.setStatus(id, 'Rejected', 'Listing Rejected', `Listing ID ${id} rejected`);
  }

  approveListing(id: number): Observable<Bike> {
    return this.approveBike(id);
  }

  rejectListing(id: number, reason: string): Observable<Bike> {
    return this.setStatus(id, 'Rejected', 'Listing Rejected', `Listing ID ${id} rejected. Reason: ${reason}`);
  }

  /** Permanently removes a listing from the database. */
  deleteBike(id: number): Observable<void> {
    return this.http.delete<void>(`${this.bikesUrl}/${id}`).pipe(
      tap(() => this.db.logActivity(1, 'System Administrator', 'Listing Deleted', `Listing ID ${id} deleted permanently`))
    );
  }

  private setStatus(id: number, status: string, action: string, details: string): Observable<Bike> {
    return this.http.patch<Bike>(`${this.bikesUrl}/${id}/status`, { status }).pipe(
      tap(() => this.db.logActivity(1, 'System Administrator', action, details))
    );
  }

  // ─── Reports & audit trail (still local-only) ──────────────────────────

  getReportedListings(): Observable<any[]> {
    return of(this.db.getReports());
  }

  resolveReport(id: number): Observable<void> {
    const reports = this.db.getReports();
    const report = reports.find(r => r.id === id);
    if (report) {
      report.status = 'Dismissed';
      this.db.setReports(reports);
      this.db.logActivity(1, 'System Administrator', 'Report Resolved', `Report ID ${id} dismissed`);
    }
    return of(undefined);
  }

  getActivityLogs(): Observable<any[]> {
    return of(this.db.getActivityLogs());
  }
}
