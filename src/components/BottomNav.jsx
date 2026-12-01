import React from 'react';
import { Backpack, BookMarked, CalendarClock } from 'lucide-react';

export default function BottomNav({ activeTab, onChangeTab }) {
  return (
    <nav className="bottom-nav" aria-label="Navigation principale">
      <button
        type="button"
        className={`nav-item ${activeTab === 'bag' ? 'active' : ''}`}
        onClick={() => onChangeTab('bag')}
      >
        <Backpack size={21} />
        <span>Cartable</span>
      </button>
      <button
        type="button"
        className={`nav-item ${activeTab === 'subjects' ? 'active' : ''}`}
        onClick={() => onChangeTab('subjects')}
      >
        <BookMarked size={21} />
        <span>Matières</span>
      </button>
      <button
        type="button"
        className={`nav-item ${activeTab === 'schedule' ? 'active' : ''}`}
        onClick={() => onChangeTab('schedule')}
      >
        <CalendarClock size={21} />
        <span>Emploi du temps</span>
      </button>
    </nav>
  );
}
