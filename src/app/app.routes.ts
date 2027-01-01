// import { Routes } from '@angular/router';
// import { authGuard, emailVerifiedGuard, guestGuard, hasStructureGuard, roleGuard } from './core/auth/guards/auth-guard';

// export const routes: Routes = [

//   // ── Redirect racine ──────────────────────────────────────────────
//   { path: '', redirectTo: '/auth/login', pathMatch: 'full' },

//   // ── Auth (layout sans navbar/sidebar) ────────────────────────────
//   {
//     path: 'auth',
//     // loadComponent: () => import('./core/auth/layouts/auth-layout.component').then(m => m.AuthLayoutComponent),
//     children: [
//       { path: '',              redirectTo: 'login', pathMatch: 'full' },
//       {
//         path: 'login',
//         canActivate: [guestGuard],
//         loadComponent: () => import('./core/auth/pages/login/login').then(m => m.LoginComponent),
//       },
//       {
//         path: 'register',
//         canActivate: [guestGuard],
//         loadComponent: () => import('./core/auth/pages/register/register').then(m => m.RegisterComponent),
//       },
//     //   {
//     //     path: 'forgot-password',
//     //     canActivate: [guestGuard],
//     //     loadComponent: () => import('./auth/pages/forgot-password/forgot-password.component').then(m => m.ForgotPasswordComponent),
//     //   },
//     //   {
//     //     path: 'reset-password',
//     //     canActivate: [guestGuard],
//     //     loadComponent: () => import('./core/auth/pages/reset-password/reset-password.component').then(m => m.ResetPasswordComponent),
//     //   },
//     //   {
//     //     path: 'verify-email',
//     //     canActivate: [authGuard],
//     //     loadComponent: () => import('./core/auth/pages/verify-email/verify-email.component').then(m => m.VerifyEmailComponent),
//     //   },
//     //   {
//     //     path: 'onboarding',
//     //     canActivate: [authGuard, emailVerifiedGuard, roleGuard('owner')],
//     //     loadComponent: () => import('./core/auth/pages/onboarding/onboarding.component').then(m => m.OnboardingComponent),
//     //   },
//     ]
//   },

//   // ── App (layout avec navbar/sidebar) ─────────────────────────────
//   {
//     path: '',
//     loadComponent: () => import('./layouts/app-layout/app-layout').then(m => m.AppLayout),
//     canActivate: [authGuard],
//     children: [

//       // Super admin
//       {
//         path: 'structures',
//         // canActivate: [roleGuard('super_admin')],
//         loadComponent: () => import('./features/structures/pages/structures/structures').then(m => m.Structures),
//       },
//       {
//         path: 'structures/:structureId',
//         // canActivate: [roleGuard('super_admin')],
//         loadComponent: () => import('./features/structures/pages/structure-details/structure-details').then(m => m.StructureDetails),
//       },

//       // Membre / employé
//       {
//         path: 'properties',
//         // canActivate: [roleGuard('owner', 'employee'), hasStructureGuard],
//         loadComponent: () => import('./features/properties/pages/properties/properties').then(m => m.Properties),
//       },
//       {
//         path: 'property/:propertyId',
//         // canActivate: [roleGuard('owner', 'employee'), hasStructureGuard],
//         loadComponent: () => import('./features/properties/pages/property-detail/property-detail').then(m => m.PropertyDetail),
//       },
//       {
//         path: 'property-unit-detail',
//         // canActivate: [roleGuard('owner', 'employee'), hasStructureGuard],
//         loadComponent: () => import('./features/properties/pages/location-unit/location-unit').then(m => m.LocationUnit),
//       },

//       // Dashboard (commun selon rôle)
//     //   {
//     //     path: 'dashboard',
//     //     canActivate: [authGuard],
//     //     loadComponent: () => import('./features/dashboard/dashboard.component').then(m => m.DashboardComponent),
//     //   },
//     ]
//   },

//   // ── Erreurs ────────────────────────────────────────────────────────
// //   {
// //     path: '403',
// //     loadComponent: () => import('./shared/pages/forbidden/forbidden.component').then(m => m.ForbiddenComponent),
// //   },
// //   {
// //     path: '**',
// //     loadComponent: () => import('./shared/pages/not-found/not-found.component').then(m => m.NotFoundComponent),
// //   },
// ];

import { Routes } from '@angular/router';
import { authGuard, guestGuard, permissionGuard, roleGuard } from './core/auth/guards/auth-guard';
import { bailleurAuthGuard, bailleurGuestGuard } from './core/bailleur-auth/guards/bailleur-auth-guard';
import { locataireAuthGuard, locataireGuestGuard } from './core/locataire-auth/guards/locataire-auth-guard';

