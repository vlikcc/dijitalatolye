import { DestroyRef, Signal, inject, signal } from '@angular/core';
import { ActivatedRouteSnapshot, NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';

/**
 * Prototipte her sayfa `<main>` öğesine sınıf verir (full, page-home, page-login, page-profile …);
 * tasarım sistemi bu sınıflara göre arka planı ve yerleşimi değiştirir.
 * Burada aynı sınıf, rotanın `data.main` değerinden okunur.
 */
export function routeMainClass(fallback = ''): Signal<string> {
  return routeData<string>('main', fallback);
}

/** Sayfa, prototipteki yerleşimi (kenar sütunu dahil) kendisi kuruyorsa `data.ownLayout: true`. */
export function routeOwnLayout(): Signal<boolean> {
  return routeData<boolean>('ownLayout', false);
}

/** En derindeki etkin rotaya kadar `data[key]` değerini izler. */
function routeData<T>(key: string, fallback: T): Signal<T> {
  const router = inject(Router);
  const read = (): T => {
    let snap: ActivatedRouteSnapshot | null = router.routerState.snapshot.root;
    let v: T | undefined;
    while (snap) {
      if (snap.data?.[key] !== undefined) v = snap.data[key] as T;
      snap = snap.firstChild;
    }
    return v ?? fallback;
  };
  const value = signal(read());
  const sub = router.events
    .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
    .subscribe(() => value.set(read()));
  inject(DestroyRef).onDestroy(() => sub.unsubscribe());
  return value.asReadonly();
}
