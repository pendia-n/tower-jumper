import { authRoute, findGameUser } from './lib/auth.server.js';

export async function handle({ event, resolve }) {
  const auth = await authRoute(event);
  if (auth) return auth;
  event.locals.balaganUser = await findGameUser(event);
  return resolve(event);
}
