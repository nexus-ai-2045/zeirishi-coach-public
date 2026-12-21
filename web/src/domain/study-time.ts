import { SUBJECTS, type SubjectId } from './onboarding';

export const STUDY_TIME_STORAGE_KEY = 'zc-study-time-v1';
export const STANDARD_HOURS_SOURCE = 'https://www.alc.co.jp/license/zeirishi/benkyo-jikan/';
export const STANDARD_HOURS: Record<SubjectId, number> = {
  bookkeeping: 450,
  'financial-statements': 450,
  'income-tax': 600,
  'corporation-tax': 600,
  'inheritance-tax': 450,
  'consumption-tax': 350,
  'liquor-tax': 150,
  'national-tax-collection': 150,
  'inhabitant-tax': 200,
  'enterprise-tax': 200,
  'fixed-asset-tax': 250,
};
export const TARGET_EFFICIENCY = 2;
export const IDLE_LIMIT_MS = 5 * 60 * 1000;
const MINUTES_PER_DAY = 24 * 60;

export type StudyLog = Partial<Record<SubjectId, Record<string, number>>>;
export type StudyTimeSummary = {
  subjectId: SubjectId; totalMinutes: number; todayMinutes: number; standardHours: number;
  shareOfStandard: number; targetShare: number; withinTarget: boolean;
};

const isDay = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value);
const isSubject = (value: string): value is SubjectId => SUBJECTS.some(subject => subject.id === value);

export function parseStudyLog(raw: unknown): StudyLog {
  if (typeof raw !== 'string') return {};
  let data: unknown;
  try { data = JSON.parse(raw); } catch { return {}; }
  if (!data || typeof data !== 'object' || Array.isArray(data)) return {};
  const log: StudyLog = {};
  for (const [subjectId, days] of Object.entries(data)) {
    if (!isSubject(subjectId) || !days || typeof days !== 'object' || Array.isArray(days)) continue;
    const kept: Record<string, number> = {};
    for (const [day, minutes] of Object.entries(days)) {
      if (isDay(day) && typeof minutes === 'number' && Number.isInteger(minutes) && minutes > 0) kept[day] = Math.min(minutes, MINUTES_PER_DAY);
    }
    if (Object.keys(kept).length) log[subjectId] = kept;
  }
  return log;
}

export function addStudyMinutes(log: StudyLog, subjectId: SubjectId, day: string, minutes = 1): StudyLog {
  if (!isDay(day) || !Number.isInteger(minutes) || minutes <= 0) return log;
  const days = { ...log[subjectId] };
  days[day] = Math.min((days[day] ?? 0) + minutes, MINUTES_PER_DAY);
  return { ...log, [subjectId]: days };
}

export function isActive(lastInputAt: number, now: number, visible: boolean): boolean {
  return visible && now - lastInputAt <= IDLE_LIMIT_MS;
}

export function summarizeStudyTime(log: StudyLog, subjectId: SubjectId, today: string): StudyTimeSummary {
  const days = log[subjectId] ?? {};
  const totalMinutes = Object.values(days).reduce((sum, minutes) => sum + minutes, 0);
  const standardHours = STANDARD_HOURS[subjectId];
  const shareOfStandard = totalMinutes / 60 / standardHours;
  const targetShare = 1 / TARGET_EFFICIENCY;
  return { subjectId, totalMinutes, todayMinutes: days[today] ?? 0, standardHours, shareOfStandard, targetShare,
    withinTarget: shareOfStandard <= targetShare };
}

export function formatHours(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return hours ? `${hours}時間${rest ? `${rest}分` : ''}` : `${rest}分`;
}
