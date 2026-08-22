import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { BuyerService } from '../../../services/buyer.service';
import { SellerPublicInfo } from '../../../models/models';

@Component({
  selector: 'app-seller-overview',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './seller-overview.component.html',
  styleUrl: './seller-overview.component.css'
})
export class SellerOverviewComponent implements OnInit {
  private buyerService = inject(BuyerService);

  publicSellers = signal<SellerPublicInfo[]>([]);
  loading = signal<boolean>(true);

  ngOnInit(): void {
    this.buyerService.getPublicSellers().subscribe({
      next: (sellers) => {
        this.publicSellers.set(sellers || []);
        this.loading.set(false);
      },
      error: () => {
        this.publicSellers.set([]);
        this.loading.set(false);
      }
    });
  }
}
