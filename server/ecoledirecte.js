const ED_API_BASE = 'https://api.ecoledirecte.com/v3';
const ED_VERSION = '4.75.0';
const USER_AGENT =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';

async function getGtkSession() {
  const res = await fetch(`${ED_API_BASE}/login.awp?gtk=1&v=${ED_VERSION}`, {
    method: 'GET',
    headers: {
      'User-Agent': USER_AGENT,
      Origin: 'https://www.ecoledirecte.com',
      Referer: 'https://www.ecoledirecte.com/',
    },
  });

  const setCookies = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  let gtk = '';
  const cookieParts = [];

  for (const raw of setCookies) {
    const first = raw.split(';')[0];
    if (first) cookieParts.push(first);
    const match = first.match(/^GTK=(.+)$/);
    if (match) gtk = match[1];
  }

  return { gtk, cookie: cookieParts.join('; ') };
}

async function edPost(path, payload, { token = '', gtk = '', cookie = '' } = {}) {
  const headers = {
    Accept: 'application/json, text/plain, */*',
    'Content-Type': 'application/x-www-form-urlencoded',
    'User-Agent': USER_AGENT,
    Origin: 'https://www.ecoledirecte.com',
    Referer: 'https://www.ecoledirecte.com/',
  };
  if (token) headers['X-Token'] = token;
  if (gtk) headers['X-Gtk'] = gtk;
  if (cookie) headers['Cookie'] = cookie;

  const body = `data=${encodeURIComponent(JSON.stringify(payload))}`;
  const res = await fetch(`${ED_API_BASE}${path}`, {
    method: 'POST',
    headers,
    body,
  });

  const json = await res.json();
  const nextToken = res.headers.get('x-token') || json.token || token;
  return { json, token: nextToken };
}

function decodeBase64Utf8(str) {
  try {
    return Buffer.from(str, 'base64').toString('utf8');
  } catch {
    return str;
  }
}

