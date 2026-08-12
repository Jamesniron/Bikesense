import { Injectable, inject } from '@angular/core';
import { Observable, of, forkJoin } from 'rxjs';
import { map } from 'rxjs/operators';
import { Bike } from '../models/models';
import { BikeService } from './bike.service';
import { MockDbService } from './mock-db.service';

/**
 * Which listings a user saved is a local preference (there is no wishlist table
 * in the API yet), but the listings themselves are always read from the database.
 */
@Injectable({ providedIn: 'root' })
export class WishlistService {
  private db = inject(MockDbService);
  private bikeService = inject(BikeService);

  getWishlist(): Observable<Bike[]> {
    const ids = this.db.getWishlist();
    if (ids.length === 0) return of([]);

    return forkJoin(ids.map(id => this.bikeService.getBikeById(id))).pipe(
      // Drop ids whose listing has since been deleted from the database
      map(bikes => bikes.filter((b): b is Bike => !!b))
    );
  }

  addToWishlist(bikeId: number): Observable<number[]> {
    const ids = this.db.getWishlist();
    if (!ids.includes(bikeId)) {
      ids.push(bikeId);
      this.db.setWishlist(ids);
    }
    return of(ids);
  }

  removeFromWishlist(bikeId: number): Observable<number[]> {
    const ids = this.db.getWishlist().filter(id => id !== bikeId);
    this.db.setWishlist(ids);
    return of(ids);
  }

  isInWishlist(bikeId: number): boolean {
    return this.db.getWishlist().includes(bikeId);
  }
}
