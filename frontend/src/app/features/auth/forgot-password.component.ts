import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink, Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';

/**
 * Offline password recovery. This deployment has no email transport, so the
 * account's security question is used as the challenge instead of a mailed link.
 */
@Component({
  selector: 'app-forgot-password',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
<div class="auth-page">
  <div class="auth-bg">
    <div class="auth-orb auth-orb-1"></div>
    <div class="auth-orb auth-orb-2"></div>
  </div>
  <div class="auth-card card animate-in">
    <div class="auth-logo">⚡ Bike<span>Sense</span></div>

    @if (step() === 'email') {
      <h2 class="auth-title">Reset Your Password</h2>
      <p class="auth-subtitle">Enter your email and we'll ask your security question.</p>

      @if (error()) { <div class="alert alert-error mb-4">{{ error() }}</div> }

      <form (ngSubmit)="lookup()" class="auth-form">
        <div class="form-group">
          <label class="form-label" for="fp-email">Email</label>
          <input type="email" class="form-control" id="fp-email"
                 [(ngModel)]="email" name="email" placeholder="you@example.com" required>
        </div>
        <button type="submit" class="btn btn-primary w-full btn-lg" [disabled]="loading()">
          @if (loading()) { <span class="spinner"></span> Checking... }
          @else { Continue }
        </button>
      </form>
    }

    @else if (step() === 'answer') {
      <h2 class="auth-title">Security Question</h2>
      <p class="auth-subtitle">Answer correctly to set a new password.</p>

      <div class="alert mb-4"><strong>{{ securityQuestion() }}</strong></div>

      @if (error()) { <div class="alert alert-error mb-4">{{ error() }}</div> }

      <form (ngSubmit)="reset()" class="auth-form">
        <div class="form-group">
          <label class="form-label" for="fp-answer">Your Answer</label>
          <input type="text" class="form-control" id="fp-answer"
                 [(ngModel)]="answer" name="answer" placeholder="Your answer" required>
        </div>
        <div class="form-group">
          <label class="form-label" for="fp-new">New Password</label>
          <input type="password" class="form-control" id="fp-new"
                 [(ngModel)]="newPassword" name="newPassword" placeholder="At least 6 characters" required>
        </div>
        <div class="form-group">
          <label class="form-label" for="fp-confirm">Confirm New Password</label>
          <input type="password" class="form-control" id="fp-confirm"
                 [(ngModel)]="confirmPassword" name="confirmPassword" placeholder="Re-enter password" required>
        </div>
        <button type="submit" class="btn btn-primary w-full btn-lg" [disabled]="loading()">
          @if (loading()) { <span class="spinner"></span> Updating... }
          @else { Reset Password }
        </button>
      </form>

      <p class="auth-switch">
        <a (click)="backToEmail()" style="cursor:pointer">← Use a different email</a>
      </p>
    }

    @else {
      <h2 class="auth-title">Password Updated</h2>
      <p class="auth-subtitle">You can now sign in with your new password.</p>
      <div class="alert alert-success mb-4">✅ Your password has been changed successfully.</div>
      <a routerLink="/auth/login" class="btn btn-primary w-full btn-lg">Go to Sign In</a>
    }

    @if (step() !== 'done') {
      <p class="auth-switch">
        Remembered it? <a routerLink="/auth/login">Back to sign in →</a>
      </p>
    }
  </div>
</div>
  `,
  styleUrl: './auth.css'
})
export class ForgotPasswordComponent {
  private authService = inject(AuthService);
  private router = inject(Router);

  step = signal<'email' | 'answer' | 'done'>('email');
  loading = signal(false);
  error = signal('');
  securityQuestion = signal('');

  email = '';
  answer = '';
  newPassword = '';
  confirmPassword = '';

  lookup(): void {
    if (!this.email.trim()) {
      this.error.set('Please enter your email address.');
      return;
    }

    this.error.set('');
    this.loading.set(true);

    this.authService.forgotPasswordLookup(this.email.trim()).subscribe({
      next: (res) => {
        this.loading.set(false);
        this.securityQuestion.set(res.securityQuestion);
        this.step.set('answer');
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set(
          err?.status === 404
            ? 'No security question is set up for that email. Please contact an administrator.'
            : 'Could not look up that account. Please try again.'
        );
      }
    });
  }

  reset(): void {
    if (!this.answer.trim()) {
      this.error.set('Please answer the security question.');
      return;
    }
    if (this.newPassword.length < 6) {
      this.error.set('Your new password must be at least 6 characters.');
      return;
    }
    if (this.newPassword !== this.confirmPassword) {
      this.error.set('The two passwords do not match.');
      return;
    }

    this.error.set('');
    this.loading.set(true);

    this.authService.resetPassword({
      email: this.email.trim(),
      securityAnswer: this.answer.trim(),
      newPassword: this.newPassword
    }).subscribe({
      next: () => {
        this.loading.set(false);
        this.step.set('done');
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set(
          err?.status === 401
            ? "That answer doesn't match our records. Please try again."
            : 'Could not reset your password. Please try again.'
        );
      }
    });
  }

  backToEmail(): void {
    this.step.set('email');
    this.error.set('');
    this.answer = '';
    this.newPassword = '';
    this.confirmPassword = '';
  }
}
