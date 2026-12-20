
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    let path = url.pathname;

    // ---- PS3 Resigner API (legacy /api/ps3/* also forwarded) ----
    if (path.startsWith('/api/ps3-resigner/') || path.startsWith('/api/ps3/')) {
      return env.PS3_RESIGNER.fetch(request);
    }

    // Normalize trailing slashes (but keep root as "/")
    if (path.length > 1 && path.endsWith('/')) {
      path = path.slice(0, -1);
    }

    // ---- Permanent redirects: old URLs -> new canonical clean URLs ----
    const redirects = {
      '/ps3-converter': '/ps3-resigner',
      '/ps3-converter.html': '/ps3-resigner',
      '/ps3-converter.js': '/ps3-resigner.js',
      '/nostalgic-seeds': '/mcpe-worlds',
      '/nostalgic-seeds/minecraft-pe-seeds': '/mcpe-worlds/mcpe-seeds',
      '/old-minecraft-worlds': '/java-edition-worlds',
      '/old-minecraft-worlds/trailers': '/java-edition-worlds/trailers',
      '/old-minecraft-worlds/mcpe-worlds': '/mcpe-worlds/mcpe-worlds',
      '/java-edition-worlds/mcpe-worlds': '/mcpe-worlds/mcpe-worlds',

      // Legacy Squarespace URLs
      '/mini-game-maps/2016-mini-game-lobby': '/mini-game-maps/lobbies',
      '/mini-game-maps/2017-mini-game-lobby': '/mini-game-maps/lobbies',
      '/tutorial-worlds/tu19-nether': '/tutorial-worlds',
      '/tutorial-worlds/tu46-nether': '/tutorial-worlds',
      '/tutorial-worlds/tu31-nether': '/tutorial-worlds',
      '/tutorial-worlds/tu7-nether': '/tutorial-worlds',
      '/tutorial-worlds/tu5-nether': '/tutorial-worlds',
      '/tutorial-worlds/tu12-nether': '/tutorial-worlds',
      '/tutorial-worlds/tu9-nether': '/tutorial-worlds',
      '/updates/legacy-console-mini-game-maps': '/updates',
      '/updates/2024': '/updates',
      '/updates/april2024': '/updates',
      '/updates/a-fresh-coat-of-paint': '/updates',
      '/all-downloads': '/',
      '/livestream-worlds': '/',
    };

    if (redirects[path]) {
      return Response.redirect(url.origin + redirects[path] + url.search, 301);
    }

    // ---- Clean URL -> actual file ----
    const pageMap = {
      '/tutorial-worlds': '/tutorial-worlds.html',
      '/mini-game-maps': '/mini-game-hub.html',
      '/java-edition-worlds': '/java-edition-worlds-hub.html',
      '/mcpe-worlds': '/pe-worlds-hub.html',
      '/updates': '/updates.html',
      '/credits': '/credits.html',
      '/about': '/about.html',
      '/privacy': '/privacy.html',
      '/mini-game-maps/lobbies': '/mini-game-lobbies-list.html',
      '/java-edition-worlds/trailers': '/minecraft-trailers-list.html',
      '/java-edition-worlds/seeds': '/minecraft-seeds-list.html',
      '/java-edition-worlds/community-worlds': '/community-worlds-list.html',
      '/mcpe-worlds/mcpe-worlds': '/mcpe-worlds-list.html',
      '/mcpe-worlds/mcpe-seeds': '/pe-seeds-list.html',
      '/ps3-resigner': '/ps3-resigner.html',
    };

    if (pageMap[path]) {
      return env.ASSETS.fetch(new URL(pageMap[path], url.origin));
    }

    // ---- /tutorial-worlds/{slug} -> map.html ----
    let m = path.match(/^\/tutorial-worlds\/([a-z0-9-]+)$/i);

    if (m) {
      return env.ASSETS.fetch(new URL('/map.html', url.origin));
    }

    // ---- /mini-game-maps/{battle|tumble|glide} ----
    m = path.match(/^\/mini-game-maps\/(battle|tumble|glide)$/i);

    if (m) {
      return env.ASSETS.fetch(new URL('/mini-game-list.html', url.origin));
    }

    // Normal static asset handling / 404
    return env.ASSETS.fetch(request);
  }
};
