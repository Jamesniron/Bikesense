import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { UserService } from '../../services/user.service';
import { AuthService } from '../../services/auth.service';
import { ToastService } from '../../services/toast.service';
import { DialogService } from '../../services/dialog.service';
import { User } from '../../models/models';

@Component({
  selector: 'app-user-management',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './user-management.html',
  styleUrl: './user-management.css'
})
export class UserManagementComponent implements OnInit {
  private userService = inject(UserService);
  private auth = inject(AuthService);
  private toast = inject(ToastService);
  private dialog = inject(DialogService);

  users = signal<User[]>([]);
  loading = signal(true);
  saving = signal(false);

  readonly roles = ['Buyer', 'Seller', 'Dealer', 'Administrator'];

  // Edit modal state
  editingUser = signal<User | null>(null);
  editForm = { fullName: '', email: '', phoneNumber: '', role: 'Buyer' };

  ngOnInit(): void {
    this.loadUsers();
  }

  loadUsers(): void {
    this.loading.set(true);
    this.userService.getAllUsers().subscribe({
      next: (data) => {
        this.users.set(data);
        this.loading.set(false);
      },
      error: () => {
        this.toast.error('Could not load users.');
        this.loading.set(false);
      }
    });
  }

  /** An admin can't suspend or delete the account they're signed in with. */
  isCurrentUser(user: User): boolean {
    return this.auth.currentUser()?.userId === user.id;
  }

  async toggleStatus(user: User): Promise<void> {
    const action = user.status === 'Active' ? 'suspend' : 'activate';
    const confirm = await this.dialog.confirm({
      title: `${action === 'suspend' ? 'Suspend' : 'Activate'} User`,
      message: `Are you sure you want to ${action} ${user.fullName}?`,
      confirmText: action === 'suspend' ? 'Suspend' : 'Activate',
      danger: action === 'suspend'
    });

    if (!confirm) return;

    this.userService.updateUserStatus(user.id, action === 'suspend').subscribe({
      next: () => {
        this.toast.success(`User ${action}d successfully.`);
        this.loadUsers();
      },
      error: (err) => this.toast.error(err?.error || `Could not ${action} this user.`)
    });
  }

  openEdit(user: User): void {
    this.editForm = {
      fullName: user.fullName ?? '',
      email: user.email ?? '',
      phoneNumber: user.phoneNumber ?? '',
      role: user.role ?? 'Buyer'
    };
    this.editingUser.set(user);
  }

  closeEdit(): void {
    this.editingUser.set(null);
    this.saving.set(false);
  }

  saveEdit(): void {
    const user = this.editingUser();
    if (!user) return;

    if (!this.editForm.fullName.trim() || !this.editForm.email.trim()) {
      this.toast.error('Name and email are required.');
      return;
    }

    this.saving.set(true);
    this.userService.updateUser(user.id, {
      fullName: this.editForm.fullName.trim(),
      email: this.editForm.email.trim(),
      phoneNumber: this.editForm.phoneNumber.trim(),
      role: this.editForm.role as User['role']
    }).subscribe({
      next: () => {
        this.toast.success('User updated successfully.');
        this.closeEdit();
        this.loadUsers();
      },
      error: (err) => {
        this.saving.set(false);
        this.toast.error(err?.error || 'Could not update this user.');
      }
    });
  }

  async deleteUser(user: User): Promise<void> {
    const confirm = await this.dialog.confirm({
      title: 'Delete User?',
      message: `Permanently delete ${user.fullName} (${user.email})? Their listings will be removed too. This action CANNOT be undone.`,
      confirmText: 'Delete Permanently',
      cancelText: 'Keep User',
      danger: true
    });

    if (!confirm) return;

    this.userService.deleteUser(user.id).subscribe({
      next: () => {
        this.toast.success('User deleted permanently.');
        this.loadUsers();
      },
      error: (err) => this.toast.error(err?.error || 'Could not delete this user.')
    });
  }

  getRoleClass(role: string): string {
    const map: Record<string, string> = {
      'Administrator': 'badge-rose',
      'Dealer': 'badge-amber',
      'Seller': 'badge-cyan',
      'Buyer': 'badge-gray'
    };
    return map[role] ?? 'badge-gray';
  }
}
