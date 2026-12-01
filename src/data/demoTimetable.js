// 1 = Lundi, 2 = Mardi, 3 = Mercredi, 4 = Jeudi, 5 = Vendredi
export const DEMO_WEEKLY_SCHEDULE = {
  1: [
    { subject: 'Français', startTime: '08:00', endTime: '09:00', room: 'B102' },
    { subject: 'Mathématiques', startTime: '09:00', endTime: '10:00', room: 'A204' },
    { subject: 'Histoire-Géo', startTime: '10:15', endTime: '11:15', room: 'C105' },
    { subject: 'Anglais', startTime: '11:15', endTime: '12:15', room: 'B208' },
    { subject: 'SVT', startTime: '13:30', endTime: '15:00', room: 'Labo 2' },
    { subject: 'EPS', startTime: '15:15', endTime: '17:00', room: 'Gymnase' },
  ],
  2: [
    { subject: 'Mathématiques', startTime: '08:00', endTime: '09:00', room: 'A204' },
    { subject: 'Physique-Chimie', startTime: '09:00', endTime: '10:30', room: 'Labo 1' },
    { subject: 'Français', startTime: '10:45', endTime: '11:45', room: 'B102' },
    { subject: 'Espagnol', startTime: '13:30', endTime: '14:30', room: 'B201' },
    { subject: 'Technologie', startTime: '14:30', endTime: '16:00', room: 'Salle Info' },
  ],
  3: [
    { subject: 'Français', startTime: '08:00', endTime: '09:00', room: 'B102' },
    { subject: 'Histoire-Géo', startTime: '09:00', endTime: '10:00', room: 'C105' },
    { subject: 'Anglais', startTime: '10:15', endTime: '11:15', room: 'B208' },
    { subject: 'Arts Plastiques', startTime: '11:15', endTime: '12:15', room: 'Atelier' },
  ],
  4: [
    { subject: 'Mathématiques', startTime: '08:00', endTime: '09:30', room: 'A204' },
    { subject: 'SVT', startTime: '09:45', endTime: '10:45', room: 'Labo 2' },
    { subject: 'Espagnol', startTime: '10:45', endTime: '11:45', room: 'B201' },
    { subject: 'Français', startTime: '13:30', endTime: '14:30', room: 'B102' },
    { subject: 'Physique-Chimie', startTime: '14:30', endTime: '15:30', room: 'Labo 1' },
    { subject: 'Musique', startTime: '15:45', endTime: '16:45', room: 'Salle M1' },
  ],
  5: [
    { subject: 'Histoire-Géo', startTime: '08:00', endTime: '09:00', room: 'C105' },
    { subject: 'Anglais', startTime: '09:00', endTime: '10:00', room: 'B208' },
    { subject: 'Mathématiques', startTime: '10:15', endTime: '11:15', room: 'A204' },
    { subject: 'Français', startTime: '11:15', endTime: '12:15', room: 'B102' },
    { subject: 'EPS', startTime: '13:30', endTime: '15:30', room: 'Stade' },
  ],
};

function toYMD(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function buildLessonsFromWeeklyTemplate(weeklySchedule, daysAhead = 21) {
  const lessons = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  for (let offset = -3; offset <= daysAhead; offset++) {
    const date = new Date(today.getTime() + offset * 86400000);
    const dayOfWeek = date.getDay(); // 0=Sun, 1=Mon...
    const slots = weeklySchedule[dayOfWeek] || [];
    const ymd = toYMD(date);

    slots.forEach((slot, idx) => {
      const startHour = parseInt((slot.startTime || '08:00').split(':')[0], 10);
      lessons.push({
        id: `tpl-${ymd}-${idx}-${slot.subject}`,
        subject: slot.subject,
        date: ymd,
        startTime: slot.startTime,
        endTime: slot.endTime,
        period: startHour < 13 ? 'morning' : 'afternoon',
        room: slot.room || '',
        teacher: slot.teacher || '',
        canceled: false,
      });
    });
  }

  return lessons.sort((a, b) =>
    `${a.date}T${a.startTime}`.localeCompare(`${b.date}T${b.startTime}`)
  );
}
