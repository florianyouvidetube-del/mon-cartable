async function postJson(url, body) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Erreur réseau (${res.status})`);
  }
  return data;
}

export function apiEcoleDirecteLogin({ identifiant, motdepasse, fa }) {
  return postJson('/api/ecoledirecte/login', { identifiant, motdepasse, fa });
}

export function apiEcoleDirecteQcm({ identifiant, motdepasse, token, choiceRaw, gtk, cookie }) {
  return postJson('/api/ecoledirecte/qcm', { identifiant, motdepasse, token, choiceRaw, gtk, cookie });
}

export function apiEcoleDirecteTimetable({ token, studentId }) {
  return postJson('/api/ecoledirecte/timetable', { token, studentId });
}

export function apiPronoteLogin({ url, username, password, kind }) {
  return postJson('/api/pronote/login', { url, username, password, kind });
}

export function apiPronoteQr({ qrData, pin }) {
  return postJson('/api/pronote/qr', { qrData, pin });
}

export function apiPronoteRefresh(auth) {
  return postJson('/api/pronote/refresh', auth);
}

export async function apiSearchPronoteSchools({ q, lat, lon }) {
  const params = new URLSearchParams();
  if (q) params.set('q', q);
  if (typeof lat === 'number' && typeof lon === 'number') {
    params.set('lat', String(lat));
    params.set('lon', String(lon));
  }
  const res = await fetch(`/api/pronote/schools?${params.toString()}`);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Erreur lors de la recherche d’établissement.');
  }
  return data.schools || [];
}
