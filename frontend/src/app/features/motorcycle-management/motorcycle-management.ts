import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { AdminService } from '../../services/admin.service';
import { ToastService } from '../../services/toast.service';
import { DialogService } from '../../services/dialog.service';
import { AdminBike } from '../../models/models';

@Component({
  selector: 'app-motorcycle-management',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './motorcycle-management.html',
  styleUrl: './motorcycle-management.css'
})
export class MotorcycleManagementComponent implements OnInit {
  private adminService = inject(AdminService);
  private toast = inject(ToastService);
  private dialog = inject(DialogService);

  private allBikes = signal<AdminBike[]>([]);
  loading = signal(true);
  loadError = signal('');
  currentTab = signal<string>('All');

  readonly tabs = ['All', 'Pending', 'Active', 'Rejected', 'Sold', 'Archived'];

  /** Listings for the selected tab. */
  bikes = computed(() => {
    const tab = this.currentTab();
    const all = this.allBikes();
    return tab === 'All' ? all : all.filter(b => b.status === tab);
  });

  countFor(tab: string): number {
    return tab === 'All'
      ? this.allBikes().length
      : this.allBikes().filter(b => b.status === tab).length;
  }

  ngOnInit(): void {
    this.loadBikes();
  }

  selectTab(tab: string): void {
    this.currentTab.set(tab);
  }

  loadBikes(): void {
    this.loading.set(true);
    this.loadError.set('');
    this.adminService.getAllBikes().subscribe({
      next: (data) => {
        this.allBikes.set(data);
        this.loading.set(false);
      },
      error: () => {
        // Never leave an empty table that looks like "nothing to approve"
        this.allBikes.set([]);
        this.loadError.set('Could not load listings from the server. Check that the API is running, then retry.');
        this.loading.set(false);
      }
    });
  }

  async approveBike(bike: AdminBike): Promise<void> {
    const confirm = await this.dialog.confirm({
      title: 'Approve Listing',
      message: `Approve the listing "${bike.title}"?`,
      confirmText: 'Approve'
    });

    if (confirm) {
      this.adminService.approveListing(bike.id).subscribe({
        next: () => {
          this.toast.success('Listing approved');
          this.loadBikes();
        },
        error: () => this.toast.error('Could not approve this listing.')
      });
    }
  }

  async rejectBike(bike: AdminBike): Promise<void> {
    const confirm = await this.dialog.confirm({
      title: 'Reject Listing',
      message: `Reject the listing "${bike.title}"?`,
      confirmText: 'Reject',
      danger: true
    });

    if (confirm) {
      this.adminService.rejectListing(bike.id, 'Violation of terms').subscribe({
        next: () => {
          this.toast.success('Listing rejected');
          this.loadBikes();
        },
        error: () => this.toast.error('Could not reject this listing.')
      });
    }
  }

  /** Permanently removes the listing and its images from the database. */
  async deleteBike(bike: AdminBike): Promise<void> {
    const confirm = await this.dialog.confirm({
      title: 'Delete Listing?',
      message: `Permanently delete "${bike.title}"? This removes it for the seller and all buyers. This action CANNOT be undone.`,
      confirmText: 'Delete Permanently',
      cancelText: 'Keep Listing',
      danger: true
    });

    if (confirm) {
      this.adminService.deleteBike(bike.id).subscribe({
        next: () => {
          this.toast.success('Listing deleted permanently.');
          this.loadBikes();
        },
        error: () => this.toast.error('Could not delete this listing.')
      });
    }
  }

  formatPrice(p: number): string {
    return `Rs. ${p.toLocaleString()}`;
  }
}
