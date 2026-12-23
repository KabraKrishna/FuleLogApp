// Vercel function: GET /api/brand-search?q=... -> { data: [{ name, domain }] }
// Called only when the app's own brand list has no match. It exists to keep the Logo.dev secret key out of the browser.
// Env vars: logoDevSecretKey (sk_...), and the same Firebase config var the build uses, for the project id.
// Signed-in users only: a caller must send their Firebase ID token, checked here the way the Firebase docs describe.
const crypto = require('crypto');

const CERTS_URL = 'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
const SEARCH_URL = 'https://api.logo.dev/v2/search';
const MAX_RESULTS = 6;
const SEARCHES_PER_MINUTE = 20; // per user and per running instance: a brake on runaway clients, not a hard quota

let certs = { keys: {}, expires: 0 };
const recentSearches = new Map(); // uid -> timestamps

function getProjectId() {
  // Same split as scripts/generate-firebase-config.js: Preview never reads the production config.
  const name = process.env.VERCEL_ENV === 'production' ? 'fuelTrackerProConfig' : 'fuelTrackerDevConfig';
  try {
    return JSON.parse(process.env[name]).projectId || '';
  } catch (error) {
    return '';
  }
}

async function getCert(kid) {
  if (Date.now() >= certs.expires) {
    const response = await fetch(CERTS_URL, { signal: AbortSignal.timeout(5000) });
    if (!response.ok) throw new Error('Could not load the Google certificates');
    const maxAge = Number((/max-age=(\d+)/.exec(response.headers.get('cache-control') || '') || [])[1]) || 300;
    certs = { keys: await response.json(), expires: Date.now() + maxAge * 1000 };
  }
  return Object.hasOwn(certs.keys, kid) ? certs.keys[kid] : null;
}

// Returns the uid, or null when the token is not a valid, verified user of this Firebase project.
async function verifyUser(authorization, projectId) {
  const parts = (/^Bearer ([\w-]+\.[\w-]+\.[\w-]+)$/.exec(authorization || '') || [])[1]?.split('.');
  if (!parts) return null;
  let header, claims;
  try {
    [header, claims] = parts.slice(0, 2).map(part => JSON.parse(Buffer.from(part, 'base64url').toString('utf8')));
  } catch (error) {
    return null;
  }
  if (header?.alg !== 'RS256' || typeof header.kid !== 'string' || !claims) return null;
  const cert = await getCert(header.kid);
  if (!cert) return null;
  const signed = crypto.verify('RSA-SHA256', Buffer.from(`${parts[0]}.${parts[1]}`), cert, Buffer.from(parts[2], 'base64url'));
  if (!signed) return null;

  const now = Math.floor(Date.now() / 1000);
  const provider = claims.firebase?.sign_in_provider;
  const valid = claims.aud === projectId
    && claims.iss === `https://securetoken.google.com/${projectId}`
    && claims.exp > now
    && claims.iat <= now + 60
    && typeof claims.sub === 'string' && claims.sub
    // Same sign-in rule as firestore.rules.
    && (provider === 'google.com' || (provider === 'password' && claims.email_verified === true));
  return valid ? claims.sub : null;
}

function isOverLimit(uid) {
  const since = Date.now() - 60000;
  const times = (recentSearches.get(uid) || []).filter(time => time > since);
  if (times.length >= SEARCHES_PER_MINUTE) return true;
  if (recentSearches.size > 1000) recentSearches.clear();
  recentSearches.set(uid, [...times, Date.now()]);
  return false;
}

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
