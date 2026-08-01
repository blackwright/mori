'use client';

import { cn } from '@/utils/cn';
import { type Route } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { DetailsButton } from './DetailsButton';
import { MenuButton } from './MenuButton';
import { HIDE_UI_SEARCH_PARAM, NAV_SEARCH_PARAM } from './constants';
import { routes } from './routes';

export function Nav() {
  const { replace } = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const isNavOpen =
    searchParams.get(NAV_SEARCH_PARAM.key) === NAV_SEARCH_PARAM.value;

  // Hide all the UI when hideui is in the URL, so screenshots come out clean.
  const isUiHidden =
    searchParams.get(HIDE_UI_SEARCH_PARAM.key) === HIDE_UI_SEARCH_PARAM.value;

  if (isUiHidden) {
    return null;
  }

  const handleChangeIsNavOpen = (newIsNavOpen: boolean) => {
    const newSearchParams = new URLSearchParams(searchParams);

    if (newIsNavOpen) {
      newSearchParams.set(NAV_SEARCH_PARAM.key, NAV_SEARCH_PARAM.value);
    } else {
      newSearchParams.delete(NAV_SEARCH_PARAM.key);
    }

    replace(`${pathname}?${newSearchParams}` as Route);
  };

  return (
    <>
      <DetailsButton />

      <div
        className={cn(
          'absolute top-0 left-0 z-10 h-dvh w-dvw',
          isNavOpen ? 'pointer-events-auto' : 'pointer-events-none',
        )}
      >
        <header
          className={cn(
            'flex h-16 items-center justify-between gap-4 border-b border-slate-800 bg-slate-900 pr-20 pl-8',
            isNavOpen ? 'opacity-100' : 'opacity-0',
          )}
        >
          <h1>{routes.find((route) => route.path === pathname)?.title}</h1>

          <Link href="/" onClick={() => handleChangeIsNavOpen(false)}>
            About
          </Link>
        </header>

        <MenuButton className="absolute top-4 right-4" />

        <nav
          className={cn(
            'flex h-[calc(100%-4rem)] w-screen flex-grow flex-col bg-slate-900 transition-all',
            isNavOpen ? 'opacity-100' : 'opacity-0',
          )}
        >
          <ul className="grid max-w-[100vw] grid-cols-1 overflow-y-auto xl:grid-cols-2">
            {routes.map((route) => (
              <li
                key={route.path}
                className="group relative h-[200px] bg-slate-800 xl:h-[350px]"
              >
                <Link
                  href={route.path}
                  onClick={() => handleChangeIsNavOpen(false)}
                  className="relative flex size-full items-center justify-center p-4"
                >
                  {route.img && (
                    <Image
                      src={route.img}
                      alt={route.title}
                      priority
                      fill
                      sizes="(max-width: 1279px) 100vw, 50vw"
                      className="object-cover"
                    />
                  )}
                  <h2
                    className={cn(
                      'absolute top-0 left-0 flex size-full items-center justify-center rounded p-4 text-2xl text-white opacity-0 transition-all group-hover:border group-hover:border-slate-100 group-hover:bg-slate-950/75',
                      route.img ? 'group-hover:opacity-100' : 'opacity-100',
                    )}
                  >
                    {route.title}
                  </h2>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </>
  );
}
