// Shared by the functions in this folder. Files starting with "_" are not deployed as functions.
// Checks the caller's Firebase ID token the way the Firebase docs describe, without dependencies.
const crypto = require('crypto');

const CERTS_URL = 'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

let certs = { keys: {}, expires: 0 };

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

// Per user and per running instance: a brake on runaway clients, not a hard quota.
function createRateLimit(maxPerMinute) {
  const recent = new Map(); // uid -> timestamps
  return uid => {
    const since = Date.now() - 60000;
    const times = (recent.get(uid) || []).filter(time => time > since);
    if (times.length >= maxPerMinute) return true;
    if (recent.size > 1000) recent.clear();
    recent.set(uid, [...times, Date.now()]);
    return false;
  };
}

module.exports = { getProjectId, verifyUser, createRateLimit };
