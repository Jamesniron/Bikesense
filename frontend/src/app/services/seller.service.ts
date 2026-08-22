import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { map, catchError, switchMap } from 'rxjs/operators';
import { Bike } from '../models/models';
import { environment } from '../../environments/environment';

@Injectable({ providedIn: 'root' })
export class SellerService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/bikes`;

  getSellerBikes(sellerId: number): Observable<Bike[]> {
    const params = new HttpParams().set('sellerId', String(sellerId));
    return this.http.get<Bike[]>(this.baseUrl, { params }).pipe(
      map(bikes => bikes ?? []),
      catchError(() => of([]))
    );
  }

  getBikeById(id: number): Observable<Bike | undefined> {
    return this.http.get<Bike>(`${this.baseUrl}/${id}`).pipe(
      catchError(() => of(undefined))
    );
  }

  createBike(data: any): Observable<Bike> {
    return this.http.post<Bike>(this.baseUrl, this.toApiPayload(data));
  }

  updateBike(id: number, data: any): Observable<Bike> {
    return this.http.put<Bike>(`${this.baseUrl}/${id}`, this.toApiPayload(data));
  }

  deleteBike(id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`);
  }

  /** Sellers may mark their own listing Sold/Archived; approval stays with admins. */
  updateStatus(id: number, status: string): Observable<Bike> {
    return this.http.patch<Bike>(`${this.baseUrl}/${id}/status`, { status });
  }

  /** Copies an existing listing into a fresh Pending one. */
  duplicateBike(id: number): Observable<Bike> {
    return this.getBikeById(id).pipe(
      switchMap(original => {
        if (!original) throw new Error('Listing not found');
        return this.createBike({
          ...original,
          title: `${original.title} (Duplicate)`
        });
      })
    );
  }

  /** Uploads real image files and resolves to their served URLs. */
  uploadImages(files: File[]): Observable<string[]> {
    const form = new FormData();
    files.forEach(file => form.append('files', file, file.name));
    return this.http.post<string[]>(`${environment.apiUrl}/uploads/images`, form);
  }

  getDashboardStats(sellerId: number): Observable<any> {
    return this.getSellerBikes(sellerId).pipe(
      map(bikes => {
        const stats = {
          totalListings: bikes.length,
          activeListings: bikes.filter(b => b.status === 'Active').length,
          pendingApproval: bikes.filter(b => b.status === 'Pending').length,
          rejectedListings: bikes.filter(b => b.status === 'Rejected').length,
          soldBikes: bikes.filter(b => b.status === 'Sold').length,
          totalViews: bikes.reduce((sum, b) => sum + (b.views || 0), 0)
        };

        return { stats, charts: this.buildCharts(bikes) };
      })
    );
  }

  /** Derives simple month/day series from real listing data. */
  private buildCharts(bikes: Bike[]) {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    const monthlyListings = months.map((month, index) => ({
      month,
      count: bikes.filter(b => new Date(b.createdDate).getMonth() === index).length
    }));

    const soldBikesTrend = months.map((month, index) => ({
      month,
      count: bikes.filter(b => b.status === 'Sold' && new Date(b.createdDate).getMonth() === index).length
    }));

    const bikeViews = bikes
      .slice(0, 7)
      .map(b => ({ name: b.model || b.title, value: b.views || 0 }));

    return { monthlyListings, bikeViews, soldBikesTrend };
  }

  /** Maps the wizard's form shape onto the API's BikeCreateDto contract. */
  private toApiPayload(data: any) {
    return {
      title: data.title,
      brand: data.brand,
      model: data.model,
      variant: data.variant ?? null,
      bikeType: data.bikeType ?? 'Motorbikes',
      year: data.year,
      regYear: data.regYear ?? null,
      mileage: data.mileage,
      engineCC: data.engineCC,
      fuelType: data.fuelType ?? 'Petrol',
      transmission: data.transmission ?? 'Manual',
      color: data.color ?? 'Black',
      price: data.price,
      condition: data.condition ?? 'Good',
      ownerCount: data.ownerCount ?? 1,
      insurance: data.insurance ?? 'Third Party',
      registration: data.registration ?? 'Registered',
      serviceHistory: data.serviceHistory ?? 'None',
      accidentHistory: data.accidentHistory ?? 'None',
      description: data.description ?? null,
      location: data.location,
      chassisNumber: data.chassisNumber ?? null,
      engineNumber: data.engineNumber ?? null,
      bikeBookImageUrl: data.bikeBookImageUrl ?? null,
      imageUrls: data.imageUrls ?? [],
      additionalFeatures: data.additionalFeatures ?? []
    };
  }
}
