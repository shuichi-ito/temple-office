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
  today: '今月',
  previous: '前',
  next: '次',
  month: '月',
  week: '週',
  day: '日',
  agenda: '一覧',
  noEventsInRange: 'この期間の予定はありません',
  showMore: (count: number) => `+${count}件`,
};

// カスタムツールバー: 年月セレクタ + 前/今月/次ボタン
function CustomToolbar({ date, onNavigate }: { date: Date; onNavigate: (action: 'PREV' | 'NEXT' | 'TODAY' | 'DATE', date?: Date) => void }) {
  const year = date.getFullYear();
  const month = date.getMonth(); // 0-indexed

  // 年の選択肢: 現在年の前後5年
  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: 11 }, (_, i) => currentYear - 5 + i);

  const handleYearChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newDate = new Date(Number(e.target.value), month, 1);
    onNavigate('DATE', newDate);
  };

  const handleMonthChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newDate = new Date(year, Number(e.target.value), 1);
    onNavigate('DATE', newDate);
  };

  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => onNavigate('PREV')}
          className="rounded border bg-white px-3 py-1 text-sm hover:bg-gray-100"
        >
          前
        </button>
        <button
          type="button"
          onClick={() => onNavigate('TODAY')}
          className="rounded border bg-white px-3 py-1 text-sm hover:bg-gray-100"
        >
          今月
        </button>
        <button
          type="button"
          onClick={() => onNavigate('NEXT')}
          className="rounded border bg-white px-3 py-1 text-sm hover:bg-gray-100"
        >
          次
        </button>
      </div>
      <div className="flex items-center gap-1 text-sm">
        <select
          value={year}
          onChange={handleYearChange}
          className="rounded border px-2 py-1"
        >
          {years.map((y) => (
            <option key={y} value={y}>{y}年</option>
          ))}
        </select>
        <select
          value={month}
          onChange={handleMonthChange}
          className="rounded border px-2 py-1"
        >
          {Array.from({ length: 12 }, (_, i) => (
            <option key={i} value={i}>{i + 1}月</option>
          ))}
        </select>
      </div>
    </div>
  );
}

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
        views={['month']}
        components={{
          toolbar: (props) => (
            <CustomToolbar date={props.date as Date} onNavigate={props.onNavigate} />
          ),
        }}
        eventPropGetter={eventStyleGetter}
        onSelectEvent={handleSelectEvent}
        messages={messages}
        popup
        culture="ja"
      />
    </div>
  );
}
