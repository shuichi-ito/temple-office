'use client';

import { useMemo, useCallback } from 'react';
import { Calendar, dateFnsLocalizer, type View } from 'react-big-calendar';
import { format, parse, startOfWeek, getDay } from 'date-fns';
import { ja } from 'date-fns/locale/ja';
import 'react-big-calendar/lib/css/react-big-calendar.css';

const locales = { ja };

const localizer = dateFnsLocalizer({
  format,
  parse,
  startOfWeek: () => startOfWeek(new Date(), { locale: ja }),
  getDay,
  locales,
});

// 種別ごとの色
const typeColors: Record<string, string> = {
  monthly: '#3b82f6',    // 青 - 月参り
  nenka: '#ef4444',      // 赤 - 年回法要
  sevendays: '#f59e0b',  // 黄 - 七日法要
  hyakkaichi: '#8b5cf6', // 紫 - 百箇日
  custom: '#6b7280',     // グレー - その他
};

type ScheduleEvent = {
  id: string;
  title: string;
  start: Date;
  end: Date;
  scheduleType: string;
  isCompleted: boolean;
  isActive: boolean;
};

type ScheduleItem = {
  id: string;
  scheduledDate: string;
  scheduledTime: string | null;
  label: string;
  scheduleType: string;
  isActive: boolean;
  isCompleted: boolean;
  parishioner: { id: string; familyName: string; givenName: string | null } | null;
  deceased: { id: string; secularName: string } | null;
};

type Props = {
  schedules: ScheduleItem[];
  currentDate: Date;
  onNavigate: (date: Date) => void;
  onSelectEvent: (id: string) => void;
  view: View;
  onViewChange: (view: View) => void;
};

const messages = {
  today: '今日',
  previous: '前',
  next: '次',
  month: '月',
  week: '週',
  day: '日',
  agenda: '一覧',
  noEventsInRange: 'この期間の予定はありません',
  showMore: (count: number) => `+${count}件`,
};

export function ScheduleCalendar({
  schedules,
  currentDate,
  onNavigate,
  onSelectEvent,
  view,
  onViewChange,
}: Props) {
  const events: ScheduleEvent[] = useMemo(
    () =>
      schedules.map((s) => {
        const date = new Date(s.scheduledDate);
        // 門徒名＋ラベルをタイトルに
        const parishionerName = s.parishioner
          ? `${s.parishioner.familyName}${s.parishioner.givenName ? ` ${s.parishioner.givenName}` : ''}`
          : '';
        const timePrefix = s.scheduledTime ? `${s.scheduledTime} ` : '';
        const title = parishionerName ? `${timePrefix}${parishionerName} ${s.label}` : `${timePrefix}${s.label}`;

        return {
          id: s.id,
          title,
          start: date,
          end: date,
          scheduleType: s.scheduleType,
          isCompleted: s.isCompleted,
          isActive: s.isActive,
        };
      }),
    [schedules]
  );

  const eventStyleGetter = useCallback((event: ScheduleEvent) => {
    const bgColor = typeColors[event.scheduleType] ?? '#6b7280';
    const style: React.CSSProperties = {
      backgroundColor: bgColor,
      borderRadius: '3px',
      opacity: event.isActive ? (event.isCompleted ? 0.6 : 1) : 0.35,
      color: 'white',
      border: 'none',
      fontSize: '0.75rem',
      padding: '1px 4px',
    };
    // 完了済みは打消し線
    if (event.isCompleted) {
      style.textDecoration = 'line-through';
    }
    return { style };
  }, []);

  const handleSelectEvent = useCallback(
    (event: ScheduleEvent) => {
      onSelectEvent(event.id);
    },
    [onSelectEvent]
  );

  return (
    <div style={{ height: 650 }}>
      <Calendar
        localizer={localizer}
        events={events}
        startAccessor="start"
        endAccessor="end"
        date={currentDate}
        onNavigate={onNavigate}
        view={view}
        onView={onViewChange}
        views={['month', 'week', 'day']}
        eventPropGetter={eventStyleGetter}
        onSelectEvent={handleSelectEvent}
        messages={messages}
        popup
        culture="ja"
      />
    </div>
  );
}