function formatDateYYYYMMDD(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function normalizeEdSubject(raw) {
  const name = (raw || '').trim();
  if (!name) return 'Cours';
  return name.charAt(0).toUpperCase() + name.slice(1).toLowerCase()
    .replace(/\b(eps|svt|ses|emc|snt|nsi|hlp|hggsp|llcer|lv1|lv2)\b/gi, (m) => m.toUpperCase())
    .replace(/francais/i, 'Français')
    .replace(/mathematiques/i, 'Mathématiques')
    .replace(/histoire[- ]geographie/i, 'Histoire-Géo');
}

export async function loginEcoleDirecte({
  identifiant,
  motdepasse,
  fa = null,
  gtkSession = null,
  _retriedEncoded = false,
}) {
  const { gtk, cookie } = gtkSession?.gtk ? gtkSession : await getGtkSession();

  const loginPayload = {
    identifiant,
    motdepasse: _retriedEncoded ? encodeURIComponent(motdepasse) : motdepasse,
    isReLogin: false,
    sesouvenir: false,
    uuid: '',
  };
  if (fa && fa.cn && fa.cv) {
    loginPayload.fa = [{ cn: fa.cn, cv: fa.cv }];
  }

  const { json, token } = await edPost(
    `/login.awp?v=${ED_VERSION}`,
    loginPayload,
    { gtk, cookie }
  );

  // If 505 and password has special characters, retry once with encodeURIComponent(motdepasse)
  if (
    json.code === 505 &&
    !_retriedEncoded &&
    encodeURIComponent(motdepasse) !== motdepasse
  ) {
    return loginEcoleDirecte({
      identifiant,
      motdepasse,
      fa,
      _retriedEncoded: true,
    });
  }

  // Double authentication QCM required
  if (json.code === 250) {
    const qcmRes = await edPost(
      `/connexion/doubleauth.awp?verbe=get&v=${ED_VERSION}`,
      {},
      { token, gtk, cookie }
    );
    const data = qcmRes.json?.data || {};
    return {
      requiresQcm: true,
      token: qcmRes.token,
      gtk,
      cookie,
      question: decodeBase64Utf8(data.question || ''),
      propositions: (data.propositions || []).map((p) => ({
        raw: p,
        label: decodeBase64Utf8(p),
      })),
    };
  }

  if (json.code !== 200) {
    const msg = json.message || 'Identifiants ÉcoleDirecte invalides.';
    throw new Error(json.code ? `${msg} (code ${json.code})` : msg);
  }

  const accounts = json.data?.accounts || [];
  const mainAccount = accounts[0];
  if (!mainAccount) {
    throw new Error('Aucun compte élève trouvé sur ÉcoleDirecte.');
  }

  let studentId = mainAccount.id;
  let studentName = `${mainAccount.prenom || ''} ${mainAccount.nom || ''}`.trim();
  let schoolName = mainAccount.nomEtablissement || '';

  // Parent account: pick first child
  if (mainAccount.typeCompte === 'P' && mainAccount.profile?.eleves?.length) {
    const eleve = mainAccount.profile.eleves[0];
    studentId = eleve.id;
    studentName = `${eleve.prenom || ''} ${eleve.nom || ''}`.trim();
    schoolName = eleve.nomEtablissement || schoolName;
  }

  const lessons = await fetchEcoleDirecteTimetable({ token, studentId });

  return {
    requiresQcm: false,
    provider: 'ecoledirecte',
    token,
    studentId,
    studentName: studentName || identifiant,
    schoolName,
    fa: fa || null,
    lessons,
  };
}

export async function verifyEcoleDirecteQcm({
  identifiant,
  motdepasse,
  token,
  choiceRaw,
  gtk = '',
  cookie = '',
}) {
  const session = gtk ? { gtk, cookie } : await getGtkSession();
  const res = await edPost(
    `/connexion/doubleauth.awp?verbe=post&v=${ED_VERSION}`,
    { choix: choiceRaw },
    { token, gtk: session.gtk, cookie: session.cookie }
  );

  if (res.json.code !== 200 || !res.json.data?.cn || !res.json.data?.cv) {
    throw new Error(res.json.message || 'Réponse de sécurité incorrecte.');
  }

  const fa = { cn: res.json.data.cn, cv: res.json.data.cv };
  // Fresh GTK for the final login call with fa token
  return loginEcoleDirecte({ identifiant, motdepasse, fa });
}

export async function fetchEcoleDirecteTimetable({
  token,
  studentId,
  startDate,
  endDate,
}) {
  const now = new Date();
  const start = startDate ? new Date(startDate) : new Date(now.getTime() - 2 * 86400000);
  const end = endDate ? new Date(endDate) : new Date(now.getTime() + 14 * 86400000);

  const { json } = await edPost(
    `/E/${studentId}/emploidutemps.awp?verbe=get&v=${ED_VERSION}`,
    {
      dateDebut: formatDateYYYYMMDD(start),
      dateFin: formatDateYYYYMMDD(end),
      avecTrous: false,
    },
    { token }
  );

  if (json.code !== 200) {
    throw new Error(json.message || 'Impossible de récupérer l’emploi du temps ÉcoleDirecte.');
  }

  const rawItems = Array.isArray(json.data) ? json.data : [];
  return rawItems
    .filter((item) => item.typeCours !== 'CONGE' && (item.matiere || item.text))
    .map((item, idx) => {
      // Format: "2026-12-02 08:00"
      const [datePart = '', startTimeRaw = '08:00'] = (item.start_date || '').split(' ');
      const [, endTimeRaw = '09:00'] = (item.end_date || '').split(' ');
      const startTime = startTimeRaw.slice(0, 5);
      const endTime = endTimeRaw.slice(0, 5);
      const startHour = parseInt(startTime.split(':')[0] || '8', 10);

      return {
        id: String(item.id || `ed-${idx}-${datePart}-${startTime}`),
        subject: normalizeEdSubject(item.matiere || item.text),
        date: datePart,
        startTime,
        endTime,
        period: startHour < 13 ? 'morning' : 'afternoon',
        room: item.salle || '',
        teacher: item.prof || '',
        canceled: Boolean(item.isAnnule),
      };
    })
    .sort((a, b) => `${a.date}T${a.startTime}`.localeCompare(`${b.date}T${b.startTime}`));
}
