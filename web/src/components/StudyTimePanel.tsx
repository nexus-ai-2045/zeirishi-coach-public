'use client';

import { useEffect, useRef, useState } from 'react';
import type { SubjectId } from '../domain/onboarding';
import { localDay } from '../domain/topic-progress';
import { addStudyMinutes, formatHours, isActive, parseStudyLog, STANDARD_HOURS_SOURCE, STUDY_TIME_STORAGE_KEY,
  summarizeStudyTime, type StudyLog } from '../domain/study-time';
import styles from './StudyTimePanel.module.css';

const TICK_MS = 60 * 1000;

function readLog(): StudyLog {
  try { return parseStudyLog(localStorage.getItem(STUDY_TIME_STORAGE_KEY)); } catch { return {}; }
}

export function useStudyTimer(subjectId: SubjectId | null): StudyLog {
  const [log, setLog] = useState<StudyLog>({});
  const lastInput = useRef(Date.now());
  useEffect(() => { setLog(readLog()); }, []);
  useEffect(() => {
    const touch = () => { lastInput.current = Date.now(); };
    const events = ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const;
    events.forEach(name => window.addEventListener(name, touch, { passive: true }));
    return () => events.forEach(name => window.removeEventListener(name, touch));
  }, []);
  useEffect(() => {
    if (!subjectId) return;
    const timer = window.setInterval(() => {
      const now = Date.now();
      if (!isActive(lastInput.current, now, document.visibilityState === 'visible')) return;
      const next = addStudyMinutes(readLog(), subjectId, localDay(new Date(now)));
      try { localStorage.setItem(STUDY_TIME_STORAGE_KEY, JSON.stringify(next)); } catch { return; }
      setLog(next);
    }, TICK_MS);
    return () => window.clearInterval(timer);
  }, [subjectId]);
  return log;
}

export function StudyTimePanel({ log, subjectId, subjectLabel }: { log: StudyLog; subjectId: SubjectId; subjectLabel: string }) {
  const summary = summarizeStudyTime(log, subjectId, localDay(new Date()));
  const percent = (value: number) => `${(value * 100).toFixed(1)}%`;
  const fill = Math.min(summary.shareOfStandard, 1);
  return <section className={styles.panel} aria-labelledby="study-time-heading">
    <h2 id="study-time-heading">{subjectLabel}の勉強時間</h2>
    <p className={styles.total}><strong>{formatHours(summary.totalMinutes)}</strong> · 今日 {formatHours(summary.todayMinutes)}</p>
    <div className={styles.bar} role="img" aria-label={`予備校の標準${summary.standardHours}時間のうち${percent(summary.shareOfStandard)}`}>
      <span className={styles.fill} style={{ width: `${fill * 100}%` }} />
      <span className={styles.line} style={{ left: `${summary.targetShare * 100}%` }} />
    </div>
    <p>予備校の標準学習時間 {summary.standardHours}時間のうち {percent(summary.shareOfStandard)}。
      {summary.withinTarget ? '半分の線より手前です。' : '半分の線を超えました。'}</p>
    <p>標準の半分（{summary.standardHours * summary.targetShare}時間）までに模試の目標点へ届けば、時間効率2倍です。</p>
    <p className={styles.note}>画面を開いて操作している時間だけを数えます（5分操作がないと止まります）。記録はこのブラウザーに保存します。
      <a href={STANDARD_HOURS_SOURCE} target="_blank" rel="noopener noreferrer">標準時間の出典</a></p>
  </section>;
}
