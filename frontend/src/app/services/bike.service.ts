import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { map, catchError } from 'rxjs/operators';
import { Bike, BikeFilter, PagedResult } from '../models/models';
import { environment } from '../../environments/environment';

@Injectable({ providedIn: 'root' })
export class BikeService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/bikes`;

  /**
   * The API returns the full result set; brand/type/price narrowing happens
   * server-side and the remaining filters + paging are applied here.
   */
  getBikes(filter: BikeFilter = {}): Observable<PagedResult<Bike>> {
    let params = new HttpParams();
    if (filter.brand) params = params.set('brand', filter.brand);
    if (filter.model) params = params.set('model', filter.model);
    if (filter.bikeType) params = params.set('type', filter.bikeType);
    if (filter.maxPrice) params = params.set('maxPrice', String(filter.maxPrice));
    if (filter.sellerCode) params = params.set('sellerCode', filter.sellerCode);
    if (filter.query) params = params.set('query', filter.query);

    // Buyers only ever see approved listings unless a status is requested explicitly
    params = params.set('status', filter.status ?? 'Active');

    return this.http.get<Bike[]>(this.baseUrl, { params }).pipe(
      map(bikes => {
        let items = bikes ?? [];

        if (filter.minPrice) items = items.filter(b => b.price >= filter.minPrice!);
        if (filter.condition) items = items.filter(b => b.condition?.toLowerCase() === filter.condition!.toLowerCase());
        if (filter.location) items = items.filter(b => b.location?.toLowerCase().includes(filter.location!.toLowerCase()));
        if (filter.minYear) items = items.filter(b => b.year >= filter.minYear!);
        if (filter.maxYear) items = items.filter(b => b.year <= filter.maxYear!);
        if (filter.isVerified) items = items.filter(b => !b.isSuspicious);

        const page = filter.page || 1;
        const limit = filter.limit || 12;
        const startIndex = (page - 1) * limit;

        return {
          items: items.slice(startIndex, startIndex + limit),
          totalRecords: items.length,
          page,
          limit,
          totalPages: Math.ceil(items.length / limit)
        };
      }),
      catchError(() => of({ items: [], totalRecords: 0, page: 1, limit: filter.limit || 12, totalPages: 0 }))
    );
  }

  getBikeById(id: number): Observable<Bike | undefined> {
    return this.http.get<Bike>(`${this.baseUrl}/${id}`).pipe(
      catchError(() => of(undefined))
    );
  }
}
