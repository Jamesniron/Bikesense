import { Injectable } from '@angular/core';
import { Report, Notification, ActivityLog } from '../models/models';

/**
 * Local browser storage for the few things that have no API table yet:
 * fraud reports, notifications, the activity log, and the user's wishlist ids.
 *
 * Bikes and users are NOT stored here - they live in the SQLite database and are
 * always read through BikeService / SellerService / UserService / AdminService.
 * Do not add bike or user seed data to this file.
 */
@Injectable({ providedIn: 'root' })
export class MockDbService {
  constructor() {
    this.seed();
  }

  private seed(): void {
    // Reports reference listings by id, so they start empty and are created by
    // real user actions against real listings.
    if (!localStorage.getItem('bs_reports_mock')) {
      this.setReports([]);
    }

    if (!localStorage.getItem('bs_wishlist_mock')) {
      this.setWishlist([]);
    }

    if (!localStorage.getItem('bs_notifications_mock')) {
      this.setNotifications([]);
    }

    if (!localStorage.getItem('bs_activity_logs_mock')) {
      this.setActivityLogs([]);
    }

    this.clearLegacyBikeAndUserCaches();
  }

  /**
   * Earlier builds seeded hardcoded bikes and users into localStorage. Those keys
   * would otherwise linger in a browser that ran the old code and could be mistaken
   * for real data, so they are removed on startup.
   */
  private clearLegacyBikeAndUserCaches(): void {
    localStorage.removeItem('bs_bikes_mock');
    localStorage.removeItem('bs_users_mock');
  }

  getReports(): Report[] { return JSON.parse(localStorage.getItem('bs_reports_mock') || '[]'); }
  setReports(reports: Report[]): void { localStorage.setItem('bs_reports_mock', JSON.stringify(reports)); }

  getNotifications(): Notification[] { return JSON.parse(localStorage.getItem('bs_notifications_mock') || '[]'); }
  setNotifications(notifs: Notification[]): void { localStorage.setItem('bs_notifications_mock', JSON.stringify(notifs)); }

  getActivityLogs(): ActivityLog[] { return JSON.parse(localStorage.getItem('bs_activity_logs_mock') || '[]'); }
  setActivityLogs(logs: ActivityLog[]): void { localStorage.setItem('bs_activity_logs_mock', JSON.stringify(logs)); }

  getWishlist(): number[] { return JSON.parse(localStorage.getItem('bs_wishlist_mock') || '[]'); }
  setWishlist(ids: number[]): void { localStorage.setItem('bs_wishlist_mock', JSON.stringify(ids)); }

  logActivity(userId: number | undefined, userName: string | undefined, action: string, details: string): void {
    const logs = this.getActivityLogs();
    logs.unshift({
      id: logs.length > 0 ? Math.max(...logs.map(l => l.id)) + 1 : 1,
      userId, userName, action, details, timestamp: new Date().toISOString()
    });
    this.setActivityLogs(logs);
  }
}