export const routes: Routes = [
  // ── Auth ─────────────────────────────────────────────────────────
  {
    path: 'auth',
    children: [
      { path: '', redirectTo: 'login', pathMatch: 'full' },
      {
        path: 'login',
        canActivate: [guestGuard],
        loadComponent: () => import('./core/auth/pages/login/login').then((m) => m.LoginComponent),
      },
      {
        path: 'register',
        canActivate: [guestGuard],
        loadComponent: () =>
          import('./core/auth/pages/register/register').then((m) => m.RegisterComponent),
      },
      {
        path: 'forgot-password',
        canActivate: [guestGuard],
        loadComponent: () =>
          import('./core/auth/pages/forgot-password/forgot-password').then((m) => m.ForgotPassword),
      },
      {
        path: 'reset-password',
        canActivate: [guestGuard],
        loadComponent: () =>
          import('./core/auth/pages/reset-password/reset-password').then((m) => m.ResetPassword),
      },
    ],
  },
  // Le lien de l'email de réinitialisation pointe vers {FRONTEND_URL}/reset-password,
  // sans préfixe (identity.md) ; Angular garde les query params sur un redirectTo.
  { path: 'reset-password', redirectTo: 'auth/reset-password', pathMatch: 'full' },

  // ── App layout ────────────────────────────────────────────────────
  {
    path: '',
    loadComponent: () => import('./layouts/app-layout/app-layout').then((m) => m.AppLayout),
    canActivate: [authGuard],
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },

      {
        path: 'dashboard',
        // Le tableau de bord est celui d'une agence : le super admin n'en a pas (dashboard-response.md §2.6).
        canActivate: [roleGuard(['proprietaire', 'gestionnaire', 'agent'])],
        loadComponent: () =>
          import('./features/dashboard/pages/dashboard/dashboard').then((m) => m.DashboardComponent),
      },

      {
        path: 'payments',
        loadComponent: () =>
          import('./features/payments/pages/payments-list/payments-list').then((m) => m.PaymentsListComponent),
      },

      {
        path: 'structures',
        canActivate: [roleGuard(['super-admin'])],
        loadComponent: () =>
          import('./features/structures/pages/structures/structures').then((m) => m.Structures),
      },
      {
        path: 'structures/:structureId',
        canActivate: [roleGuard(['super-admin'])],
        loadComponent: () =>
          import('./features/structures/pages/structure-details/structure-details').then(
            (m) => m.StructureDetails,
          ),
      },

      {
        path: 'properties',
        canActivate: [permissionGuard(['properties.index'])],
        loadComponent: () =>
          import('./features/properties/pages/properties/properties').then((m) => m.Properties),
      },
      {
        path: 'properties/:propertyId',
        canActivate: [permissionGuard(['properties.show'])],
        loadComponent: () =>
          import('./features/properties/pages/property-detail/property-detail').then(
            (m) => m.PropertyDetail,
          ),
      },
      {
        path: 'properties/:propertyId/units/:unitId',
        canActivate: [permissionGuard(['units.show'])],
        loadComponent: () =>
          import('./features/properties/pages/location-unit/location-unit').then(
            (m) => m.LocationUnit,
          ),
      },
      {
        path: 'contrats',
        canActivate: [permissionGuard(['properties.index'])],
        loadComponent: () =>
          import('./features/properties/pages/contrats/contrats').then((m) => m.Contrats),
      },

      {
        path: 'locataires',
        canActivate: [permissionGuard(['locataires.index'])],
        loadComponent: () =>
          import('./features/locataires/pages/locataires/locataires').then((m) => m.Locataires),
      },
      {
        path: 'locataires/:locataireId',
        canActivate: [permissionGuard(['locataires.show'])],
        loadComponent: () =>
          import('./features/locataires/pages/locataire-detail/locataire-detail').then(
            (m) => m.LocataireDetail,
          ),
      },

      // Bailleurs (propriétaires tiers) — bailleur-response.md §6.1 et §6.2.
      // Pas de permission `.show` dédiée côté back : la liste suffit à garder l'accès au détail.
      {
        path: 'bailleurs',
        canActivate: [permissionGuard(['bailleurs.index'])],
        loadComponent: () =>
          import('./features/bailleurs/pages/landlords/landlords').then((m) => m.Landlords),
      },
      {
        path: 'bailleurs/:landlordId',
        canActivate: [permissionGuard(['bailleurs.index'])],
        loadComponent: () =>
          import('./features/bailleurs/pages/landlord-detail/landlord-detail').then(
            (m) => m.LandlordDetail,
          ),
      },
      {
        path: 'users',
        canActivate: [permissionGuard(['users.index'])],
        loadComponent: () => import('./features/users/pages/users').then((m) => m.Users),
      },
      {
        path: 'teams',
        canActivate: [roleGuard(['super-admin'])],
        loadComponent: () => import('./features/teams/pages/teams/teams').then((m) => m.Teams),
      },
      {
        path: 'reminder-settings',
        canActivate: [permissionGuard(['reminders.manage'])],
        loadComponent: () =>
          import('./features/reminder-settings/pages/agency-reminder-settings/agency-reminder-settings').then(
            (m) => m.AgencyReminderSettings,
          ),
      },
      {
        path: 'platform-reminder-settings',
        canActivate: [roleGuard(['super-admin'])],
        loadComponent: () =>
          import('./features/reminder-settings/pages/platform-reminder-settings/platform-reminder-settings').then(
            (m) => m.PlatformReminderSettings,
          ),
      },
      {
        path: 'late-fee-settings',
        canActivate: [permissionGuard(['late_fees.manage'])],
        loadComponent: () =>
          import('./features/late-fee-settings/pages/agency-late-fee-settings/agency-late-fee-settings').then(
            (m) => m.AgencyLateFeeSettings,
          ),
      },
      {
        path: 'platform-late-fee-settings',
        canActivate: [roleGuard(['super-admin'])],
        loadComponent: () =>
          import('./features/late-fee-settings/pages/platform-late-fee-settings/platform-late-fee-settings').then(
            (m) => m.PlatformLateFeeSettings,
          ),
      },
      {
        path: 'rent-review-settings',
        canActivate: [permissionGuard(['rent_reviews.manage'])],
        loadComponent: () =>
          import('./features/rent-review-settings/pages/agency-rent-review-settings/agency-rent-review-settings').then(
            (m) => m.AgencyRentReviewSettings,
          ),
      },
      {
        path: 'platform-rent-review-settings',
        canActivate: [roleGuard(['super-admin'])],
        loadComponent: () =>
          import(
            './features/rent-review-settings/pages/platform-rent-review-settings/platform-rent-review-settings'
          ).then((m) => m.PlatformRentReviewSettings),
      },
      {
        path: 'notifications',
        loadComponent: () =>
          import('./features/notifications/pages/notifications/notifications').then(
            (m) => m.Notifications,
          ),
      },
      {
        path: 'inbox',
        redirectTo: 'notifications',
        pathMatch: 'full',
      },
      {
        path: 'faqs',
        canActivate: [roleGuard(['super-admin'])],
        loadComponent: () => import('./features/faq/pages/faqs/faqs').then((m) => m.Faqs),
      },
      {
        path: 'profile',
        loadComponent: () => import('./features/users/pages/profile/profile').then((m) => m.ProfileComponent),
      },
      {
        path: 'testimonials',
        canActivate: [roleGuard(['super-admin'])],
        loadComponent: () => import('./features/testimonials/pages/testimonials/testimonials').then((m) => m.Testimonials),
      },
      {
        path: 'tickets',
        canActivate: [permissionGuard(['tickets.index'])],
        loadComponent: () => import('./features/tickets/pages/tickets/tickets').then((m) => m.Tickets),
      },
      {
        path: 'vendors',
        canActivate: [permissionGuard(['tickets.index'])],
        loadComponent: () => import('./features/vendors/pages/vendors/vendors').then((m) => m.Vendors),
      },
    ],
  },

  // ── Statut de l'agence (en attente / refusée / bloquée) ────────────
  {
    path: 'agence-statut',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./shared/pages/agency-status/agency-status.component').then(
        (m) => m.AgencyStatusComponent,
      ),
  },

  // ── Portail bailleur (propriétaire tiers) ───────────────────────────
  // Section séparée, sa propre session (BailleurAuthService) et son propre
  // interceptor : jamais mélangée avec la session du personnel
  // (bailleur-response.md §6.4).
  {
    path: 'bailleur',
    children: [
      { path: '', redirectTo: 'login', pathMatch: 'full' },
      {
        path: 'login',
        canActivate: [bailleurGuestGuard],
        loadComponent: () =>
          import('./features/bailleur-portal/pages/login/bailleur-login').then((m) => m.BailleurLogin),
      },
      {
        path: 'forgot-password',
        canActivate: [bailleurGuestGuard],
        loadComponent: () =>
          import('./features/bailleur-portal/pages/forgot-password/bailleur-forgot-password').then(
            (m) => m.BailleurForgotPassword,
          ),
      },
      {
        path: 'reset-password',
        canActivate: [bailleurGuestGuard],
        loadComponent: () =>
          import('./features/bailleur-portal/pages/reset-password/bailleur-reset-password').then(
            (m) => m.BailleurResetPassword,
          ),
      },
      {
        path: '',
        canActivate: [bailleurAuthGuard],
        loadComponent: () =>
          import('./features/bailleur-portal/layouts/bailleur-layout/bailleur-layout').then(
            (m) => m.BailleurLayout,
          ),
        children: [
          { path: '', redirectTo: 'properties', pathMatch: 'full' },
          {
            path: 'properties',
            loadComponent: () =>
              import('./features/bailleur-portal/pages/properties/bailleur-properties').then(
                (m) => m.BailleurProperties,
              ),
          },
          {
            path: 'statements',
            loadComponent: () =>
              import('./features/bailleur-portal/pages/statements/bailleur-statements').then(
                (m) => m.BailleurStatements,
              ),
          },
          {
            path: 'statements/:period',
            loadComponent: () =>
              import('./features/bailleur-portal/pages/statement-detail/bailleur-statement-detail').then(
                (m) => m.BailleurStatementDetail,
              ),
          },
          {
            path: 'password',
            loadComponent: () =>
              import('./features/bailleur-portal/pages/change-password/bailleur-change-password').then(
                (m) => m.BailleurChangePassword,
              ),
          },
        ],
      },
    ],
  },

  // ── Portail locataire ────────────────────────────────────────────────
  // Même principe que le portail bailleur : section séparée, sa propre
  // session (LocataireAuthService) et son propre interceptor, jamais
  // mélangée avec celle du personnel ni celle du bailleur. Construit par
  // anticipation du front-mobile.md (API déjà documentée pour l'app
  // mobile) ; le branchement définitif de l'API reste à confirmer avec le
  // back (voir les commentaires de LocataireAuthService/LocatairePortalService).
  {
    path: 'locataire',
    children: [
      { path: '', redirectTo: 'login', pathMatch: 'full' },
      {
        path: 'login',
        canActivate: [locataireGuestGuard],
        loadComponent: () =>
          import('./features/locataire-portal/pages/login/locataire-login').then((m) => m.LocataireLogin),
      },
      {
        path: 'forgot-password',
        canActivate: [locataireGuestGuard],
        loadComponent: () =>
          import('./features/locataire-portal/pages/forgot-password/locataire-forgot-password').then(
            (m) => m.LocataireForgotPassword,
          ),
      },
      {
        path: '',
        canActivate: [locataireAuthGuard],
        loadComponent: () =>
          import('./features/locataire-portal/layouts/locataire-layout/locataire-layout').then(
            (m) => m.LocataireLayout,
          ),
        children: [
          { path: '', redirectTo: 'accueil', pathMatch: 'full' },
          {
            path: 'accueil',
            loadComponent: () =>
              import('./features/locataire-portal/pages/dashboard/locataire-dashboard').then(
                (m) => m.LocataireDashboard,
              ),
          },
          {
            path: 'logement',
            loadComponent: () =>
              import('./features/locataire-portal/pages/unit/locataire-unit').then((m) => m.LocataireUnit),
          },
          {
            path: 'contrats',
            loadComponent: () =>
              import('./features/locataire-portal/pages/contracts/locataire-contracts').then(
                (m) => m.LocataireContracts,
              ),
          },
          {
            path: 'contrats/:id',
            loadComponent: () =>
              import('./features/locataire-portal/pages/contract-detail/locataire-contract-detail').then(
                (m) => m.LocataireContractDetail,
              ),
          },
          {
            path: 'documents',
            loadComponent: () =>
              import('./features/locataire-portal/pages/documents/locataire-documents').then(
                (m) => m.LocataireDocuments,
              ),
          },
          {
            path: 'notifications',
            loadComponent: () =>
              import('./features/locataire-portal/pages/notifications/locataire-notifications').then(
                (m) => m.LocataireNotifications,
              ),
          },
          {
            path: 'signalements',
            loadComponent: () =>
              import('./features/locataire-portal/pages/tickets/locataire-tickets').then(
                (m) => m.LocataireTickets,
              ),
          },
          {
            path: 'signalements/:id',
            loadComponent: () =>
              import('./features/locataire-portal/pages/ticket-detail/locataire-ticket-detail').then(
                (m) => m.LocataireTicketDetail,
              ),
          },
          {
            path: 'profil',
            loadComponent: () =>
              import('./features/locataire-portal/pages/profile/locataire-profile').then(
                (m) => m.LocataireProfile,
              ),
          },
          {
            path: 'mot-de-passe',
            loadComponent: () =>
              import('./features/locataire-portal/pages/change-password/locataire-change-password').then(
                (m) => m.LocataireChangePassword,
              ),
          },
        ],
      },
    ],
  },

  // ── Erreurs ────────────────────────────────────────────────────────
  {
    path: '403',
    loadComponent: () =>
      import('./shared/pages/forbidden/forbidden.component').then((m) => m.ForbiddenComponent),
  },
  {
    path: '**',
    loadComponent: () =>
      import('./shared/pages/not-found/not-found.component').then((m) => m.NotFoundComponent),
  },
];
