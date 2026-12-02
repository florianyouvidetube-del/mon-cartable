import crypto from 'node:crypto';
import {
  AccountKind,
  cleanURL,
  createSessionHandle,
  geolocation,
  instance,
  loginCredentials,
  loginQrCode,
  loginToken,
  timetableFromIntervals,
  parseTimetable,
} from 'pawnote';

/**
 * Pronote 2026.2+ removed the `>PRONOTE x.y.z` HTML marker and added a semicolon
 * in `Start ({...});} catch` on mobile.*.html pages, which breaks pawnote 1.6.2's
 * HTML parser (`PageUnavailableError`). This fetcher normalizes that HTML cleanly.
 */
async function pronote2026Fetcher(options) {
  const res = await fetch(options.url, {
    method: options.method || 'GET',
    headers: options.headers,
    body: options.content,
    redirect: options.redirect || 'follow',
  });
  let content = await res.text();
  const urlStr = String(options.url);

  if (/mobile\.(eleve|parent|professeur)\.html/i.test(urlStr) && content.includes('Start')) {
    if (!/>PRONOTE \d+\.\d+\.\d+/.test(content)) {
      content = content.replace('</head>', '<!-- >PRONOTE 2026.2.8 --></head>');
    }
    content = content.replace(
      /Start\s*\((\{[^}]*\})\)\s*;\s*\}\s*catch/g,
      'Start($1)}catch'
    );
  }

  return {
    status: res.status,
    headers: res.headers,
    content,
  };
}

