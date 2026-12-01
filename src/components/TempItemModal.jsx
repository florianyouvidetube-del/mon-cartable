import React, { useState } from 'react';
import { X, Calendar, Plus, Sparkles } from 'lucide-react';

const QUICK_TEMP_SUGGESTIONS = [
  'Autorisation de sortie signée',
  'Blouse de chimie / SVT',
  'Clé USB pour l’exposé',
  'Chèque / Argent',
  'Livre emprunté au CDI',
  'Feuille de contrôle signée',
  'Pique-nique / Repas',
  'Maillot de bain',
];

export default function TempItemModal({ defaultDate, defaultPeriod, onClose, onAdd }) {
  const [label, setLabel] = useState('');
  const [date, setDate] = useState(defaultDate);
  const [period, setPeriod] = useState(defaultPeriod || 'both');
  const [note, setNote] = useState('');

  function handleSubmit(e) {
    e.preventDefault();
    const cleaned = label.trim();
    if (!cleaned || !date) return;
    onAdd({
      id: `tmp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      label: cleaned,
      date,
      period,
      note: note.trim(),
    });
    onClose();
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h3>Ajout ponctuel au cartable</h3>
            <p className="muted">Uniquement pour la date choisie</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Fermer">
            <X size={20} />
          </button>
        </div>

        <form className="form-stack" onSubmit={handleSubmit}>
          <label className="field">
            <span>Qu’est-ce que tu ne dois pas oublier ?</span>
            <input
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="ex: Autorisation signée, blouse, clé USB..."
              autoFocus
              required
            />
          </label>

          <div className="chip-section">
            <span className="section-mini-title">
              <Sparkles size={13} /> Idées fréquentes
            </span>
            <div className="chips-grid chips-compact">
              {QUICK_TEMP_SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  className={`chip ${label === s ? 'chip-selected' : ''}`}
                  onClick={() => setLabel(s)}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          <div className="two-col">
            <label className="field">
              <span>
                <Calendar size={14} /> Date
              </span>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </label>

            <label className="field">
              <span>Moment</span>
              <select value={period} onChange={(e) => setPeriod(e.target.value)}>
                <option value="both">Toute la journée</option>
                <option value="morning">Matin uniquement</option>
                <option value="afternoon">Après-midi uniquement</option>
              </select>
            </label>
          </div>

          <label className="field">
            <span>Précision (facultatif)</span>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="ex: À rendre au prof principal"
            />
          </label>

          <button type="submit" className="btn-primary" disabled={!label.trim()}>
            <Plus size={18} /> Ajouter pour cette date
          </button>
        </form>
      </div>
    </div>
  );
}
