import crypto from 'node:crypto';
import forge from 'node-forge';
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

function aesEncrypt(text, keyBuf, ivBuf) {
  const key = forge.md.md5.create().update(keyBuf.bytes()).digest();
  const iv = ivBuf.length()
    ? forge.md.md5.create().update(ivBuf.bytes()).digest()
    : forge.util.createBuffer().fillWithByte(0, 16);
  const cipher = forge.cipher.createCipher('AES-CBC', key);
  cipher.start({ iv });
  cipher.update(forge.util.createBuffer(forge.util.encodeUtf8(text)));
  cipher.finish();
  return cipher.output.toHex();
}

function decryptQrField(hexStr, pin) {
  const key = forge.md.md5.create().update(String(pin)).digest();
  const iv = forge.util.createBuffer().fillWithByte(0, 16);
  const decipher = forge.cipher.createDecipher('AES-CBC', key);
  decipher.start({ iv });
  decipher.update(forge.util.createBuffer(forge.util.binary.hex.decode(hexStr)));
  const ok = decipher.finish();
  if (!ok) throw new Error('PIN_INVALID');
  return forge.util.decodeUtf8(decipher.output.bytes());
}

function addDummyAlea(str) {
  let out = '';
  for (let i = 0; i < str.length; i++) {
    out += str[i] + '0';
  }
  return out;
}

/**
 * Pronote 2026.2+ introduced two breaking changes vs pawnote 1.6.2:
 * 1. `Start ({...});} catch` (extra semicolon before `} catch`) on mobile.*.html.
 * 2. Direct challenge encryption: server sends plaintext challenge in `Identification`
 *    and expects `AES(challenge)` directly (no decrypt + enleverAlea step).
 *
 * This custom fetcher normalizes both so loginCredentials, loginQrCode, and loginToken
 * all work natively on Pronote 2026.2+ (as well as older Pronote versions).
 */
function createPronote2026Fetcher({ username, secret }) {
  let currentUsername = username;
  let currentSecret = secret;
  let aesIV = null;
  let is2026OrNewer = false;

  return async function pronote2026Fetcher(options) {
    const urlStr = String(options.url);

    // Capture aesIV sent by pawnote in FonctionParametres
    if (options.content && urlStr.includes('appelfonction')) {
      try {
        const reqJson = JSON.parse(options.content);
        if (reqJson.id === 'FonctionParametres' && reqJson.dataSec?.data?.Uuid) {
          aesIV = forge.util.decode64(reqJson.dataSec.data.Uuid);
        }
      } catch {
        // ignore non-JSON
      }
    }

    const res = await fetch(options.url, {
      method: options.method || 'GET',
      headers: options.headers,
      body: options.content,
      redirect: options.redirect || 'follow',
    });
    let content = await res.text();

    if (/mobile\.(eleve|parent|professeur)\.html/i.test(urlStr) && content.includes('Start')) {
      const verMatch = content.match(/>PRONOTE (\d+)\.(\d+)\.(\d+)/);
      if (verMatch) {
        is2026OrNewer = Number(verMatch[1]) >= 2026;
      } else {
        is2026OrNewer = true;
        content = content.replace('</head>', '<!-- >PRONOTE 2026.2.8 --></head>');
      }
      content = content.replace(
        /Start\s*\((\{[^}]*\})\)\s*;\s*\}\s*catch/g,
        'Start($1)}catch'
      );
    }

    if (is2026OrNewer && aesIV && urlStr.includes('appelfonction')) {
      try {
        const respJson = JSON.parse(content);
        const d = respJson.dataSec?.data;

        // Track updated login/token if pawnote chains into loginToken automatically
        if (respJson.id === 'Identification' && d?.login) {
          currentUsername = d.login;
        }
        if (respJson.id === 'Authentification' && d?.jetonConnexionAppliMobile) {
          currentSecret = d.jetonConnexionAppliMobile;
        }

        // Adapt Pronote 2026.2+ direct challenge to pawnote 1.6.2 decrypt-then-encrypt flow
        if (respJson.id === 'Identification' && d?.challenge) {
          const u = d.modeCompLog === 1 ? currentUsername.toLowerCase() : currentUsername;
          const p = d.modeCompMdp === 1 ? currentSecret.toLowerCase() : currentSecret;
          const hash = forge.md.sha256
            .create()
            .update(d.alea ?? '')
            .update(forge.util.encodeUtf8(p))
            .digest()
            .toHex()
            .toUpperCase();
          const keyBuf = forge.util.createBuffer(u + hash);
          const ivBuf = forge.util.createBuffer(aesIV);
          d.challenge = aesEncrypt(addDummyAlea(d.challenge), keyBuf, ivBuf);
          content = JSON.stringify(respJson);
        }
      } catch {
        // ignore non-JSON
      }
    }

    return {
      status: res.status,
      headers: res.headers,
      content,
    };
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

