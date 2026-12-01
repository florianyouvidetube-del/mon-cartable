import crypto from 'node:crypto';
import {
  AccountKind,
  createSessionHandle,
  geolocation,
  loginCredentials,
  loginQrCode,
  loginToken,
  timetableFromIntervals,
  parseTimetable,
} from 'pawnote';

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

export async function loginPronoteCredentials({
  url,
  username,
  password,
  kind = 'student',
  deviceUUID = crypto.randomUUID(),
}) {
  const session = createSessionHandle();
  const accountKind = kind === 'parent' ? AccountKind.PARENT : AccountKind.STUDENT;

  const refresh = await loginCredentials(session, {
    url: url.trim(),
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
}

export async function loginPronoteQr({ qrData, pin, deviceUUID = crypto.randomUUID() }) {
  const session = createSessionHandle();
  let parsedQr = qrData;
  if (typeof qrData === 'string') {
    parsedQr = JSON.parse(qrData);
  }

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
}

export async function refreshPronoteTimetable({ url, username, token, kind, deviceUUID }) {
  const session = createSessionHandle();
  const refresh = await loginToken(session, {
    url,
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
