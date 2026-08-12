import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { Bike } from '../models/models';
import { BikeService } from './bike.service';

@Injectable({ providedIn: 'root' })
export class ComparisonService {
  private bikeService = inject(BikeService);

  /** Aggregates computed from the listings actually in the database. */
  getComparisonAnalytics(): Observable<any> {
    return this.bikeService.getBikes({ status: 'Active', page: 1, limit: 100 }).pipe(
      map(result => {
        const bikes = result.items;
        const total = bikes.length || 1;
        const pct = (n: number) => Math.round((n / total) * 100);

        // "Most compared" ranks by the view counter the API maintains
        const mostCompared = [...bikes]
          .sort((a, b) => (b.views || 0) - (a.views || 0))
          .slice(0, 4)
          .map(b => ({ name: `${b.brand} ${b.model}`, count: b.views || 0 }));

        const scooters = bikes.filter(b => b.bikeType === 'Scooters').length;
        const commuters = bikes.filter(b => b.bikeType !== 'Scooters' && b.engineCC <= 160).length;
        const premium = bikes.filter(b => b.engineCC > 160).length;

        const condition = (name: string) => bikes.filter(b => b.condition === name).length;

        return {
          mostCompared,
          preferenceTrends: [
            { category: 'Fuel Efficient Scooters', percentage: pct(scooters) },
            { category: 'Sports Commuters (up to 160cc)', percentage: pct(commuters) },
            { category: 'Premium / Adventure Bikes', percentage: pct(premium) }
          ],
          healthScoreDistribution: [
            { range: 'Excellent condition', percentage: pct(condition('Excellent')) },
            { range: 'Good condition', percentage: pct(condition('Good')) },
            { range: 'Fair condition', percentage: pct(condition('Fair')) },
            { range: 'Poor condition', percentage: pct(condition('Poor')) }
          ]
        };
      })
    );
  }
}
