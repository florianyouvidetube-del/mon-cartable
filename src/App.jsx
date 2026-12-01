import React, { useState, useEffect, useMemo } from 'react';
import { loadState, saveState, DEFAULT_STATE } from './utils/storage';
import { getDefaultBagDateYMD } from './utils/dates';
import { buildLessonsFromWeeklyTemplate } from './data/demoTimetable';
import { apiEcoleDirecteTimetable, apiPronoteRefresh } from './utils/api';

import OnboardingConnect from './components/OnboardingConnect';
import SuppliesWizard from './components/SuppliesWizard';
import DailyBagView from './components/DailyBagView';
import SubjectsManager from './components/SubjectsManager';
import ScheduleManager from './components/ScheduleManager';
import TempItemModal from './components/TempItemModal';
import ShareInstallModal from './components/ShareInstallModal';
import BottomNav from './components/BottomNav';

export default function App() {
  const [state, setState] = useState(() => loadState());
  const [activeTab, setActiveTab] = useState('bag');
  const [selectedDate, setSelectedDate] = useState(() => getDefaultBagDateYMD());
  const [selectedPeriod, setSelectedPeriod] = useState(() => state.defaultPeriod || 'both');
  const [showTempModal, setShowTempModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [syncing, setSyncing] = useState(false);
  const [toast, setToast] = useState('');

  // Persist to localStorage
  useEffect(() => {
    saveState(state);
  }, [state]);

  // Capture PWA install prompt
  useEffect(() => {
    const handler = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  // Register Service Worker
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
  }, []);

  // Keep demo/manual lessons fresh across weeks if weeklyTemplate exists
  useEffect(() => {
    if (state.weeklyTemplate && state.stage === 'app') {
      const rebuilt = buildLessonsFromWeeklyTemplate(state.weeklyTemplate, 21);
      setState((prev) => ({ ...prev, lessons: rebuilt }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function showToast(msg) {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  }

  // Unique sorted subjects from lessons + saved supplies
  const allSubjects = useMemo(() => {
    const set = new Set();
    state.lessons.forEach((l) => {
      if (l.subject) set.add(l.subject);
    });
    Object.keys(state.suppliesBySubject || {}).forEach((s) => set.add(s));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'fr'));
  }, [state.lessons, state.suppliesBySubject]);

  function handleConnected({ account, lessons, weeklyTemplate }) {
    setState((prev) => ({
      ...prev,
      account,
      lessons,
      weeklyTemplate,
      stage: 'wizard',
      lastSyncedAt: new Date().toISOString(),
    }));
  }

  function handleWizardComplete({ suppliesBySubject, essentials }) {
    setState((prev) => ({
      ...prev,
      suppliesBySubject,
      essentials,
      stage: 'app',
    }));
    setActiveTab('bag');
    showToast('Fournitures enregistrées ! Ton cartable est prêt.');
  }

  function handleSelectPeriod(period) {
    setSelectedPeriod(period);
    setState((prev) => ({ ...prev, defaultPeriod: period }));
  }

  const checkBucketKey = `${selectedDate}|${selectedPeriod}`;
  const currentCheckedItems = state.checkedMap[checkBucketKey] || {};

  function handleToggleCheck(itemKey) {
    setState((prev) => {
      const bucket = { ...(prev.checkedMap[checkBucketKey] || {}) };
      bucket[itemKey] = !bucket[itemKey];
      return {
        ...prev,
        checkedMap: {
          ...prev.checkedMap,
          [checkBucketKey]: bucket,
        },
      };
    });
  }

  function handleResetChecks() {
    setState((prev) => {
      const nextMap = { ...prev.checkedMap };
      delete nextMap[checkBucketKey];
      return { ...prev, checkedMap: nextMap };
    });
  }

  function handleAddTempItem(item) {
    setState((prev) => ({
      ...prev,
      tempItems: [...prev.tempItems, item],
    }));
    setSelectedDate(item.date);
    showToast(`« ${item.label} » ajouté pour cette date.`);
  }

  function handleDeleteTempItem(id) {
    setState((prev) => ({
      ...prev,
      tempItems: prev.tempItems.filter((t) => t.id !== id),
    }));
  }

  function handleUpdateSubjectSupplies(subject, items) {
    setState((prev) => ({
      ...prev,
      suppliesBySubject: {
        ...prev.suppliesBySubject,
        [subject]: items,
      },
    }));
  }

  function handleUpdateWeeklyTemplate(nextTemplate) {
    const lessons = buildLessonsFromWeeklyTemplate(nextTemplate, 21);
    setState((prev) => ({
      ...prev,
      weeklyTemplate: nextTemplate,
      lessons,
    }));
    showToast('Emploi du temps mis à jour.');
  }

  async function handleSync() {
    if (!state.account || syncing) return;
    setSyncing(true);
    try {
      if (state.account.provider === 'ecoledirecte') {
        const res = await apiEcoleDirecteTimetable({
          token: state.account.token,
          studentId: state.account.studentId,
        });
        setState((prev) => ({
          ...prev,
          lessons: res.lessons || prev.lessons,
          lastSyncedAt: new Date().toISOString(),
        }));
        showToast('Emploi du temps ÉcoleDirecte actualisé !');
      } else if (state.account.provider === 'pronote' && state.account.auth) {
        const res = await apiPronoteRefresh(state.account.auth);
        setState((prev) => ({
          ...prev,
          account: { ...prev.account, auth: res.auth },
          lessons: res.lessons || prev.lessons,
          lastSyncedAt: new Date().toISOString(),
        }));
        showToast('Emploi du temps Pronote actualisé !');
      }
    } catch (err) {
      showToast(err.message || 'Session expirée, reconnecte ton compte.');
    } finally {
      setSyncing(false);
    }
  }

  function handleSwitchAccount() {
    setState((prev) => ({
      ...DEFAULT_STATE,
      suppliesBySubject: prev.suppliesBySubject,
      essentials: prev.essentials,
      tempItems: prev.tempItems,
      stage: 'connect',
    }));
  }

  async function handleInstallPrompt() {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    setDeferredPrompt(null);
    setShowShareModal(false);
  }

  return (
    <div className="app-shell">
      {state.stage === 'connect' && (
        <OnboardingConnect
          onConnected={handleConnected}
          onOpenShare={() => setShowShareModal(true)}
        />
      )}

      {state.stage === 'wizard' && (
        <SuppliesWizard
          subjects={allSubjects.length ? allSubjects : ['Français', 'Mathématiques']}
          initialSupplies={state.suppliesBySubject}
          initialEssentials={state.essentials}
          onComplete={handleWizardComplete}
          onCancel={() =>
            setState((prev) => ({
              ...prev,
              stage: prev.account ? 'app' : 'connect',
            }))
          }
        />
      )}

      {state.stage === 'app' && (
        <>
          <main className="main-scroll">
            {activeTab === 'bag' && (
              <DailyBagView
                account={state.account}
                selectedDate={selectedDate}
                onSelectDate={setSelectedDate}
                selectedPeriod={selectedPeriod}
                onSelectPeriod={handleSelectPeriod}
                lessons={state.lessons}
                suppliesBySubject={state.suppliesBySubject}
                essentials={state.essentials}
                showEssentials={state.showEssentials}
                tempItems={state.tempItems}
                checkedItems={currentCheckedItems}
                onToggleCheck={handleToggleCheck}
                onResetChecks={handleResetChecks}
                onOpenTempModal={() => setShowTempModal(true)}
                onDeleteTempItem={handleDeleteTempItem}
                onOpenShare={() => setShowShareModal(true)}
                onSync={handleSync}
                syncing={syncing}
              />
            )}

            {activeTab === 'subjects' && (
              <SubjectsManager
                subjects={allSubjects}
                suppliesBySubject={state.suppliesBySubject}
                essentials={state.essentials}
                showEssentials={state.showEssentials}
                tempItems={state.tempItems}
                onUpdateSubjectSupplies={handleUpdateSubjectSupplies}
                onUpdateEssentials={(essentials) =>
                  setState((prev) => ({ ...prev, essentials }))
                }
                onToggleShowEssentials={(showEssentials) =>
                  setState((prev) => ({ ...prev, showEssentials }))
                }
                onRerunWizard={() => setState((prev) => ({ ...prev, stage: 'wizard' }))}
                onOpenTempModal={() => setShowTempModal(true)}
                onDeleteTempItem={handleDeleteTempItem}
              />
            )}

            {activeTab === 'schedule' && (
              <ScheduleManager
                account={state.account}
                weeklyTemplate={state.weeklyTemplate}
                lastSyncedAt={state.lastSyncedAt}
                syncing={syncing}
                onSync={handleSync}
                onUpdateWeeklyTemplate={handleUpdateWeeklyTemplate}
                onSwitchAccount={handleSwitchAccount}
                onOpenShare={() => setShowShareModal(true)}
              />
            )}
          </main>

          <BottomNav activeTab={activeTab} onChangeTab={setActiveTab} />
        </>
      )}

      {showTempModal && (
        <TempItemModal
          defaultDate={selectedDate}
          defaultPeriod={selectedPeriod}
          onClose={() => setShowTempModal(false)}
          onAdd={handleAddTempItem}
        />
      )}

      {showShareModal && (
        <ShareInstallModal
          deferredPrompt={deferredPrompt}
          onInstallPrompt={handleInstallPrompt}
          onClose={() => setShowShareModal(false)}
        />
      )}

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
