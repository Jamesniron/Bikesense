import { Component, inject, HostListener, signal } from '@angular/core';
import { RouterOutlet, RouterLink, RouterLinkActive, Router } from '@angular/router';
import { AuthService } from './services/auth.service';
import { ToastService } from './services/toast.service';
import { DialogService } from './services/dialog.service';
import { CommonModule } from '@angular/common';
import { ActiveSellersModalComponent } from './features/buyer-dashboard/active-sellers-modal/active-sellers-modal.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, CommonModule, ActiveSellersModalComponent],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class AppComponent {
  readonly auth   = inject(AuthService);
  readonly router = inject(Router);
  readonly toast  = inject(ToastService);
  readonly dialog = inject(DialogService);

  scrolled    = signal(false);
  mobileOpen  = signal(false);
  showActiveSellersModal = signal(false);

  @HostListener('window:scroll')
  onScroll() {
    this.scrolled.set(window.scrollY > 20);
  }

  toggleMobile() {
    this.mobileOpen.update(v => !v);
  }

  closeMobile() {
    this.mobileOpen.set(false);
  }
}
