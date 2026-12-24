// Vercel function: GET /api/brand-search?q=... -> { data: [{ name, domain }] }
// Called only when the app's own brand list has no match. It exists to keep the Logo.dev secret key out of the browser.
// Env vars: logoDevSecretKey (sk_...), and the same Firebase config var the build uses, for the project id.
// Signed-in users only: a caller must send their Firebase ID token, checked in _auth.js.
const { getProjectId, verifyUser, createRateLimit } = require('./_auth');

const SEARCH_URL = 'https://api.logo.dev/v2/search';
const MAX_RESULTS = 6;
const isOverLimit = createRateLimit(20);

module.exports = async (req, res) => {
  const send = (status, body) => {
    res.statusCode = status;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'private, no-store');
    res.end(JSON.stringify(body));
  };
  if (req.method !== 'GET') return send(405, { error: 'method_not_allowed' });

  const secret = (process.env.logoDevSecretKey || '').trim();
  const projectId = getProjectId();
  // Names the variable to fix, never its value.
  const problem = !secret ? 'logoDevSecretKey is not set for this environment, or was added after this deployment'
    : !secret.startsWith('sk_') ? 'logoDevSecretKey is not a secret key (it must start with sk_)'
    : !projectId ? 'the Firebase config variable is missing or not valid JSON' : '';
  if (problem) {
    console.error(`[brand-search] ${problem}.`);
    return send(503, { error: 'not_configured', reason: problem });
  }

  try {
    const uid = await verifyUser(req.headers.authorization, projectId);
    if (!uid) return send(401, { error: 'sign_in_required' });

    const query = (new URL(req.url, 'http://localhost').searchParams.get('q') || '').replace(/\s+/g, ' ').trim();
    if (query.length < 3 || query.length > 60) return send(400, { error: 'bad_query' });
    if (isOverLimit(uid)) return send(429, { error: 'too_many_searches' });

    const params = new URLSearchParams({ q: query, method: 'typeahead', limit: String(MAX_RESULTS) });
    const response = await fetch(`${SEARCH_URL}?${params}`, { headers: { Authorization: `Bearer ${secret}` }, signal: AbortSignal.timeout(6000) });
    if (!response.ok) {
      console.error(`[brand-search] Logo.dev answered ${response.status}.`);
      return send(502, { error: 'search_unavailable' });
    }
    const { data } = await response.json();
    return send(200, { data: (Array.isArray(data) ? data : []).slice(0, MAX_RESULTS).map(({ name, domain }) => ({ name, domain })) });
  } catch (error) {
    console.error('[brand-search]', error.message);
    return send(502, { error: 'search_unavailable' });
  }
};
