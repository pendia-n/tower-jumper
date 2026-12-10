export function load({ locals }) {
	return { user: locals.balaganUser ? { username: locals.balaganUser.username } : null };
}
