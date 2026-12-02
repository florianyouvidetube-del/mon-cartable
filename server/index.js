import express from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  loginEcoleDirecte,
  verifyEcoleDirecteQcm,
  fetchEcoleDirecteTimetable,
} from './ecoledirecte.js';
import {
  loginPronoteCredentials,
  loginPronoteQr,
  refreshPronoteTimetable,
  searchPronoteSchools,
} from './pronote.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const app = express();

app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, app: 'MonCartable', version: '1.0.0' });
});

// --- ÉCOLEDIRECTE ---
app.post('/api/ecoledirecte/login', async (req, res) => {
  try {
    const { identifiant, motdepasse, fa } = req.body || {};
    if (!identifiant || !motdepasse) {
      return res.status(400).json({ error: 'Identifiant et mot de passe requis.' });
    }
    const result = await loginEcoleDirecte({ identifiant, motdepasse, fa });
    res.json(result);
  } catch (err) {
    res.status(401).json({
      error: err?.message || 'Erreur de connexion à ÉcoleDirecte.',
    });
  }
});

app.post('/api/ecoledirecte/qcm', async (req, res) => {
  try {
    const { identifiant, motdepasse, token, choiceRaw, gtk, cookie } = req.body || {};
    if (!identifiant || !motdepasse || !token || !choiceRaw) {
      return res.status(400).json({ error: 'Paramètres QCM incomplets.' });
    }
    const result = await verifyEcoleDirecteQcm({
      identifiant,
      motdepasse,
      token,
      choiceRaw,
      gtk,
      cookie,
    });
    res.json(result);
  } catch (err) {
    res.status(401).json({
      error: err?.message || 'Échec de la validation de sécurité ÉcoleDirecte.',
    });
  }
});

app.post('/api/ecoledirecte/timetable', async (req, res) => {
  try {
    const { token, studentId, startDate, endDate } = req.body || {};
    if (!token || !studentId) {
      return res.status(400).json({ error: 'Session ÉcoleDirecte invalide.' });
    }
    const lessons = await fetchEcoleDirecteTimetable({
      token,
      studentId,
      startDate,
      endDate,
    });
    res.json({ lessons });
  } catch (err) {
    res.status(401).json({
      error: err?.message || 'Session expirée, veuillez vous reconnecter.',
    });
  }
});

// --- PRONOTE ---
app.get('/api/pronote/schools', async (req, res) => {
  try {
    const query = String(req.query.q || '').trim();
    const lat = req.query.lat !== undefined ? Number(req.query.lat) : undefined;
    const lon = req.query.lon !== undefined ? Number(req.query.lon) : undefined;
    if (!query && (lat === undefined || lon === undefined)) {
      return res.json({ schools: [] });
    }
    const schools = await searchPronoteSchools({ query, lat, lon });
    res.json({ schools });
  } catch (err) {
    res.status(500).json({
      error: err?.message || 'Impossible de rechercher les établissements Pronote.',
    });
  }
});

app.post('/api/pronote/login', async (req, res) => {
  try {
    const { url, username, password, kind } = req.body || {};
    if (!url || !username || !password) {
      return res.status(400).json({ error: 'URL Pronote, identifiant et mot de passe requis.' });
    }
    const result = await loginPronoteCredentials({ url, username, password, kind });
    res.json(result);
  } catch (err) {
    res.status(401).json({
      error:
        err?.message ||
        'Impossible de se connecter à Pronote. Si ton établissement utilise un ENT, utilise la connexion par QR Code.',
    });
  }
});

app.post('/api/pronote/qr', async (req, res) => {
  try {
    const { qrData, pin } = req.body || {};
    if (!qrData || !pin) {
      return res.status(400).json({ error: 'Données du QR Code et code PIN (4 chiffres) requis.' });
    }
    const result = await loginPronoteQr({ qrData, pin });
    res.json(result);
  } catch (err) {
    res.status(401).json({
      error: err?.message || 'QR Code ou code PIN Pronote invalide ou expiré.',
    });
  }
});

app.post('/api/pronote/refresh', async (req, res) => {
  try {
    const { url, username, token, kind, deviceUUID } = req.body || {};
    if (!url || !username || !token || !deviceUUID) {
      return res.status(400).json({ error: 'Session Pronote incomplète.' });
    }
    const result = await refreshPronoteTimetable({
      url,
      username,
      token,
      kind,
      deviceUUID,
    });
    res.json(result);
  } catch (err) {
    res.status(401).json({
      error: err?.message || 'Session Pronote expirée, reconnecte-toi.',
    });
  }
});

// --- SERVE BUILT PWA IN PRODUCTION ---
const distDir = path.resolve(__dirname, '../dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

const PORT = process.env.PORT || 3001;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`MonCartable API & PWA prêt sur http://localhost:${PORT}`);
});
