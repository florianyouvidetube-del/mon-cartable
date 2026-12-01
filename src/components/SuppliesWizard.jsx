import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Plus,
  X,
  Sparkles,
  Backpack,
} from 'lucide-react';
import { getSubjectMeta, ESSENTIALS_DEFAULT } from '../data/defaultSupplies';

export default function SuppliesWizard({
  subjects,
  initialSupplies,
  initialEssentials,
  onComplete,
  onCancel,
}) {
  const [stepIndex, setStepIndex] = useState(0);
  const [supplies, setSupplies] = useState(() => {
    const map = {};
    subjects.forEach((subj) => {
      if (initialSupplies && Array.isArray(initialSupplies[subj])) {
        map[subj] = [...initialSupplies[subj]];
      } else {
        // Pre-select the first 2 sensible suggestions so the user can just confirm or tweak
        const meta = getSubjectMeta(subj);
        map[subj] = meta.suggestions.slice(0, 2);
      }
    });
    return map;
  });

  const [essentials, setEssentials] = useState(() =>
    initialEssentials && initialEssentials.length ? [...initialEssentials] : [...ESSENTIALS_DEFAULT]
  );
  const [customInput, setCustomInput] = useState('');

  const totalSteps = subjects.length + 1; // +1 for everyday essentials
  const isEssentialsStep = stepIndex === subjects.length;
  const currentSubject = isEssentialsStep ? null : subjects[stepIndex];
  const meta = currentSubject ? getSubjectMeta(currentSubject) : null;
  const currentItems = isEssentialsStep ? essentials : supplies[currentSubject] || [];

  function toggleItem(item) {
    if (isEssentialsStep) {
      setEssentials((prev) =>
        prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item]
      );
    } else {
      setSupplies((prev) => {
        const list = prev[currentSubject] || [];
        const next = list.includes(item)
          ? list.filter((x) => x !== item)
          : [...list, item];
        return { ...prev, [currentSubject]: next };
      });
    }
  }

  function handleAddCustom(e) {
    e.preventDefault();
    const cleaned = customInput.trim();
    if (!cleaned) return;
    if (!currentItems.includes(cleaned)) {
      toggleItem(cleaned);
    }
    setCustomInput('');
  }

  function handleNext() {
    setCustomInput('');
    if (stepIndex < totalSteps - 1) {
      setStepIndex((i) => i + 1);
    } else {
      onComplete({ suppliesBySubject: supplies, essentials });
    }
  }

  function handlePrev() {
    setCustomInput('');
    if (stepIndex > 0) {
      setStepIndex((i) => i - 1);
    } else if (onCancel) {
      onCancel();
    }
  }

  const progressPct = Math.round(((stepIndex + 1) / totalSteps) * 100);
  const suggestions = isEssentialsStep
    ? [...ESSENTIALS_DEFAULT, 'Clés de la maison', 'Carte de cantine / bus', 'Téléphone', 'Mouchoirs']
    : meta.suggestions;

  return (
    <div className="screen wizard-screen">
      <div className="wizard-header">
        <div className="wizard-top-row">
          <button type="button" className="icon-btn" onClick={handlePrev} aria-label="Retour">
            <ArrowLeft size={20} />
          </button>
          <span className="wizard-step-label">
            Étape {stepIndex + 1} sur {totalSteps}
          </span>
          <button
            type="button"
            className="text-btn"
            onClick={() => onComplete({ suppliesBySubject: supplies, essentials })}
          >
            Passer
          </button>
        </div>
        <div className="progress-track">
          <div className="progress-fill" style={{ width: `${progressPct}%` }} />
        </div>
      </div>

      <div className="wizard-body">
        {!isEssentialsStep ? (
          <div
            className="wizard-subject-card"
            style={{ backgroundColor: meta.bg, borderColor: `${meta.color}33` }}
          >
            <span className="subject-dot-lg" style={{ backgroundColor: meta.color }} />
            <div>
              <p className="wizard-eyebrow">Fournitures pour le cours de</p>
              <h1 style={{ color: meta.color }}>{currentSubject}</h1>
            </div>
          </div>
        ) : (
          <div className="wizard-subject-card wizard-essentials-card">
            <div className="essentials-icon">
              <Backpack size={24} />
            </div>
            <div>
              <p className="wizard-eyebrow">Dernière étape</p>
              <h1>Tes indispensables de tous les jours</h1>
            </div>
          </div>
        )}

        <p className="wizard-prompt">
          {isEssentialsStep
            ? 'Ce que tu prends presque tous les jours, quelle que soit la matière :'
            : `Sélectionne ou ajoute ce que tu dois mettre dans ton cartable quand tu as ${currentSubject} :`}
        </p>

        {/* Suggestions chips */}
        <div className="chip-section">
          <span className="section-mini-title">
            <Sparkles size={13} /> Suggestions rapides
          </span>
          <div className="chips-grid">
            {suggestions.map((item) => {
              const selected = currentItems.includes(item);
              return (
                <button
                  key={item}
                  type="button"
                  className={`chip ${selected ? 'chip-selected' : ''}`}
                  onClick={() => toggleItem(item)}
                >
                  {selected ? <Check size={14} /> : <Plus size={14} />}
                  <span>{item}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Custom item input */}
        <form className="inline-add-form" onSubmit={handleAddCustom}>
          <input
            type="text"
            value={customInput}
            onChange={(e) => setCustomInput(e.target.value)}
            placeholder="Ajouter une autre affaire (ex: cahier rouge, livre...)"
          />
          <button type="submit" className="btn-secondary" disabled={!customInput.trim()}>
            <Plus size={18} /> Ajouter
          </button>
        </form>

        {/* Currently selected list */}
        <div className="selected-summary card">
          <div className="selected-summary-head">
            <strong>
              Dans mon cartable ({currentItems.length})
            </strong>
            {currentItems.length === 0 && (
              <span className="muted">Rien de spécial à prendre</span>
            )}
          </div>
          {currentItems.length > 0 && (
            <div className="selected-pills">
              {currentItems.map((item) => (
                <span key={item} className="selected-pill">
                  {item}
                  <button
                    type="button"
                    onClick={() => toggleItem(item)}
                    aria-label={`Retirer ${item}`}
                  >
                    <X size={13} />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="wizard-footer">
        <button type="button" className="btn-primary" onClick={handleNext}>
          {isEssentialsStep ? (
            <>
              Terminer et voir mon cartable <Check size={18} />
            </>
          ) : (
            <>
              Matière suivante <ArrowRight size={18} />
            </>
          )}
        </button>
      </div>
    </div>
  );
}
