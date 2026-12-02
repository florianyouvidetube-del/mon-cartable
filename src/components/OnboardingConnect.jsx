import React, { useState, useRef, useEffect } from 'react';
import jsQR from 'jsqr';
import {
  Backpack,
  GraduationCap,
  BookOpen,
  Sparkles,
  Share2,
  ArrowRight,
  Lock,
  QrCode,
  KeyRound,
  AlertCircle,
  Loader2,
  CheckCircle2,
  Search,
  MapPin,
  X,
  Camera,
  Image as ImageIcon,
  Eye,
  EyeOff,
} from 'lucide-react';
import {
  apiEcoleDirecteLogin,
  apiEcoleDirecteQcm,
  apiPronoteLogin,
  apiPronoteQr,
  apiSearchPronoteSchools,
} from '../utils/api';
import { DEMO_WEEKLY_SCHEDULE, buildLessonsFromWeeklyTemplate } from '../data/demoTimetable';

export default function OnboardingConnect({ onConnected, onOpenShare }) {
  const [mode, setMode] = useState('choose'); // 'choose' | 'ecoledirecte' | 'pronote'
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // ÉcoleDirecte state
  const [edUser, setEdUser] = useState('');
  const [edPass, setEdPass] = useState('');
  const [showEdPass, setShowEdPass] = useState(false);
  const [edQcm, setEdQcm] = useState(null); // { token, gtk, cookie, question, propositions }

  // Pronote state
  const [pronoteTab, setPronoteTab] = useState('credentials'); // 'credentials' | 'qr'
  const [pnUrl, setPnUrl] = useState('');
  const [pnSelectedSchool, setPnSelectedSchool] = useState(null);
  const [schoolQuery, setSchoolQuery] = useState('');
  const [schoolResults, setSchoolResults] = useState([]);
  const [schoolSearching, setSchoolSearching] = useState(false);
  const [schoolSearchDone, setSchoolSearchDone] = useState(false);
  const [showManualUrl, setShowManualUrl] = useState(false);
  const [pnUser, setPnUser] = useState('');
  const [pnPass, setPnPass] = useState('');
  const [showPnPass, setShowPnPass] = useState(false);
  const [pnKind, setPnKind] = useState('student');
  const [pnQrJson, setPnQrJson] = useState('');
  const [pnQrScanned, setPnQrScanned] = useState(false);
  const [pnPin, setPnPin] = useState('');
  const [cameraOpen, setCameraOpen] = useState(false);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const scanTimerRef = useRef(null);

  function stopCamera() {
    if (scanTimerRef.current) {
      clearInterval(scanTimerRef.current);
      scanTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
  }

  useEffect(() => {
    return () => stopCamera();
  }, []);

  async function startCamera() {
    setError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Caméra en direct indisponible sur ce navigateur. Utilise « Importer une photo / capture ».');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOpen(true);

      setTimeout(() => {
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        video.play().catch(() => {});

        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d', { willReadFrequently: true });

        scanTimerRef.current = setInterval(() => {
          if (!video || video.readyState < 2 || !video.videoWidth) return;
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const code = jsQR(imageData.data, imageData.width, imageData.height, {
            inversionAttempts: 'dontInvert',
          });
          if (code?.data) {
            setPnQrJson(code.data);
            setPnQrScanned(true);
            stopCamera();
          }
        }, 180);
      }, 100);
    } catch {
      setError('Accès à la caméra refusé. Autorise la caméra ou utilise « Importer une photo / capture ».');
    }
  }

  async function handleQrPhotoUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    try {
      const imgUrl = URL.createObjectURL(file);
      const img = new Image();
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
        img.src = imgUrl;
      });
      URL.revokeObjectURL(imgUrl);

      const maxDim = 1200;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const code = jsQR(imageData.data, imageData.width, imageData.height);

      if (!code?.data) {
        setError('QR Code non détecté sur cette image. Rapproche-toi bien du QR Code Pronote et réessaie.');
        return;
      }
      setPnQrJson(code.data);
      setPnQrScanned(true);
    } catch {
      setError('Impossible de lire l’image du QR Code.');
    } finally {
      e.target.value = '';
    }
  }

  async function handleSearchSchools(e) {
    if (e) e.preventDefault();
    const q = schoolQuery.trim();
    if (!q) return;
    setError('');
    setSchoolSearching(true);
    setSchoolSearchDone(false);
    try {
      const list = await apiSearchPronoteSchools({ q });
      setSchoolResults(list);
      setSchoolSearchDone(true);
    } catch (err) {
      setError(err.message || 'Erreur lors de la recherche.');
    } finally {
      setSchoolSearching(false);
    }
  }

  function handleSearchNearMe() {
    if (!navigator.geolocation) {
      setError('La géolocalisation n’est pas disponible sur cet appareil.');
      return;
    }
    setError('');
    setSchoolSearching(true);
    setSchoolSearchDone(false);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const list = await apiSearchPronoteSchools({
            lat: pos.coords.latitude,
            lon: pos.coords.longitude,
          });
          setSchoolResults(list);
          setSchoolSearchDone(true);
        } catch (err) {
          setError(err.message || 'Impossible de trouver les établissements proches.');
        } finally {
          setSchoolSearching(false);
        }
      },
      () => {
        setSchoolSearching(false);
        setError('Autorisation de localisation refusée. Tape le nom ou la ville de ton établissement.');
      },
      { enableHighAccuracy: false, timeout: 10000 }
    );
  }

  function handleSelectSchool(school) {
    setPnSelectedSchool(school);
    setPnUrl(school.url);
    setSchoolResults([]);
    setSchoolSearchDone(false);
  }

  async function handleEdSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiEcoleDirecteLogin({
        identifiant: edUser.trim(),
        motdepasse: edPass,
      });
      if (res.requiresQcm) {
        setEdQcm({
          token: res.token,
          gtk: res.gtk,
          cookie: res.cookie,
          question: res.question,
          propositions: res.propositions || [],
        });
      } else {
        onConnected({
          account: {
            provider: 'ecoledirecte',
            studentName: res.studentName,
            schoolName: res.schoolName,
            studentId: res.studentId,
            token: res.token,
          },
          lessons: res.lessons || [],
          weeklyTemplate: null,
        });
      }
    } catch (err) {
      setError(err.message || 'Impossible de se connecter à ÉcoleDirecte.');
    } finally {
      setLoading(false);
    }
  }

  async function handleEdQcmChoice(choiceRaw) {
    setError('');
    setLoading(true);
    try {
      const res = await apiEcoleDirecteQcm({
        identifiant: edUser.trim(),
        motdepasse: edPass,
        token: edQcm.token,
        gtk: edQcm.gtk,
        cookie: edQcm.cookie,
        choiceRaw,
      });
      setEdQcm(null);
      onConnected({
        account: {
          provider: 'ecoledirecte',
          studentName: res.studentName,
          schoolName: res.schoolName,
          studentId: res.studentId,
          token: res.token,
        },
        lessons: res.lessons || [],
        weeklyTemplate: null,
      });
    } catch (err) {
      setError(err.message || 'Mauvaise réponse, réessaie.');
    } finally {
      setLoading(false);
    }
  }

  async function handlePronoteSubmit(e) {
    e.preventDefault();
    setError('');
    if (pronoteTab === 'credentials' && !pnUrl.trim()) {
      setError('Recherche et sélectionne d’abord ton établissement ci-dessus.');
      return;
    }
    setLoading(true);
    try {
      let res;
      if (pronoteTab === 'credentials') {
        res = await apiPronoteLogin({
          url: pnUrl.trim(),
          username: pnUser.trim(),
          password: pnPass,
          kind: pnKind,
        });
      } else {
        res = await apiPronoteQr({
          qrData: pnQrJson.trim(),
          pin: pnPin.trim(),
        });
      }
      onConnected({
        account: {
          provider: 'pronote',
          studentName: res.studentName,
          schoolName: res.schoolName,
          auth: res.auth,
        },
        lessons: res.lessons || [],
        weeklyTemplate: null,
      });
    } catch (err) {
      setError(err.message || 'Impossible de se connecter à Pronote.');
    } finally {
      setLoading(false);
    }
  }

  function handleDemoStart() {
    const lessons = buildLessonsFromWeeklyTemplate(DEMO_WEEKLY_SCHEDULE, 21);
    onConnected({
      account: {
        provider: 'demo',
        studentName: 'Élève (Mode Démo)',
        schoolName: 'Collège / Lycée Exemple',
      },
      lessons,
      weeklyTemplate: DEMO_WEEKLY_SCHEDULE,
    });
  }

  return (
    <div className="screen onboarding-screen">
      <div className="onboarding-topbar">
        <div className="brand-pill">
          <div className="brand-icon-sm">
            <Backpack size={18} />
          </div>
          <span>MonCartable</span>
        </div>
        <button type="button" className="icon-text-btn" onClick={onOpenShare}>
          <Share2 size={16} />
          <span>Partager / Installer</span>
        </button>
      </div>

      {mode === 'choose' && (
        <div className="onboarding-body">
          <div className="hero-block">
            <h1>Ton cartable prêt en 30 secondes.</h1>
            <p className="subtitle">
              Connecte ton emploi du temps, réponds une seule fois au questionnaire
              des fournitures, et sache chaque jour quoi prendre matin et après-midi.
            </p>
          </div>

          <div className="provider-list">
            <button
              type="button"
              className="provider-card"
              onClick={() => {
                setError('');
                setMode('ecoledirecte');
              }}
            >
              <div className="provider-badge badge-ed">
                <GraduationCap size={22} />
              </div>
              <div className="provider-info">
                <strong>ÉcoleDirecte</strong>
                <span>Connexion compte élève ou parent (+ QCM)</span>
              </div>
              <ArrowRight size={18} className="muted-icon" />
            </button>

            <button
              type="button"
              className="provider-card"
              onClick={() => {
                setError('');
                setMode('pronote');
              }}
            >
              <div className="provider-badge badge-pn">
                <BookOpen size={22} />
              </div>
              <div className="provider-info">
                <strong>Pronote</strong>
                <span>Identifiants directs ou QR Code mobile (ENT)</span>
              </div>
              <ArrowRight size={18} className="muted-icon" />
            </button>

            <button
              type="button"
              className="provider-card provider-card-demo"
              onClick={handleDemoStart}
            >
              <div className="provider-badge badge-demo">
                <Sparkles size={22} />
              </div>
              <div className="provider-info">
                <strong>Essayer sans compte (Démo / Manuel)</strong>
                <span>Emploi du temps exemple modifiable à tout moment</span>
              </div>
              <ArrowRight size={18} className="muted-icon" />
            </button>
          </div>

          <div className="privacy-note">
            <Lock size={14} />
            <span>
              Tes identifiants ne sont jamais enregistrés sur nos serveurs. Tes fournitures
              restent stockées uniquement sur ton téléphone.
            </span>
          </div>
        </div>
      )}

      {mode === 'ecoledirecte' && (
        <div className="onboarding-body">
          <button
            type="button"
            className="back-link"
            onClick={() => {
              setEdQcm(null);
              setError('');
              setMode('choose');
            }}
          >
            ← Changer de plateforme
          </button>

          <div className="form-header">
            <div className="provider-badge badge-ed">
              <GraduationCap size={22} />
            </div>
            <div>
              <h2>Connexion ÉcoleDirecte</h2>
              <p className="muted">Récupération automatique de ton emploi du temps</p>
            </div>
          </div>

          {error && (
            <div className="alert-error">
              <AlertCircle size={16} />
              <span>{error}</span>
            </div>
          )}

          {!edQcm ? (
            <form className="card form-stack" onSubmit={handleEdSubmit}>
              <label className="field">
                <span>Identifiant ÉcoleDirecte</span>
                <input
                  type="text"
                  value={edUser}
                  onChange={(e) => setEdUser(e.target.value)}
                  placeholder="ex: prenom.nom"
                  autoComplete="username"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  required
                />
              </label>

              <label className="field">
                <span>Mot de passe</span>
                <div className="password-input-wrap">
                  <input
                    type={showEdPass ? 'text' : 'password'}
                    value={edPass}
                    onChange={(e) => setEdPass(e.target.value)}
                    placeholder="••••••••"
                    autoComplete="current-password"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    required
                  />
                  <button
                    type="button"
                    className="eye-btn"
                    onClick={() => setShowEdPass((v) => !v)}
                    aria-label={showEdPass ? 'Masquer' : 'Afficher'}
                  >
                    {showEdPass ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </label>

              <button type="submit" className="btn-primary" disabled={loading}>
                {loading ? (
                  <>
                    <Loader2 size={18} className="spin" /> Connexion en cours…
                  </>
                ) : (
                  <>
                    Se connecter et importer mes cours <ArrowRight size={18} />
                  </>
                )}
              </button>
            </form>
          ) : (
            <div className="card form-stack">
              <div className="qcm-badge">
                <CheckCircle2 size={16} /> Vérification de sécurité ÉcoleDirecte
              </div>
              <p className="qcm-question">{edQcm.question}</p>
              <div className="qcm-options">
                {edQcm.propositions.map((prop) => (
                  <button
                    key={prop.raw}
                    type="button"
                    className="btn-outline"
                    disabled={loading}
                    onClick={() => handleEdQcmChoice(prop.raw)}
                  >
                    {prop.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {mode === 'pronote' && (
        <div className="onboarding-body">
          <button
            type="button"
            className="back-link"
            onClick={() => {
              setError('');
              setMode('choose');
            }}
          >
            ← Changer de plateforme
          </button>

          <div className="form-header">
            <div className="provider-badge badge-pn">
              <BookOpen size={22} />
            </div>
            <div>
              <h2>Connexion Pronote</h2>
              <p className="muted">Directement ou via QR Code (pour les ENT)</p>
            </div>
          </div>

          <div className="segmented-control">
            <button
              type="button"
              className={pronoteTab === 'credentials' ? 'active' : ''}
              onClick={() => {
                setError('');
                setPronoteTab('credentials');
              }}
            >
              <KeyRound size={15} /> Identifiants
            </button>
            <button
              type="button"
              className={pronoteTab === 'qr' ? 'active' : ''}
              onClick={() => {
                setError('');
                setPronoteTab('qr');
              }}
            >
              <QrCode size={15} /> QR Code (ENT)
            </button>
          </div>

          {error && (
            <div className="alert-error">
              <AlertCircle size={16} />
              <span>{error}</span>
            </div>
          )}

          <form className="card form-stack" onSubmit={handlePronoteSubmit}>
            {pronoteTab === 'credentials' ? (
              <>
                <div className="school-search-block">
                  <span className="field-label-strong">Ton établissement</span>

                  {pnSelectedSchool ? (
                    <div className="selected-school-card">
                      <div className="selected-school-info">
                        <strong>{pnSelectedSchool.name}</strong>
                        <span>
                          {pnSelectedSchool.postalCode ? `${pnSelectedSchool.postalCode} · ` : ''}
                          Lien Pronote rempli automatiquement
                        </span>
                      </div>
                      <button
                        type="button"
                        className="icon-btn-sm"
                        onClick={() => {
                          setPnSelectedSchool(null);
                          setPnUrl('');
                        }}
                        aria-label="Changer d’établissement"
                      >
                        <X size={15} />
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="school-search-row">
                        <input
                          type="text"
                          value={schoolQuery}
                          onChange={(e) => setSchoolQuery(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleSearchSchools();
                            }
                          }}
                          placeholder="Nom, ville ou code postal (ex: Lyon, 75005)..."
                        />
                        <button
                          type="button"
                          className="mini-add-btn"
                          onClick={handleSearchSchools}
                          disabled={schoolSearching || !schoolQuery.trim()}
                          aria-label="Rechercher"
                        >
                          {schoolSearching ? <Loader2 size={16} className="spin" /> : <Search size={16} />}
                        </button>
                      </div>

                      <div className="school-search-actions">
                        <button
                          type="button"
                          className="link-btn-inline"
                          onClick={handleSearchNearMe}
                          disabled={schoolSearching}
                        >
                          <MapPin size={14} /> Chercher autour de moi
                        </button>
                        <button
                          type="button"
                          className="link-btn-inline muted-link"
                          onClick={() => setShowManualUrl((v) => !v)}
                        >
                          {showManualUrl ? 'Masquer le lien' : 'Entrer le lien manuellement'}
                        </button>
                      </div>

                      {schoolResults.length > 0 && (
                        <div className="school-results-list">
                          {schoolResults.map((s) => (
                            <button
                              key={s.url}
                              type="button"
                              className="school-result-item"
                              onClick={() => handleSelectSchool(s)}
                            >
                              <strong>{s.name}</strong>
                              <span>
                                {s.postalCode}
                                {s.distance !== null ? ` · ${(s.distance / 1000).toFixed(1)} km` : ''}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}

                      {schoolSearchDone && schoolResults.length === 0 && (
                        <p className="helper-text">
                          Aucun établissement trouvé. Essaie avec le nom de ta ville ou le code postal,
                          ou clique sur « Entrer le lien manuellement ».
                        </p>
                      )}
                    </>
                  )}

                  {(showManualUrl || pnSelectedSchool) && (
                    <label className="field" style={{ marginTop: 8 }}>
                      <span>Lien Pronote {pnSelectedSchool ? '(rempli automatiquement)' : ''}</span>
                      <input
                        type="url"
                        value={pnUrl}
                        onChange={(e) => setPnUrl(e.target.value)}
                        placeholder="https://0123456a.index-education.net/pronote/"
                        required
                      />
                    </label>
                  )}
                </div>

                <label className="field">
                  <span>Type de compte</span>
                  <select value={pnKind} onChange={(e) => setPnKind(e.target.value)}>
                    <option value="student">Espace Élève</option>
                    <option value="parent">Espace Parent</option>
                  </select>
                </label>

                <label className="field">
                  <span>Identifiant</span>
                  <input
                    type="text"
                    value={pnUser}
                    onChange={(e) => setPnUser(e.target.value)}
                    placeholder="Identifiant Pronote"
                    autoComplete="username"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    required
                  />
                </label>

                <label className="field">
                  <span>Mot de passe</span>
                  <div className="password-input-wrap">
                    <input
                      type={showPnPass ? 'text' : 'password'}
                      value={pnPass}
                      onChange={(e) => setPnPass(e.target.value)}
                      placeholder="••••••••"
                      autoComplete="current-password"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      required
                    />
                    <button
                      type="button"
                      className="eye-btn"
                      onClick={() => setShowPnPass((v) => !v)}
                      aria-label={showPnPass ? 'Masquer' : 'Afficher'}
                    >
                      {showPnPass ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </label>
              </>
            ) : (
              <>
                <p className="helper-text">
                  Sur Pronote web (via ton ENT), clique sur l’icône QR Code en haut à côté de ton nom,
                  choisis un code PIN à 4 chiffres, puis scanne le QR Code (valable 10 min) :
                </p>

                {cameraOpen ? (
                  <div className="qr-camera-box">
                    <video
                      ref={videoRef}
                      playsInline
                      muted
                      className="qr-camera-video"
                    />
                    <div className="qr-camera-frame" />
                    <button
                      type="button"
                      className="btn-secondary qr-camera-close"
                      onClick={stopCamera}
                    >
                      <X size={16} /> Fermer la caméra
                    </button>
                  </div>
                ) : (
                  <div className="qr-action-stack">
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={startCamera}
                    >
                      <Camera size={18} />
                      <span>{pnQrScanned ? 'Rescanner avec la caméra' : 'Scanner avec la caméra'}</span>
                    </button>

                    <label className="link-btn-inline muted-link" style={{ justifyContent: 'center', cursor: 'pointer' }}>
                      <ImageIcon size={15} />
                      <span>Ou importer une photo / capture d’écran</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleQrPhotoUpload}
                        style={{ display: 'none' }}
                      />
                    </label>
                  </div>
                )}

                {pnQrScanned && (
                  <div className="qcm-badge">
                    <CheckCircle2 size={16} /> QR Code lu avec succès ! Entre maintenant ton code PIN.
                  </div>
                )}

                <label className="field">
                  <span>Ou colle le contenu JSON du QR Code</span>
                  <textarea
                    rows={2}
                    value={pnQrJson}
                    onChange={(e) => {
                      setPnQrJson(e.target.value);
                      setPnQrScanned(false);
                    }}
                    placeholder='{"jeton":"...","login":"...","url":"..."}'
                    required
                  />
                </label>
                <label className="field">
                  <span>Code PIN (4 chiffres)</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    value={pnPin}
                    onChange={(e) => setPnPin(e.target.value)}
                    placeholder="1234"
                    required
                  />
                </label>
              </>
            )}

            <button type="submit" className="btn-primary" disabled={loading}>
              {loading ? (
                <>
                  <Loader2 size={18} className="spin" /> Connexion en cours…
                </>
              ) : (
                <>
                  Importer mon emploi du temps <ArrowRight size={18} />
                </>
              )}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
