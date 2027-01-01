import { ChangeDetectionStrategy, Component, effect, inject, OnInit, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { filter, map } from 'rxjs';
import { SidebarService } from './sidebar.service';
import { NotificationService } from '../../../features/notifications/services/notification.service';
import {
  lucideBuilding,
  lucideBuilding2,
  lucideChartNoAxesCombined,
  lucideChevronDown,
  lucideFileText,
  lucideHelpCircle,
  lucideHome,
  lucideHouse,
  lucideInbox,
  lucideUserCog,
  lucideUserRound,
  lucideUsers,
  lucideMessageSquare,
  lucideMessageCircleWarning,
  lucideBanknote,
  lucideKanban,
  lucideSettings,
  lucideShieldCheck,
  lucideBellRing,
  lucideHandshake,
  lucideBanknoteArrowUp,
  lucideHammer,
  lucideTrendingUp,
} from '@ng-icons/lucide';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { ProfileService } from '../../../core/auth/services/profile.service';
import { NgIcon, provideIcons } from '@ng-icons/core';

interface NavItem {
  label: string;
  icon: string;
  link: string;
  role?: string;
  // Masque l'entrée pour ce(s) rôle(s) même sans `role` (ex: Dashboard, qui n'a pas de
  // sens pour le super admin — dashboard-response.md §2.6).
  excludeRole?: string | string[];
  badge?: 'pro' | 'unread';
}

interface NavGroup {
  label: string;
  icon: string;
  items: NavItem[];
}

type User = {
  name: string;
  email: string;
  role: string;
  avatar: string;
};

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [NgIcon, RouterLink, RouterLinkActive],
  providers: [
    provideIcons({
      lucideHouse,
      lucideInbox,
      lucideBuilding,
      lucideBuilding2,
      lucideHome,
      lucideUserRound,
      lucideFileText,
      lucideUsers,
      lucideUserCog,
      lucideChartNoAxesCombined,
      lucideChevronDown,
      lucideHelpCircle,
      lucideMessageSquare,
      lucideMessageCircleWarning,
      lucideBanknote,
      lucideKanban,
      lucideSettings,
      lucideShieldCheck,
      lucideBellRing,
      lucideHandshake,
      lucideBanknoteArrowUp,
      lucideHammer,
      lucideTrendingUp,
    }),
  ],
  templateUrl: './sidebar.html',
  styleUrl: './sidebar.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Sidebar implements OnInit {
  profile = inject(ProfileService);
  userRoles = this.profile.roleNamesArray;

  isNavVisible(nav: NavItem): boolean {
    if (nav.role && !this.userRoles.includes(nav.role)) return false;
    if (nav.excludeRole) {
      const excluded = Array.isArray(nav.excludeRole) ? nav.excludeRole : [nav.excludeRole];
      if (excluded.some((r) => this.userRoles.includes(r))) return false;
    }
    return true;
  }

  mainNavs: NavItem[] = [
    { label: 'Dashboard', icon: 'lucideHouse', link: '/dashboard', excludeRole: 'super-admin' },
    // { label: 'Kanban', icon: 'lucideKanban', link: '/kanban', badge: 'pro' }, // pas encore utilisé
    { label: 'Inbox', icon: 'lucideInbox', link: '/inbox', badge: 'unread' },
  ];

  // Regroupés en sous-menus pour éviter une sidebar qui s'allonge à chaque nouvelle
  // fonctionnalité — un groupe ne s'affiche que s'il contient au moins un item visible
  // pour le rôle courant (cf isGroupVisible).
  managementGroups: NavGroup[] = [
    {
      label: 'Biens & baux',
      icon: 'lucideHome',
      items: [
        { label: 'Propriétés', icon: 'lucideHome', link: '/properties', role: 'proprietaire' },
        { label: 'Contrats', icon: 'lucideFileText', link: '/contrats', role: 'proprietaire' },
        { label: 'Bailleurs', icon: 'lucideHandshake', link: '/bailleurs', role: 'proprietaire' },
      ],
    },
    {
      label: 'Locataires & paiements',
      icon: 'lucideUserRound',
      items: [
        { label: 'Locataires', icon: 'lucideUserRound', link: '/locataires', role: 'proprietaire' },
        { label: 'Paiements', icon: 'lucideBanknote', link: '/payments', role: 'proprietaire' },
      ],
    },
    {
      label: 'Maintenance',
      icon: 'lucideHammer',
      items: [
        { label: 'Signalements', icon: 'lucideMessageCircleWarning', link: '/tickets', role: 'proprietaire' },
        { label: 'Prestataires', icon: 'lucideHammer', link: '/vendors', role: 'proprietaire' },
      ],
    },
    {
      label: 'Réglages',
      icon: 'lucideSettings',
      items: [
        { label: 'Rappels de loyer', icon: 'lucideBellRing', link: '/reminder-settings', excludeRole: ['agent', 'super-admin'] },
        { label: 'Rappels de loyer', icon: 'lucideBellRing', link: '/platform-reminder-settings', role: 'super-admin' },
        { label: 'Pénalités de retard', icon: 'lucideBanknoteArrowUp', link: '/late-fee-settings', excludeRole: ['agent', 'super-admin'] },
        { label: 'Pénalités de retard', icon: 'lucideBanknoteArrowUp', link: '/platform-late-fee-settings', role: 'super-admin' },
        { label: 'Révision de loyer', icon: 'lucideTrendingUp', link: '/rent-review-settings', excludeRole: ['agent', 'super-admin'] },
        { label: 'Révision de loyer', icon: 'lucideTrendingUp', link: '/platform-rent-review-settings', role: 'super-admin' },
        { label: 'Utilisateurs', icon: 'lucideUsers', link: '/users', role: 'proprietaire' },
        { label: 'Administrateurs', icon: 'lucideUserCog', link: '/users', role: 'super-admin' },
      ],
    },
    {
      label: 'Plateforme',
      icon: 'lucideBuilding2',
      items: [
        { label: 'Agences', icon: 'lucideBuilding2', link: '/structures', role: 'super-admin' },
        { label: 'Analytics', icon: 'lucideChartNoAxesCombined', link: '/analytics', role: 'super-admin' },
      ],
    },
    {
      label: 'Site vitrine',
      icon: 'lucideMessageSquare',
      items: [
        { label: 'Teams', icon: 'lucideUsers', link: '/teams', role: 'super-admin' },
        { label: 'FAQs', icon: 'lucideHelpCircle', link: '/faqs', role: 'super-admin' },
        { label: 'Témoignages', icon: 'lucideMessageSquare', link: '/testimonials', role: 'super-admin' },
      ],
    },
  ];

  accountNavs: NavItem[] = [
    // { label: 'Settings', icon: 'lucideSettings', link: '/settings' }, // pas encore utilisé
  ];

  sidebarService = inject(SidebarService);
  isOpen = this.sidebarService.isOpen;

  private readonly router = inject(Router);
  private readonly currentUrl = toSignal(
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map((e) => e.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );

  // Un seul groupe ouvert à la fois (accordéon) — garde la sidebar compacte.
  expandedGroup = signal<string | null>(null);

  isGroupVisible(group: NavGroup): boolean {
    return group.items.some((item) => this.isNavVisible(item));
  }

  isGroupActive(group: NavGroup): boolean {
    const url = this.currentUrl();
    return group.items.some((item) => url.startsWith(item.link));
  }

  isGroupExpanded(label: string): boolean {
    return this.expandedGroup() === label;
  }

  toggleGroup(label: string): void {
    this.expandedGroup.set(this.isGroupExpanded(label) ? null : label);
  }

  currentUser: User = {
    name: 'Neil Sims',
    email: 'neil.sims@flowbite.com',
    role: 'Administrator',
    avatar: 'https://flowbite.com/docs/images/people/profile-picture-5.jpg',
  };

  // front-changes.md 2.7 : `non_lues` est le total réel côté serveur, pas le compte de
  // la page chargée (paginée).
  private readonly notificationService = inject(NotificationService);
  unreadCount = signal(0);
  isUserDropdownOpen = false;

  constructor() {
    effect(() => {
      const url = this.currentUrl();
      const activeGroup = this.managementGroups.find((group) =>
        group.items.some((item) => url.startsWith(item.link)),
      );
      if (activeGroup) this.expandedGroup.set(activeGroup.label);
    });
  }

  ngOnInit(): void {
    this.notificationService.findAll().subscribe({
      next: (res) => this.unreadCount.set(res.non_lues),
    });
  }

  close(): void {
    this.sidebarService.close();
  }

  toggleUserDropdown(): void {
    this.isUserDropdownOpen = !this.isUserDropdownOpen;
  }

  onSignOut(): void {}
}
