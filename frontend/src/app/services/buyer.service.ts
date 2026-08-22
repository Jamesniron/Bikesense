import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { Bike, SellerPublicInfo } from '../models/models';
import { BikeService } from './bike.service';

/** Buyer-facing views, all derived from live listings in the database. */
@Injectable({ providedIn: 'root' })
export class BuyerService {
  private bikeService = inject(BikeService);
  private http = inject(HttpClient);
  private baseUrl = 'http://localhost:5073/api';

  getPublicSellers(): Observable<SellerPublicInfo[]> {
    return this.http.get<SellerPublicInfo[]>(`${this.baseUrl}/users/sellers`);
  }

  /** Active listings straight from the API, newest first. */
  private activeBikes(): Observable<Bike[]> {
    return this.bikeService.getBikes({ status: 'Active', page: 1, limit: 100 }).pipe(
      map((result: any) => Array.isArray(result) ? result : (result?.items ?? []))
    );
  }

  getDashboardData(userId: number): Observable<any> {
    return this.activeBikes().pipe(
      map(bikes => {
        // Most-viewed listings stand in for "recently viewed" until view
        // history is tracked per user in the database.
        const byViews = [...bikes].sort((a, b) => (b.views || 0) - (a.views || 0));

        // Categories are counted from the real listings rather than fixed numbers
        const categoryCounts = bikes.reduce<Record<string, number>>((acc, b) => {
          acc[b.bikeType] = (acc[b.bikeType] || 0) + 1;
          return acc;
        }, {});

        return {
          recentlyViewed: byViews.slice(0, 3),
          recommended: bikes.slice(0, 3),
          savedSearches: [],
          favCategories: Object.entries(categoryCounts)
            .sort((a, b) => b[1] - a[1])
            .map(([name, count]) => ({ name, icon: 'motorcycle', count }))
        };
      })
    );
  }

  /** Same brand, similar engine size, or a comparable price. */
  getSimilarBikes(bikeId: number): Observable<Bike[]> {
    return this.activeBikes().pipe(
      map(bikes => {
        const target = bikes.find(b => b.id === bikeId);
        if (!target) return [];

        return bikes
          .filter(b =>
            b.id !== bikeId && (
              b.brand === target.brand ||
              Math.abs(b.engineCC - target.engineCC) <= 25 ||
              Math.abs(b.price - target.price) < 100000
            )
          )
          .slice(0, 4);
      })
    );
  }
}
