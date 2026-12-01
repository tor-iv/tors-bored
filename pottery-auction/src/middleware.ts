import { NextRequest, NextResponse } from 'next/server';

const VALID_THEMES = ['garden', 'receipt', 'y2k'] as const;
type Theme = typeof VALID_THEMES[number];

// Bump when the default look changes so visitors who never picked a theme
// (their cookie was set automatically) move to the new default.
const THEME_VERSION = '2';
const YEAR = 60 * 60 * 24 * 365;

export function middleware(request: NextRequest) {
  // Redirect /gallery → /browse
  if (request.nextUrl.pathname === '/gallery') {
    const browseUrl = request.nextUrl.clone();
    browseUrl.pathname = '/browse';
    return NextResponse.redirect(browseUrl, { status: 301 });
  }

  // Default to the "garden" look; honor a valid theme cookie written under the
  // current version so receipt / Y2K stay reachable via the theme toggle.
  const cookieTheme = request.cookies.get('theme')?.value as Theme | undefined;
  const current = request.cookies.get('theme_v')?.value === THEME_VERSION;
  const isValidTheme = current && cookieTheme && (VALID_THEMES as readonly string[]).includes(cookieTheme);

  const theme: Theme = isValidTheme ? cookieTheme : 'garden';

  // Server components read the cookie directly, so rewrite it on the request too.
  request.cookies.set('theme', theme);
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-theme', theme);

  const response = NextResponse.next({
    request: { headers: requestHeaders },
  });

  if (!isValidTheme) {
    response.cookies.set('theme', theme, { path: '/', maxAge: YEAR, sameSite: 'lax' });
    response.cookies.set('theme_v', THEME_VERSION, { path: '/', maxAge: YEAR, sameSite: 'lax' });
  }

  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|api/).*)'],
};
