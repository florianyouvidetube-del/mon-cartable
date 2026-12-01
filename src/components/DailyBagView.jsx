import React, { useMemo } from 'react';
import {
  Sun,
  Sunset,
  CalendarDays,
  Plus,
  Check,
  Trash2,
  RotateCcw,
  RefreshCw,
  Share2,
  Clock,
  Sparkles,
  CheckCircle2,
  Backpack,
} from 'lucide-react';
import { formatFrenchDate, getUpcomingDays } from '../utils/dates';
import { getSubjectMeta } from '../data/defaultSupplies';

export default function DailyBagView({
  account,
  selectedDate,
  onSelectDate,
  selectedPeriod,
  onSelectPeriod,
  lessons,
  suppliesBySubject,
  essentials,
  showEssentials,
  tempItems,
  checkedItems,
  onToggleCheck,
  onResetChecks,
  onOpenTempModal,
  onDeleteTempItem,
  onOpenShare,
  onSync,
  syncing,
}) {
  const upcomingDays = useMemo(() => getUpcomingDays(7), []);

  // Days that have temporary items (for indicator dots)
  const tempDatesSet = useMemo(() => {
    const s = new Set();
    tempItems.forEach((t) => s.add(t.date));
    return s;
  }, [tempItems]);

  // All lessons for the selected date
  const dayLessons = useMemo(() => {
    return lessons.filter((l) => l.date === selectedDate);
  }, [lessons, selectedDate]);

  // Filtered lessons for the selected period
  const filteredLessons = useMemo(() => {
    if (selectedPeriod === 'both') return dayLessons;
    return dayLessons.filter((l) => l.period === selectedPeriod);
  }, [dayLessons, selectedPeriod]);

  // Active (non-canceled) subjects grouped with period info
  const subjectGroups = useMemo(() => {
    const map = new Map();
    filteredLessons.forEach((l) => {
      if (l.canceled) return;
      const existing = map.get(l.subject);
      if (!existing) {
        map.set(l.subject, {
          subject: l.subject,
          periods: new Set([l.period]),
          times: [`${l.startTime}`],
          supplies: suppliesBySubject[l.subject] || [],
        });
      } else {
        existing.periods.add(l.period);
        existing.times.push(l.startTime);
      }
    });
    return Array.from(map.values());
  }, [filteredLessons, suppliesBySubject]);

  // Temporary items matching selected date & period
  const activeTempItems = useMemo(() => {
    return tempItems.filter((item) => {
      if (item.date !== selectedDate) return false;
      if (selectedPeriod === 'both') return true;
      return item.period === 'both' || item.period === selectedPeriod;
    });
  }, [tempItems, selectedDate, selectedPeriod]);

  // Count total checkable items
  const allCheckKeys = useMemo(() => {
    const keys = [];
    activeTempItems.forEach((t) => keys.push(`temp:${t.id}`));
    subjectGroups.forEach((g) => {
      if (g.supplies.length === 0) {
        keys.push(`subj-empty:${g.subject}`);
      } else {
        g.supplies.forEach((item) => keys.push(`subj:${g.subject}:${item}`));
      }
    });
    if (showEssentials && (subjectGroups.length > 0 || activeTempItems.length > 0)) {
      essentials.forEach((item) => keys.push(`ess:${item}`));
    }
    return keys;
  }, [activeTempItems, subjectGroups, essentials, showEssentials]);

  const checkedCount = allCheckKeys.filter((k) => checkedItems[k]).length;
  const totalCount = allCheckKeys.length;
  const isAllReady = totalCount > 0 && checkedCount === totalCount;
  const progressPct = totalCount > 0 ? Math.round((checkedCount / totalCount) * 100) : 0;

  const canSync = account?.provider === 'ecoledirecte' || account?.provider === 'pronote';

  function periodBadgeLabel(periodsSet) {
    const hasM = periodsSet.has('morning');
    const hasA = periodsSet.has('afternoon');
    if (hasM && hasA) return 'Matin & Après-midi';
    if (hasM) return 'Matin';
    return 'Après-midi';
  }

  return (
    <div className="tab-content">
      {/* Top App Bar */}
      <header className="app-header">
        <div>
          <div className="header-brand">
            <Backpack size={19} className="brand-accent" />
            <h1>MonCartable</h1>
          </div>
          <p className="header-sub">{account?.studentName || 'Mon espace'}</p>
        </div>

        <div className="header-actions">
          {canSync && (
            <button
              type="button"
              className="icon-btn"
              onClick={onSync}
              disabled={syncing}
              title="Actualiser l’emploi du temps"
            >
              <RefreshCw size={18} className={syncing ? 'spin' : ''} />
            </button>
          )}
          <button
            type="button"
            className="icon-text-btn"
            onClick={onOpenShare}
          >
            <Share2 size={15} />
            <span>Partager</span>
          </button>
        </div>
      </header>

      {/* Date Strip */}
      <section className="date-section">
        <div className="date-header-row">
          <strong className="date-title">{formatFrenchDate(selectedDate)}</strong>
          <label className="date-picker-trigger" title="Choisir une autre date">
            <CalendarDays size={16} />
            <span>Autre date</span>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => e.target.value && onSelectDate(e.target.value)}
            />
          </label>
        </div>

        <div className="days-strip">
          {upcomingDays.map((d) => {
            const active = d.ymd === selectedDate;
            const hasTemp = tempDatesSet.has(d.ymd);
            return (
              <button
                key={d.ymd}
                type="button"
                className={`day-pill ${active ? 'active' : ''} ${d.isWeekend ? 'weekend' : ''}`}
                onClick={() => onSelectDate(d.ymd)}
              >
                <span className="day-short">{d.shortDay}</span>
                <span className="day-num">{d.dayNum}</span>
                {hasTemp && <span className="day-dot" />}
              </button>
            );
          })}
        </div>

        {/* Period selector: Matin / Après-midi / Les deux */}
        <div className="segmented-control period-control">
          <button
            type="button"
            className={selectedPeriod === 'morning' ? 'active' : ''}
            onClick={() => onSelectPeriod('morning')}
          >
            <Sun size={15} /> Matin
          </button>
          <button
            type="button"
            className={selectedPeriod === 'afternoon' ? 'active' : ''}
            onClick={() => onSelectPeriod('afternoon')}
          >
            <Sunset size={15} /> Après-midi
          </button>
          <button
            type="button"
            className={selectedPeriod === 'both' ? 'active' : ''}
            onClick={() => onSelectPeriod('both')}
          >
            Les deux
          </button>
        </div>
      </section>

      {/* Progress Card */}
      {totalCount > 0 && (
        <section className={`progress-card ${isAllReady ? 'ready' : ''}`}>
          <div className="progress-card-top">
            <div className="progress-title">
              {isAllReady ? (
                <>
                  <CheckCircle2 size={20} />
                  <strong>Cartable prêt !</strong>
                </>
              ) : (
                <>
                  <strong>
                    {checkedCount} / {totalCount} affaires dans le cartable
                  </strong>
                </>
              )}
            </div>
            {checkedCount > 0 && (
              <button
                type="button"
                className="reset-checks-btn"
                onClick={onResetChecks}
                title="Tout décocher"
              >
                <RotateCcw size={14} /> Réinitialiser
              </button>
            )}
          </div>
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${progressPct}%` }} />
          </div>
        </section>
      )}

      {/* Courses summary pill bar */}
      {filteredLessons.length > 0 && (
        <section className="courses-strip-card">
          <div className="section-row-between">
            <span className="section-mini-title">
              <Clock size={13} /> Cours prévus ({filteredLessons.filter((l) => !l.canceled).length})
            </span>
          </div>
          <div className="courses-scroll">
            {filteredLessons.map((lesson) => {
              const meta = getSubjectMeta(lesson.subject);
              return (
                <div
                  key={lesson.id}
                  className={`course-chip ${lesson.canceled ? 'canceled' : ''}`}
                >
                  <span
                    className="subject-dot"
                    style={{ backgroundColor: lesson.canceled ? '#9CA3AF' : meta.color }}
                  />
                  <div className="course-chip-text">
                    <strong>{lesson.subject}</strong>
                    <span>
                      {lesson.startTime}–{lesson.endTime}
                      {lesson.room ? ` · ${lesson.room}` : ''}
                      {lesson.canceled ? ' · Annulé' : ''}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Temporary items section + Add button */}
      <section className="checklist-section">
        <div className="section-row-between">
          <h2 className="section-title">À mettre dans le cartable</h2>
          <button
            type="button"
            className="btn-temp-add"
            onClick={onOpenTempModal}
          >
            <Plus size={15} /> Ajout ponctuel
          </button>
        </div>

        {/* Temporary date-specific items */}
        {activeTempItems.length > 0 && (
          <div className="subject-card temp-card">
            <div className="subject-card-head">
              <div className="subject-card-title">
                <Sparkles size={16} className="temp-icon" />
                <strong>Ajouts ponctuels pour cette date</strong>
              </div>
              <span className="period-tag tag-amber">Temporaire</span>
            </div>

            <div className="check-list">
              {activeTempItems.map((item) => {
                const key = `temp:${item.id}`;
                const checked = Boolean(checkedItems[key]);
                return (
                  <div key={item.id} className={`check-row ${checked ? 'checked' : ''}`}>
                    <button
                      type="button"
                      className="check-main"
                      onClick={() => onToggleCheck(key)}
                    >
                      <span className={`checkbox ${checked ? 'checked' : ''}`}>
                        {checked && <Check size={13} strokeWidth={3} />}
                      </span>
                      <div className="check-text">
                        <span>{item.label}</span>
                        {item.note && <small>{item.note}</small>}
                      </div>
                    </button>
                    <button
                      type="button"
                      className="row-delete-btn"
                      onClick={() => onDeleteTempItem(item.id)}
                      aria-label="Supprimer"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Subject supply cards */}
        {subjectGroups.length === 0 && activeTempItems.length === 0 ? (
          <div className="empty-card">
            <p className="empty-title">Aucun cours sur ce créneau</p>
            <p className="muted">
              Profite-en ! Tu peux quand même ajouter un rappel ponctuel pour cette date
              si tu dois apporter quelque chose de spécial.
            </p>
            <button type="button" className="btn-secondary" onClick={onOpenTempModal}>
              <Plus size={16} /> Ajouter un objet pour cette date
            </button>
          </div>
        ) : (
          subjectGroups.map((group) => {
            const meta = getSubjectMeta(group.subject);
            return (
              <div key={group.subject} className="subject-card">
                <div className="subject-card-head">
                  <div className="subject-card-title">
                    <span
                      className="subject-dot"
                      style={{ backgroundColor: meta.color }}
                    />
                    <strong>{group.subject}</strong>
                  </div>
                  <span className="period-tag">{periodBadgeLabel(group.periods)}</span>
                </div>

                {group.supplies.length === 0 ? (
                  <div className="check-list">
                    {(() => {
                      const key = `subj-empty:${group.subject}`;
                      const checked = Boolean(checkedItems[key]);
                      return (
                        <div className={`check-row ${checked ? 'checked' : ''}`}>
                          <button
                            type="button"
                            className="check-main"
                            onClick={() => onToggleCheck(key)}
                          >
                            <span className={`checkbox ${checked ? 'checked' : ''}`}>
                              {checked && <Check size={13} strokeWidth={3} />}
                            </span>
                            <div className="check-text">
                              <span className="muted">Affaires de {group.subject}</span>
                            </div>
                          </button>
                        </div>
                      );
                    })()}
                  </div>
                ) : (
                  <div className="check-list">
                    {group.supplies.map((item) => {
                      const key = `subj:${group.subject}:${item}`;
                      const checked = Boolean(checkedItems[key]);
                      return (
                        <div key={key} className={`check-row ${checked ? 'checked' : ''}`}>
                          <button
                            type="button"
                            className="check-main"
                            onClick={() => onToggleCheck(key)}
                          >
                            <span className={`checkbox ${checked ? 'checked' : ''}`}>
                              {checked && <Check size={13} strokeWidth={3} />}
                            </span>
                            <div className="check-text">
                              <span>{item}</span>
                            </div>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })
        )}

        {/* Everyday essentials */}
        {showEssentials && essentials.length > 0 && (subjectGroups.length > 0 || activeTempItems.length > 0) && (
          <div className="subject-card">
            <div className="subject-card-head">
              <div className="subject-card-title">
                <span className="subject-dot" style={{ backgroundColor: '#64748B' }} />
                <strong>Indispensables</strong>
              </div>
              <span className="period-tag">Tous les jours</span>
            </div>
            <div className="check-list">
              {essentials.map((item) => {
                const key = `ess:${item}`;
                const checked = Boolean(checkedItems[key]);
                return (
                  <div key={key} className={`check-row ${checked ? 'checked' : ''}`}>
                    <button
                      type="button"
                      className="check-main"
                      onClick={() => onToggleCheck(key)}
                    >
                      <span className={`checkbox ${checked ? 'checked' : ''}`}>
                        {checked && <Check size={13} strokeWidth={3} />}
                      </span>
                      <div className="check-text">
                        <span>{item}</span>
                      </div>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
