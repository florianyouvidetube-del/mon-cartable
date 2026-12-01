import React, { useState } from 'react';
import {
  RefreshCw,
  LogOut,
  Plus,
  Trash2,
  Share2,
  GraduationCap,
  BookOpen,
  Sparkles,
} from 'lucide-react';
import { WEEKDAY_NAMES } from '../utils/dates';
import { getSubjectMeta } from '../data/defaultSupplies';

export default function ScheduleManager({
  account,
  weeklyTemplate,
  lastSyncedAt,
  syncing,
  onSync,
  onUpdateWeeklyTemplate,
  onSwitchAccount,
  onOpenShare,
}) {
  const [selectedDay, setSelectedDay] = useState(1); // 1 = Lundi
  const [newSubject, setNewSubject] = useState('');
  const [newStart, setNewStart] = useState('08:00');
  const [newEnd, setNewEnd] = useState('09:00');
  const [newRoom, setNewRoom] = useState('');

  const isConnectedProvider =
    account?.provider === 'ecoledirecte' || account?.provider === 'pronote';

  const daySlots = weeklyTemplate ? weeklyTemplate[selectedDay] || [] : [];

  function handleAddClass(e) {
    e.preventDefault();
    const subj = newSubject.trim();
    if (!subj || !weeklyTemplate) return;
    const nextDaySlots = [
      ...daySlots,
      {
        subject: subj,
        startTime: newStart,
        endTime: newEnd,
        room: newRoom.trim(),
      },
    ].sort((a, b) => a.startTime.localeCompare(b.startTime));

    onUpdateWeeklyTemplate({
      ...weeklyTemplate,
      [selectedDay]: nextDaySlots,
    });
    setNewSubject('');
    setNewRoom('');
  }

  function handleRemoveClass(idx) {
    if (!weeklyTemplate) return;
    const nextDaySlots = daySlots.filter((_, i) => i !== idx);
    onUpdateWeeklyTemplate({
      ...weeklyTemplate,
      [selectedDay]: nextDaySlots,
    });
  }

  return (
    <div className="tab-content">
      <header className="app-header">
        <div>
          <h1>Emploi du temps</h1>
          <p className="header-sub">Compte connecté et réglages</p>
        </div>
        <button type="button" className="icon-text-btn" onClick={onOpenShare}>
          <Share2 size={15} />
          <span>Partager</span>
        </button>
      </header>

      {/* Account Card */}
      <section className="manager-section">
        <div className="card account-card">
          <div className="account-card-top">
            <div
              className={`provider-badge ${
                account?.provider === 'ecoledirecte'
                  ? 'badge-ed'
                  : account?.provider === 'pronote'
                  ? 'badge-pn'
                  : 'badge-demo'
              }`}
            >
              {account?.provider === 'ecoledirecte' ? (
                <GraduationCap size={20} />
              ) : account?.provider === 'pronote' ? (
                <BookOpen size={20} />
              ) : (
                <Sparkles size={20} />
              )}
            </div>
            <div>
              <strong>{account?.studentName || 'Élève'}</strong>
              <p className="muted">
                {account?.provider === 'ecoledirecte'
                  ? 'Connecté à ÉcoleDirecte'
                  : account?.provider === 'pronote'
                  ? 'Connecté à Pronote'
                  : 'Mode Démo / Emploi du temps manuel'}
              </p>
              {account?.schoolName && <small className="muted">{account.schoolName}</small>}
            </div>
          </div>

          {lastSyncedAt && (
            <p className="sync-meta">
              Dernière synchro : {new Date(lastSyncedAt).toLocaleString('fr-FR')}
            </p>
          )}

          <div className="account-actions">
            {isConnectedProvider && (
              <button
                type="button"
                className="btn-secondary"
                onClick={onSync}
                disabled={syncing}
              >
                <RefreshCw size={15} className={syncing ? 'spin' : ''} />
                {syncing ? 'Actualisation…' : 'Actualiser les cours'}
              </button>
            )}
            <button type="button" className="btn-outline-danger" onClick={onSwitchAccount}>
              <LogOut size={15} /> Changer de compte
            </button>
          </div>
        </div>
      </section>

      {/* Weekly Manual Editor (available in Demo / Manual mode) */}
      {weeklyTemplate ? (
        <section className="manager-section">
          <h2 className="section-title">Modifier mon emploi du temps type</h2>
          <div className="weekday-tabs">
            {WEEKDAY_NAMES.map((d) => (
              <button
                key={d.id}
                type="button"
                className={selectedDay === d.id ? 'active' : ''}
                onClick={() => setSelectedDay(d.id)}
              >
                {d.label.slice(0, 3)}
              </button>
            ))}
          </div>

          <div className="card schedule-day-card">
            {daySlots.length === 0 ? (
              <p className="muted" style={{ padding: '8px 0' }}>
                Aucun cours le {WEEKDAY_NAMES.find((d) => d.id === selectedDay)?.label}.
              </p>
            ) : (
              <div className="schedule-list">
                {daySlots.map((slot, idx) => {
                  const meta = getSubjectMeta(slot.subject);
                  return (
                    <div key={`${slot.subject}-${slot.startTime}-${idx}`} className="schedule-row">
                      <span className="subject-dot" style={{ backgroundColor: meta.color }} />
                      <div className="schedule-row-info">
                        <strong>{slot.subject}</strong>
                        <span>
                          {slot.startTime} – {slot.endTime}
                          {slot.room ? ` · Salle ${slot.room}` : ''}
                        </span>
                      </div>
                      <button
                        type="button"
                        className="row-delete-btn"
                        onClick={() => handleRemoveClass(idx)}
                        aria-label="Supprimer ce cours"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            <form className="add-class-form" onSubmit={handleAddClass}>
              <input
                type="text"
                value={newSubject}
                onChange={(e) => setNewSubject(e.target.value)}
                placeholder="Matière (ex: Français, Maths...)"
                required
              />
              <div className="add-class-row">
                <input
                  type="time"
                  value={newStart}
                  onChange={(e) => setNewStart(e.target.value)}
                  required
                />
                <input
                  type="time"
                  value={newEnd}
                  onChange={(e) => setNewEnd(e.target.value)}
                  required
                />
                <input
                  type="text"
                  value={newRoom}
                  onChange={(e) => setNewRoom(e.target.value)}
                  placeholder="Salle"
                />
              </div>
              <button type="submit" className="btn-secondary" disabled={!newSubject.trim()}>
                <Plus size={16} /> Ajouter un cours ce jour
              </button>
            </form>
          </div>
        </section>
      ) : (
        <section className="manager-section">
          <div className="card muted-box">
            Ton emploi du temps est synchronisé automatiquement avec{' '}
            <strong>
              {account?.provider === 'ecoledirecte' ? 'ÉcoleDirecte' : 'Pronote'}
            </strong>
            . Les cours annulés ou déplacés se mettent à jour dès que tu cliques sur « Actualiser ».
          </div>
        </section>
      )}
    </div>
  );
}