function formatPronoteError(err, casURL, isQr = false) {
  const name = err?.name || '';
  if (err?.message === 'PIN_INVALID') {
    return 'Code PIN incorrect pour ce QR Code. Vérifie les 4 chiffres saisis sur Pronote.';
  }
  if (name === 'BadCredentialsError') {
    if (isQr) {
      return 'Code PIN incorrect ou QR Code expiré (un QR Code Pronote n’est valable que 10 minutes — génère-en un nouveau sur Pronote web).';
    }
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
  const cleanUser = username.trim();
  let casURL = null;

  try {
    const info = await instance(cleanedUrl);
    casURL = info?.casURL || null;
  } catch {
    // Continue anyway
  }

  const session = createSessionHandle(
    createPronote2026Fetcher({ username: cleanUser, secret: password })
  );
  const accountKind = kind === 'parent' ? AccountKind.PARENT : AccountKind.STUDENT;

  try {
    const refresh = await loginCredentials(session, {
      url: cleanedUrl,
      username: cleanUser,
      password,
      kind: accountKind,
      deviceUUID,
    });

    const lessons = await extractTimetable(session);

    return {
      provider: 'pronote',
      studentName: session.user?.name || cleanUser,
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
    throw new Error(formatPronoteError(err, casURL, false));
  }
}

export async function loginPronoteQr({ qrData, pin, deviceUUID = crypto.randomUUID() }) {
  let parsedQr = qrData;
  if (typeof qrData === 'string') {
    try {
      parsedQr = JSON.parse(qrData);
    } catch {
      throw new Error('Format du QR Code invalide. Scanne le QR Code affiché dans Pronote.');
    }
  }

  if (!parsedQr?.url || !parsedQr?.login || !parsedQr?.jeton) {
    throw new Error('Ce QR Code n’est pas un QR Code de connexion Pronote.');
  }

  // Strip query string from url if present so pawnote's Ce() parses the .html filename cleanly
  const normalizedQr = {
    ...parsedQr,
    url: String(parsedQr.url).split('?')[0],
  };

  const cleanPin = String(pin).trim();
  let qrUsername;
  let qrToken;
  try {
    qrUsername = decryptQrField(normalizedQr.login, cleanPin);
    qrToken = decryptQrField(normalizedQr.jeton, cleanPin);
  } catch (err) {
    throw new Error(formatPronoteError(err, null, true));
  }

  const session = createSessionHandle(
    createPronote2026Fetcher({ username: qrUsername, secret: qrToken })
  );

  try {
    const refresh = await loginQrCode(session, {
      qr: normalizedQr,
      pin: cleanPin,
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
    throw new Error(formatPronoteError(err, null, true));
  }
}

export async function refreshPronoteTimetable({ url, username, token, kind, deviceUUID }) {
  const session = createSessionHandle(
    createPronote2026Fetcher({ username, secret: token })
  );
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
    throw new Error(formatPronoteError(err, null, false));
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
