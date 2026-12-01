import React, { useState } from 'react';
import {
  Plus,
  X,
  RotateCw,
  Sparkles,
  Trash2,
  Calendar,
} from 'lucide-react';
import { getSubjectMeta } from '../data/defaultSupplies';
import { formatFrenchDate } from '../utils/dates';

export default function SubjectsManager({
  subjects,
  suppliesBySubject,
  essentials,
  showEssentials,
  tempItems,
  onUpdateSubjectSupplies,
  onUpdateEssentials,
  onToggleShowEssentials,
  onRerunWizard,
  onOpenTempModal,
  onDeleteTempItem,
}) {
  const [draftBySubject, setDraftBySubject] = useState({});
  const [essDraft, setEssDraft] = useState('');

  function handleAddItem(subject, e) {
    e.preventDefault();
    const val = (draftBySubject[subject] || '').trim();
    if (!val) return;
    const current = suppliesBySubject[subject] || [];
    if (!current.includes(val)) {
      onUpdateSubjectSupplies(subject, [...current, val]);
    }
    setDraftBySubject((prev) => ({ ...prev, [subject]: '' }));
  }

  function handleRemoveItem(subject, item) {
    const current = suppliesBySubject[subject] || [];
    onUpdateSubjectSupplies(
      subject,
      current.filter((x) => x !== item)
    );
  }

  function handleAddEssential(e) {
    e.preventDefault();
    const val = essDraft.trim();
    if (!val) return;
    if (!essentials.includes(val)) {
      onUpdateEssentials([...essentials, val]);
    }
    setEssDraft('');
  }

  const sortedTemp = [...tempItems].sort((a, b) => a.date.localeCompare(b.date));

  return (
    <div className="tab-content">
      <header className="app-header">
        <div>
          <h1>Mes matières & affaires</h1>
          <p className="header-sub">Modifie ce que tu prends pour chaque cours</p>
        </div>
        <button type="button" className="icon-text-btn" onClick={onRerunWizard}>
          <RotateCw size={15} />
          <span>Questionnaire</span>
        </button>
      </header>

      {/* Upcoming Temporary Items */}
      <section className="manager-section">
        <div className="section-row-between">
          <h2 className="section-title">
            <Sparkles size={16} className="temp-icon" /> Ajouts ponctuels ({sortedTemp.length})
          </h2>
          <button type="button" className="btn-temp-add" onClick={onOpenTempModal}>
            <Plus size={15} /> Ajouter
          </button>
        </div>

        {sortedTemp.length === 0 ? (
          <div className="card muted-box">
            Aucun objet temporaire programmé. Utilise « Ajouter » pour ne pas oublier une blouse,
            une autorisation signée ou une clé USB à une date précise.
          </div>
        ) : (
          <div className="card temp-list-card">
            {sortedTemp.map((item) => (
              <div key={item.id} className="temp-list-row">
                <div>
                  <strong>{item.label}</strong>
                  <div className="temp-meta">
                    <Calendar size={12} />
                    <span>
                      {formatFrenchDate(item.date)} ·{' '}
                      {item.period === 'morning'
                        ? 'Matin'
                        : item.period === 'afternoon'
                        ? 'Après-midi'
                        : 'Toute la journée'}
                    </span>
                  </div>
                  {item.note && <small className="muted">{item.note}</small>}
                </div>
                <button
                  type="button"
                  className="row-delete-btn"
                  onClick={() => onDeleteTempItem(item.id)}
                  aria-label="Supprimer"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Subjects List */}
      <section className="manager-section">
        <h2 className="section-title">Fournitures par matière</h2>
        <div className="manager-stack">
          {subjects.map((subject) => {
            const meta = getSubjectMeta(subject);
            const items = suppliesBySubject[subject] || [];
            return (
              <div key={subject} className="card subject-edit-card">
                <div className="subject-card-head">
                  <div className="subject-card-title">
                    <span className="subject-dot" style={{ backgroundColor: meta.color }} />
                    <strong>{subject}</strong>
                  </div>
                  <span className="muted">{items.length} affaire(s)</span>
                </div>

                <div className="selected-pills">
                  {items.map((item) => (
                    <span key={item} className="selected-pill">
                      {item}
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(subject, item)}
                        aria-label={`Supprimer ${item}`}
                      >
                        <X size={13} />
                      </button>
                    </span>
                  ))}
                  {items.length === 0 && (
                    <span className="muted">Aucune affaire configurée</span>
                  )}
                </div>

                <form
                  className="mini-add-form"
                  onSubmit={(e) => handleAddItem(subject, e)}
                >
                  <input
                    type="text"
                    value={draftBySubject[subject] || ''}
                    onChange={(e) =>
                      setDraftBySubject((prev) => ({
                        ...prev,
                        [subject]: e.target.value,
                      }))
                    }
                    placeholder={`Ajouter pour ${subject}...`}
                  />
                  <button
                    type="submit"
                    className="mini-add-btn"
                    disabled={!(draftBySubject[subject] || '').trim()}
                  >
                    <Plus size={16} />
                  </button>
                </form>
              </div>
            );
          })}
        </div>
      </section>

      {/* Essentials */}
      <section className="manager-section">
        <div className="card subject-edit-card">
          <div className="subject-card-head">
            <strong>Indispensables de tous les jours</strong>
            <label className="switch-label">
              <input
                type="checkbox"
                checked={showEssentials}
                onChange={(e) => onToggleShowEssentials(e.target.checked)}
              />
              <span>Afficher</span>
            </label>
          </div>

          <div className="selected-pills">
            {essentials.map((item) => (
              <span key={item} className="selected-pill">
                {item}
                <button
                  type="button"
                  onClick={() =>
                    onUpdateEssentials(essentials.filter((x) => x !== item))
                  }
                >
                  <X size={13} />
                </button>
              </span>
            ))}
          </div>

          <form className="mini-add-form" onSubmit={handleAddEssential}>
            <input
              type="text"
              value={essDraft}
              onChange={(e) => setEssDraft(e.target.value)}
              placeholder="Ajouter un indispensable..."
            />
            <button type="submit" className="mini-add-btn" disabled={!essDraft.trim()}>
              <Plus size={16} />
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
