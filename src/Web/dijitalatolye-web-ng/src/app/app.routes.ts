import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { roleGuard } from './core/guards/role.guard';

export const APP_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./layouts/public-layout/public-layout.component').then((m) => m.PublicLayoutComponent),
    children: [
      { path: '', data: { main: 'full page-home' }, loadComponent: () => import('./features/public/home/home.component').then((m) => m.HomeComponent) },
      { path: 'about', data: { main: 'full page-about' }, loadComponent: () => import('./features/public/about/about.component').then((m) => m.AboutComponent) },
      { path: 'login', data: { main: 'full page-login' }, loadComponent: () => import('./features/auth/login/login.component').then((m) => m.LoginComponent) },
      { path: 'register', data: { main: 'full page-register' }, loadComponent: () => import('./features/auth/register/register.component').then((m) => m.RegisterComponent) },
      { path: 'verify-email', data: { main: 'full' }, loadComponent: () => import('./features/auth/verify-email/verify-email.component').then((m) => m.VerifyEmailComponent) },
      { path: 'forgot-password', data: { main: 'full' }, loadComponent: () => import('./features/auth/forgot-password/forgot-password.component').then((m) => m.ForgotPasswordComponent) },
      { path: 'reset-password', data: { main: 'full' }, loadComponent: () => import('./features/auth/reset-password/reset-password.component').then((m) => m.ResetPasswordComponent) },
      { path: 'discover', data: { main: 'full page-profile' }, loadComponent: () => import('./features/public/discover/discover.component').then((m) => m.DiscoverComponent) },
      { path: 'games', data: { type: 'Game', main: 'full page-profile' }, loadComponent: () => import('./features/public/catalog/catalog.component').then((m) => m.CatalogComponent) },
      { path: 'digital', data: { type: 'DigitalContent', main: 'full page-profile' }, loadComponent: () => import('./features/public/catalog/catalog.component').then((m) => m.CatalogComponent) },
      { path: 'ebooks', data: { type: 'EBook', main: 'full page-profile' }, loadComponent: () => import('./features/public/catalog/catalog.component').then((m) => m.CatalogComponent) },
      { path: 'category/:subject', data: { main: 'full page-profile' }, loadComponent: () => import('./features/public/category/category.component').then((m) => m.CategoryComponent) },
      { path: 'contents/:slug', data: { main: 'full page-profile' }, loadComponent: () => import('./features/public/content-detail/content-detail.component').then((m) => m.ContentDetailComponent) },
      {
        path: 'account/delete',
        canActivate: [authGuard],
        loadComponent: () => import('./features/account/account-delete/account-delete.component').then((m) => m.AccountDeleteComponent),
      },
      { path: 'play/:slug', loadComponent: () => import('./features/public/play/play.component').then((m) => m.PlayComponent) },
      { path: 'kvkk', loadComponent: () => import('./features/public/kvkk/kvkk.component').then((m) => m.KvkkComponent) },
      { path: 'developers', data: { main: 'full page-profile' }, loadComponent: () => import('./features/public/info/info-pages.component').then((m) => m.DevelopersComponent) },
      { path: 'contact', loadComponent: () => import('./features/public/info/info-pages.component').then((m) => m.ContactComponent) },
      { path: 'terms', loadComponent: () => import('./features/public/legal/legal-pages.component').then((m) => m.TermsComponent) },
      { path: 'cookie-policy', loadComponent: () => import('./features/public/legal/legal-pages.component').then((m) => m.CookiePolicyComponent) },
      { path: 'agreements/:id', loadComponent: () => import('./features/public/legal/legal-pages.component').then((m) => m.AgreementComponent) },
    ],
  },

  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./layouts/app-layout/app-layout.component').then((m) => m.AppLayoutComponent),
    children: [
      { path: 'teacher', pathMatch: 'full', redirectTo: 'teacher/dashboard' },
      {
        path: 'collections',
        loadComponent: () => import('./features/public/collections/collections.component').then((m) => m.CollectionsComponent),
      },
      {
        path: 'favorites',
        data: { ownLayout: true },
        loadComponent: () => import('./features/account/favorites/favorites.component').then((m) => m.FavoritesComponent),
      },
      {
        path: 'teacher/dashboard',
        canActivate: [roleGuard(['Teacher', 'Editor', 'Admin', 'SuperAdmin'])],
        loadComponent: () => import('./features/teacher/dashboard/teacher-dashboard.component').then((m) => m.TeacherDashboardComponent),
      },
      {
        path: 'teacher/contents',
        data: { ownLayout: true },
        canActivate: [roleGuard(['Teacher', 'Editor', 'Admin', 'SuperAdmin'])],
        loadComponent: () => import('./features/teacher/my-contents/my-contents.component').then((m) => m.MyContentsComponent),
      },
      {
        path: 'teacher/contents/wizard',
        redirectTo: 'teacher/contents/new',
        pathMatch: 'full',
      },
      {
        path: 'teacher/contents/new',
        data: { ownLayout: true },
        canActivate: [roleGuard(['Teacher', 'Editor', 'Admin', 'SuperAdmin'])],
        loadComponent: () => import('./features/teacher/upload/upload.component').then((m) => m.UploadComponent),
      },
      {
        path: 'teacher/contents/:id/edit',
        canActivate: [roleGuard(['Teacher', 'Editor', 'Admin', 'SuperAdmin'])],
        loadComponent: () => import('./features/teacher/content-edit/content-edit.component').then((m) => m.ContentEditComponent),
      },
      {
        path: 'teacher/contents/:id',
        canActivate: [roleGuard(['Teacher', 'Editor', 'Admin', 'SuperAdmin'])],
        loadComponent: () => import('./features/teacher/content-detail/teacher-content-detail.component').then((m) => m.TeacherContentDetailComponent),
      },
      {
        path: 'teacher/studio',
        canActivate: [roleGuard(['Teacher', 'Editor', 'Admin', 'SuperAdmin'])],
        loadComponent: () => import('./features/teacher/studio/studio-list.component').then((m) => m.StudioListComponent),
      },
      {
        path: 'teacher/studio/:id',
        canActivate: [roleGuard(['Teacher', 'Editor', 'Admin', 'SuperAdmin'])],
        loadComponent: () => import('./features/teacher/studio/studio-session.component').then((m) => m.StudioSessionComponent),
      },
      {
        path: 'teacher/collections',
        redirectTo: '/collections',
        pathMatch: 'full',
      },
      {
        path: 'teacher/profile',
        data: { ownLayout: true },
        canActivate: [roleGuard(['Teacher', 'Editor', 'Admin', 'SuperAdmin'])],
        loadComponent: () => import('./features/teacher/profile/profile.component').then((m) => m.ProfileComponent),
      },
      {
        path: 'teacher/assignments',
        pathMatch: 'full',
        canActivate: [roleGuard(['Teacher', 'Editor', 'Admin', 'SuperAdmin'])],
        loadComponent: () => import('./features/teacher/assignments/assignments.component').then((m) => m.TeacherAssignmentsComponent),
      },
      {
        path: 'teacher/classes',
        pathMatch: 'full',
        canActivate: [roleGuard(['Teacher', 'Editor', 'Admin', 'SuperAdmin'])],
        loadComponent: () => import('./features/teacher/classes/classes.component').then((m) => m.TeacherClassesComponent),
      },
      {
        path: 'teacher/classes/:id',
        canActivate: [roleGuard(['Teacher', 'Editor', 'Admin', 'SuperAdmin'])],
        loadComponent: () => import('./features/teacher/classes/class-detail.component').then((m) => m.TeacherClassDetailComponent),
      },
      {
        path: 'teacher/assignments/:id',
        canActivate: [roleGuard(['Teacher', 'Editor', 'Admin', 'SuperAdmin'])],
        loadComponent: () => import('./features/teacher/assignments/assignment-detail.component').then((m) => m.TeacherAssignmentDetailComponent),
      },
      {
        path: 'editor',
        canActivate: [roleGuard(['Editor', 'Admin', 'SuperAdmin'])],
        loadComponent: () => import('./features/editor/dashboard/editor-dashboard.component').then((m) => m.EditorDashboardComponent),
      },
      {
        path: 'editor/queue',
        data: { ownLayout: true },
        canActivate: [roleGuard(['Editor', 'Admin', 'SuperAdmin'])],
        loadComponent: () => import('./features/editor/queue/editor-queue.component').then((m) => m.EditorQueueComponent),
      },
      {
        path: 'editor/review/:id',
        data: { ownLayout: true },
        canActivate: [roleGuard(['Editor', 'Admin', 'SuperAdmin'])],
        loadComponent: () => import('./features/editor/review/editor-review.component').then((m) => m.EditorReviewComponent),
      },
      {
        path: 'editor/history',
        canActivate: [roleGuard(['Editor', 'Admin', 'SuperAdmin'])],
        loadComponent: () => import('./features/editor/history/editor-history.component').then((m) => m.EditorHistoryComponent),
      },
      {
        path: 'notifications',
        loadComponent: () => import('./features/notifications/notifications.component').then((m) => m.NotificationsComponent),
      },
      {
        path: 'progress',
        loadComponent: () => import('./features/student/progress/progress.component').then((m) => m.ProgressComponent),
      },
      {
        path: 'assignments',
        loadComponent: () => import('./features/student/assignments/assignments.component').then((m) => m.StudentAssignmentsComponent),
      },
      {
        path: 'admin',
        canActivate: [roleGuard(['Admin', 'SuperAdmin'])],
        loadComponent: () => import('./features/admin/dashboard/admin-dashboard.component').then((m) => m.AdminDashboardComponent),
      },
      {
        path: 'admin/contents',
        canActivate: [roleGuard(['Admin', 'SuperAdmin'])],
        loadComponent: () => import('./features/admin/contents/admin-contents.component').then((m) => m.AdminContentsComponent),
      },
      {
        path: 'admin/users',
        canActivate: [roleGuard(['Admin', 'SuperAdmin'])],
        loadComponent: () => import('./features/admin/users/admin-users.component').then((m) => m.AdminUsersComponent),
      },
      {
        path: 'admin/catalog',
        canActivate: [roleGuard(['Admin', 'SuperAdmin'])],
        loadComponent: () => import('./features/admin/catalog/admin-catalog.component').then((m) => m.AdminCatalogComponent),
      },
      {
        path: 'admin/audit',
        canActivate: [roleGuard(['Admin', 'SuperAdmin'])],
        loadComponent: () => import('./features/admin/audit/admin-audit.component').then((m) => m.AdminAuditComponent),
      },
      {
        path: 'admin/ai',
        canActivate: [roleGuard(['Admin', 'SuperAdmin'])],
        loadComponent: () => import('./features/admin/ai-config/admin-ai-config.component').then((m) => m.AdminAiConfigComponent),
      },
      {
        path: 'admin/reports',
        canActivate: [roleGuard(['Admin', 'SuperAdmin'])],
        loadComponent: () => import('./features/admin/reports/admin-reports.component').then((m) => m.AdminReportsComponent),
      },
    ],
  },

  { path: '**', loadComponent: () => import('./features/not-found/not-found.component').then((m) => m.NotFoundComponent) },
];
