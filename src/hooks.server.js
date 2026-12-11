import { findGameUser } from './lib/auth.server.js';

export async function handle({ event, resolve }) {
  // Authentication redirects must pass through resolve: Svelte attaches cookies there.
  // Returning a raw redirect from this hook skips that cookie finalization.
  event.locals.balaganUser = event.url.pathname.startsWith('/auth/')
    ? null
    : await findGameUser(event);
  return resolve(event);
}
