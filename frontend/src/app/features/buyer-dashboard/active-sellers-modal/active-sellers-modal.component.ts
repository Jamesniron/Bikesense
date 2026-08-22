import { Component, OnInit, Output, EventEmitter, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { BuyerService } from '../../../services/buyer.service';
import { BikeService } from '../../../services/bike.service';
import { ToastService } from '../../../services/toast.service';
import { Bike, SellerPublicInfo } from '../../../models/models';

export interface CategoryCount {
  name: string;
  count: number;
}

export interface SellerWithBikes extends SellerPublicInfo {
  activeBikes: Bike[];
}

@Component({
  selector: 'app-active-sellers-modal',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './active-sellers-modal.component.html',
  styleUrl: './active-sellers-modal.component.css'
})
export class ActiveSellersModalComponent implements OnInit {
  private buyerService = inject(BuyerService);
  private bikeService = inject(BikeService);
  private toast = inject(ToastService);

  @Output() close = new EventEmitter<void>();

  sellersWithBikes = signal<SellerWithBikes[]>([]);
  loading = signal<boolean>(true);
  copiedCode = signal<string | null>(null);

  // Track which seller is expanded to view categories
  expandedSellerId = signal<number | null>(null);

  // Track selected category for each seller ID { sellerId: categoryName | null }
  selectedSellerCategories = signal<Record<number, string | null>>({});

  ngOnInit(): void {
    this.loadActiveSellersData();
  }

  loadActiveSellersData(): void {
    this.loading.set(true);

    this.buyerService.getPublicSellers().subscribe({
      next: (sellers) => {
        const activeSellersList = sellers || [];

        this.bikeService.getBikes({ status: 'Active', limit: 100 }).subscribe({
          next: (pagedResult) => {
            const activeBikes = pagedResult.items || [];

            const combined: SellerWithBikes[] = activeSellersList.map(seller => {
              const sellerBikes = activeBikes.filter(b => 
                b.sellerId === seller.id || 
                (seller.sellerCode && b.sellerCode?.toLowerCase() === seller.sellerCode.toLowerCase())
              );
              return {
                ...seller,
                activeBikes: sellerBikes
              };
            });

            this.sellersWithBikes.set(combined);

            // Automatically expand the first seller if available
            if (combined.length > 0) {
              this.expandedSellerId.set(combined[0].id);
            }

            this.loading.set(false);
          },
          error: () => {
            this.sellersWithBikes.set(activeSellersList.map(s => ({ ...s, activeBikes: [] })));
            this.loading.set(false);
          }
        });
      },
      error: () => {
        this.sellersWithBikes.set([]);
        this.loading.set(false);
      }
    });
  }

  toggleSellerExpand(sellerId: number): void {
    if (this.expandedSellerId() === sellerId) {
      // Toggle off if already expanded
      this.expandedSellerId.set(null);
    } else {
      this.expandedSellerId.set(sellerId);
    }
  }

  /** Gets unique product categories (bikeType or brand) listed by a specific seller */
  getSellerCategories(seller: SellerWithBikes): CategoryCount[] {
    if (!seller || !seller.activeBikes || seller.activeBikes.length === 0) {
      return [];
    }

    const categoryMap = new Map<string, number>();

    seller.activeBikes.forEach(b => {
      const cat = b.bikeType || b.brand || 'Motorbikes';
      categoryMap.set(cat, (categoryMap.get(cat) || 0) + 1);
    });

    return Array.from(categoryMap.entries()).map(([name, count]) => ({ name, count }));
  }

  selectSellerCategory(sellerId: number, categoryName: string | null): void {
    const current = { ...this.selectedSellerCategories() };
    current[sellerId] = categoryName;
    this.selectedSellerCategories.set(current);
  }

  getSelectedCategory(sellerId: number): string | null {
    return this.selectedSellerCategories()[sellerId] || null;
  }

  /** Filters active bikes by selected category for a specific seller */
  getFilteredBikes(seller: SellerWithBikes): Bike[] {
    const cat = this.getSelectedCategory(seller.id);
    if (!cat) {
      return seller.activeBikes;
    }
    return seller.activeBikes.filter(b => 
      (b.bikeType && b.bikeType.toLowerCase() === cat.toLowerCase()) || 
      (b.brand && b.brand.toLowerCase() === cat.toLowerCase())
    );
  }

  copySellerId(sellerCode: string, event: Event): void {
    event.stopPropagation();
    if (!sellerCode) return;

    navigator.clipboard.writeText(sellerCode).then(() => {
      this.copiedCode.set(sellerCode);
      this.toast.success('Seller ID copied successfully.');
      setTimeout(() => {
        if (this.copiedCode() === sellerCode) {
          this.copiedCode.set(null);
        }
      }, 2500);
    }).catch(() => {
      this.toast.error('Failed to copy Seller ID.');
    });
  }

  closeModal(): void {
    this.close.emit();
  }

  formatPrice(price: number): string {
    return `Rs. ${price.toLocaleString()}`;
  }
}
