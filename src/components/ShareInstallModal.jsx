import React, { useState } from 'react';
import { X, Copy, Check, Share2, Download, Smartphone } from 'lucide-react';

export default function ShareInstallModal({ deferredPrompt, onInstallPrompt, onClose }) {
  const [copied, setCopied] = useState(false);
  const appUrl = typeof window !== 'undefined' ? window.location.origin : '';

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(appUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // Fallback
    }
  }

  async function handleNativeShare() {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'MonCartable — Prépare ton cartable',
          text: 'Télécharge MonCartable sur ton téléphone pour savoir quoi mettre dans ton cartable chaque matin et après-midi !',
          url: appUrl,
        });
      } catch {
        // User canceled share
      }
    } else {
      handleCopy();
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h3>Partager & Installer l’appli</h3>
            <p className="muted">Envoie ce lien pour l’installer sur téléphone</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Fermer">
            <X size={20} />
          </button>
        </div>

        <div className="form-stack">
          <div className="share-url-box">
            <input type="text" value={appUrl} readOnly />
            <button type="button" className="btn-secondary" onClick={handleCopy}>
              {copied ? <Check size={16} /> : <Copy size={16} />}
              {copied ? 'Copié' : 'Copier'}
            </button>
          </div>

          <button type="button" className="btn-primary" onClick={handleNativeShare}>
            <Share2 size={18} /> Envoyer le lien à mes amis
          </button>

          {deferredPrompt && (
            <button
              type="button"
              className="btn-emerald"
              onClick={onInstallPrompt}
            >
              <Download size={18} /> Installer sur cet appareil maintenant
            </button>
          )}

          <div className="install-guide">
            <div className="install-guide-title">
              <Smartphone size={16} />
              <strong>Comment l’installer sur téléphone :</strong>
            </div>
            <ul>
              <li>
                <strong>iPhone (Safari) :</strong> Ouvre le lien, appuie sur le bouton{' '}
                <em>Partager</em> (carré avec flèche en bas), puis sur{' '}
                <em>« Sur l’écran d’accueil »</em>.
              </li>
              <li>
                <strong>Android (Chrome) :</strong> Ouvre le lien, appuie sur{' '}
                <em>« Installer l’application »</em> (ou le menu ⋮ → <em>Ajouter à l’écran d’accueil</em>).
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
