import { Routes } from '@angular/router';
import { ROUTE_TITLES } from './core/site-content';
import { staffGuard } from './core/supabase/staff-guard';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: ROUTE_TITLES.home,
    loadComponent: () => import('./pages/home/home'),
  },
  {
    path: 'services',
    title: ROUTE_TITLES.services,
    loadComponent: () => import('./pages/services/services'),
  },
  {
    path: 'booking',
    title: ROUTE_TITLES.booking,
    loadComponent: () => import('./pages/booking/booking'),
  },
  {
    path: 'bikes',
    title: ROUTE_TITLES.bikes,
    loadComponent: () => import('./pages/bikes/bikes'),
  },
  {
    path: 'visit',
    title: ROUTE_TITLES.visit,
    loadComponent: () => import('./pages/visit/visit'),
  },
  // Backend (Supabase) pages. In demo mode they explain that nothing is connected.
  {
    path: 'track/:token',
    title: 'Track your repair · Spokehouse',
    loadComponent: () => import('./pages/track/track'),
  },
  {
    path: 'staff/sign-in',
    title: 'Staff sign-in · Spokehouse',
    loadComponent: () => import('./pages/staff/sign-in'),
  },
  {
    path: 'staff',
    title: 'Workshop · Spokehouse',
    canMatch: [staffGuard],
    loadComponent: () => import('./pages/staff/staff'),
  },
  {
    path: '**',
    title: ROUTE_TITLES.notFound,
    loadComponent: () => import('./pages/not-found/not-found'),
  },
];