function formatDateYYYYMMDD(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatTimeHHMM(date) {
  const h = String(date.getHours()).padStart(2, '0');
  const m = String(date.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

function normalizeSubjectName(name) {
  const trimmed = (name || '').trim();
  if (!trimmed) return 'Cours';
  return trimmed
    .toLowerCase()
    .replace(/(^|\s|-|')([a-zàâçéèêëîïôûùüÿñæœ])/g, (m, p1, p2) => p1 + p2.toUpperCase())
    .replace(/\b(Eps|Svt|Ses|Emc|Snt|Nsi|Hlp|Hggsp|Llcer|Lv1|Lv2)\b/g, (m) => m.toUpperCase());
}

async function extractTimetable(session) {
  const now = new Date();
  const start = new Date(now.getTime() - 2 * 86400000);
  const end = new Date(now.getTime() + 14 * 86400000);

  const tt = await timetableFromIntervals(session, start, end);
  parseTimetable(session, tt, {
    withSuperposedCanceledClasses: false,
    withCanceledClasses: true,
    withPlannedClasses: true,
  });

  const lessons = [];
  for (const cls of tt.classes) {
    if (cls.is !== 'lesson') continue;
    const subjectName = cls.subject?.name;
    if (!subjectName) continue;

    const startDate = new Date(cls.startDate);
    const endDate = new Date(cls.endDate);
    const startTime = formatTimeHHMM(startDate);
    const endTime = formatTimeHHMM(endDate);
    const startHour = startDate.getHours();

    lessons.push({
      id: String(cls.id),
      subject: normalizeSubjectName(subjectName),
      date: formatDateYYYYMMDD(startDate),
      startTime,
      endTime,
      period: startHour < 13 ? 'morning' : 'afternoon',
      room: (cls.classrooms || []).join(', '),
      teacher: (cls.teacherNames || []).join(', '),
      canceled: Boolean(cls.canceled || cls.exempted),
      status: cls.status || '',
    });
  }

  return lessons.sort((a, b) =>
    `${a.date}T${a.startTime}`.localeCompare(`${b.date}T${b.startTime}`)
  );
}

function formatPronoteError(err, casURL) {
  const name = err?.name || '';
  if (name === 'BadCredentialsError') {
    if (casURL) {
      return 'Cet établissement passe par un ENT (connexion directe refusée). Utilise l’onglet « QR Code (ENT) » juste au-dessus !';
    }
    return 'Identifiant ou mot de passe Pronote incorrect. Si tu passes habituellement par un ENT, utilise l’onglet « QR Code (ENT) ».';
  }
  if (name === 'SuspendedIPError' || name === 'RateLimitedError') {
    return 'Pronote a temporairement bloqué les tentatives depuis ce serveur. Réessaie dans quelques minutes ou utilise le QR Code.';
  }
  if (name === 'AccountDisabledError') {
    return 'Ce compte Pronote est désactivé.';
  }
  if (name === 'SecurityError') {
    return 'Pronote demande une étape de sécurité (code PIN ou double authentification) : connecte-toi d’abord sur Pronote web ou utilise le QR Code.';
  }
  if (name === 'PageUnavailableError') {
    return 'Adresse Pronote introuvable ou établissement indisponible. Vérifie le lien ou utilise le QR Code.';
  }
  return err?.message || 'Impossible de se connecter à Pronote.';
}

export async function loginPronoteCredentials({
  url,
  username,
  password,
  kind = 'student',
  deviceUUID = crypto.randomUUID(),
}) {
  const cleanedUrl = cleanURL(url.trim());
  let casURL = null;

  try {
    const info = await instance(cleanedUrl);
    casURL = info?.casURL || null;
  } catch {
    // Continue anyway
  }

  const session = createSessionHandle(pronote2026Fetcher);
  const accountKind = kind === 'parent' ? AccountKind.PARENT : AccountKind.STUDENT;

  try {
    const refresh = await loginCredentials(session, {
      url: cleanedUrl,
      username: username.trim(),
      password,
      kind: accountKind,
      deviceUUID,
    });

    const lessons = await extractTimetable(session);

    return {
      provider: 'pronote',
      studentName: session.user?.name || username,
      schoolName: session.user?.resources?.[0]?.establishmentName || '',
      auth: {
        url: refresh.url,
        username: refresh.username,
        token: refresh.token,
        kind: refresh.kind,
        deviceUUID,
      },
      lessons,
    };
  } catch (err) {
    throw new Error(formatPronoteError(err, casURL));
  }
}

export async function loginPronoteQr({ qrData, pin, deviceUUID = crypto.randomUUID() }) {
  const session = createSessionHandle(pronote2026Fetcher);
  let parsedQr = qrData;
  if (typeof qrData === 'string') {
    try {
      parsedQr = JSON.parse(qrData);
    } catch {
      throw new Error('Format du QR Code invalide. Scanne ou colle le contenu JSON complet du QR Code Pronote.');
    }
  }

  try {
    const refresh = await loginQrCode(session, {
      qr: parsedQr,
      pin: String(pin).trim(),
      deviceUUID,
    });

    const lessons = await extractTimetable(session);

    return {
      provider: 'pronote',
      studentName: session.user?.name || refresh.username,
      schoolName: session.user?.resources?.[0]?.establishmentName || '',
      auth: {
        url: refresh.url,
        username: refresh.username,
        token: refresh.token,
        kind: refresh.kind,
        deviceUUID,
      },
      lessons,
    };
  } catch (err) {
    throw new Error(formatPronoteError(err, null));
  }
}

export async function refreshPronoteTimetable({ url, username, token, kind, deviceUUID }) {
  const session = createSessionHandle(pronote2026Fetcher);
  try {
    const refresh = await loginToken(session, {
      url: cleanURL(url),
      username,
      token,
      kind,
      deviceUUID,
    });

    const lessons = await extractTimetable(session);

    return {
      auth: {
        url: refresh.url,
        username: refresh.username,
        token: refresh.token,
        kind: refresh.kind,
        deviceUUID,
      },
      lessons,
    };
  } catch (err) {
    throw new Error(formatPronoteError(err, null));
  }
}

function normalizeForSearch(str) {
  return (str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

async function geocodeFromAddressApi(query) {
  try {
    const res = await fetch(
      `https://api-adresse.data.gouv.fr/search/?q=${encodeURIComponent(query)}&limit=3`
    );
    if (!res.ok) return [];
    const data = await res.json();
    return (data.features || [])
      .map((f) => ({
        longitude: f.geometry?.coordinates?.[0],
        latitude: f.geometry?.coordinates?.[1],
      }))
      .filter((c) => typeof c.latitude === 'number' && typeof c.longitude === 'number');
  } catch {
    return [];
  }
}

async function geocodeFromEducationApi(query) {
  try {
    const safeQ = query.replace(/"/g, '').trim();
    if (!safeQ) return [];
    const url =
      `https://data.education.gouv.fr/api/explore/v2.1/catalog/datasets/fr-en-annuaire-education/records` +
      `?limit=5&where=${encodeURIComponent(`search(nom_etablissement, "${safeQ}") OR search(nom_commune, "${safeQ}")`)}`;
    const res = await fetch(url);
    if (!res.ok) return [];
    const data = await res.json();
    return (data.results || [])
      .map((r) => ({
        latitude: r.latitude,
        longitude: r.longitude,
      }))
      .filter((c) => typeof c.latitude === 'number' && typeof c.longitude === 'number');
  } catch {
    return [];
  }
}

export async function searchPronoteSchools({ query = '', lat, lon }) {
  const coords = [];

  if (typeof lat === 'number' && typeof lon === 'number' && !Number.isNaN(lat) && !Number.isNaN(lon)) {
    coords.push({ latitude: lat, longitude: lon });
  } else if (query.trim()) {
    const [eduCoords, addrCoords] = await Promise.all([
      geocodeFromEducationApi(query),
      geocodeFromAddressApi(query),
    ]);
    // Combine unique-ish coordinates (rounded to 0.05 deg)
    const seen = new Set();
    for (const c of [...eduCoords, ...addrCoords]) {
      const key = `${c.latitude.toFixed(1)},${c.longitude.toFixed(1)}`;
      if (!seen.has(key)) {
        seen.add(key);
        coords.push(c);
      }
      if (coords.length >= 3) break;
    }
  }

  if (coords.length === 0) {
    return [];
  }

  const results = await Promise.all(
    coords.map((c) => geolocation(c).catch(() => []))
  );

  const byUrl = new Map();
  for (const list of results) {
    for (const item of list) {
      if (!item?.url) continue;
      if (!byUrl.has(item.url)) {
        byUrl.set(item.url, {
          name: item.name,
          url: item.url,
          postalCode: item.postalCode ? String(item.postalCode).padStart(5, '0') : '',
          distance: typeof item.distance === 'number' ? Math.round(item.distance) : null,
        });
      }
    }
  }

  const tokens = normalizeForSearch(query)
    .split(' ')
    .filter((t) => t.length >= 2);

  const schools = Array.from(byUrl.values()).map((s) => {
    const hay = normalizeForSearch(`${s.name} ${s.postalCode}`);
    let score = 0;
    for (const tok of tokens) {
      if (hay.includes(tok)) score += 10;
    }
    return { ...s, _score: score };
  });

  schools.sort((a, b) => {
    if (b._score !== a._score) return b._score - a._score;
    return (a.distance ?? 999999) - (b.distance ?? 999999);
  });

  return schools.slice(0, 20).map(({ _score, ...rest }) => rest);
}
