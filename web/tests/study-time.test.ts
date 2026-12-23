import test from 'node:test';
import assert from 'node:assert/strict';
import { SUBJECTS } from '../src/domain/onboarding';
import { addStudyMinutes, formatHours, isActive, parseStudyLog, STANDARD_HOURS, summarizeStudyTime } from '../src/domain/study-time';

test('全11科目に予備校の標準学習時間がある', () => {
  for (const subject of SUBJECTS) assert.ok(STANDARD_HOURS[subject.id] > 0, subject.id);
  assert.equal(STANDARD_HOURS.bookkeeping, 450);
  assert.equal(STANDARD_HOURS['corporation-tax'], 600);
});

test('1分ずつ足すと科目と日ごとに積み上がり、1日24時間を超えない', () => {
  let log = addStudyMinutes({}, 'bookkeeping', '2026-12-21');
  log = addStudyMinutes(log, 'bookkeeping', '2026-12-21');
  log = addStudyMinutes(log, 'bookkeeping', '2026-12-22', 30);
  log = addStudyMinutes(log, 'income-tax', '2026-12-22', 5);
  assert.deepEqual(log, { bookkeeping: { '2026-12-21': 2, '2026-12-22': 30 }, 'income-tax': { '2026-12-22': 5 } });
  assert.equal(addStudyMinutes({}, 'bookkeeping', '2026-12-21', 5000).bookkeeping?.['2026-12-21'], 1440);
  assert.deepEqual(addStudyMinutes(log, 'bookkeeping', 'not-a-day'), log);
  assert.deepEqual(addStudyMinutes(log, 'bookkeeping', '2026-12-21', 0), log);
});

test('保存データの読み込みは壊れた値や知らない科目を捨てる', () => {
  assert.deepEqual(parseStudyLog(null), {});
  assert.deepEqual(parseStudyLog('{broken'), {});
  assert.deepEqual(parseStudyLog('[]'), {});
  const raw = JSON.stringify({ bookkeeping: { '2026-12-21': 30, 'x': 3, '2026-12-22': -1, '2026-12-23': 1.5, '2026-12-24': 9999 }, unknown: { '2026-12-21': 3 }, 'income-tax': [] });
  assert.deepEqual(parseStudyLog(raw), { bookkeeping: { '2026-12-21': 30, '2026-12-24': 1440 } });
});

test('画面が見えていて、最後の操作から5分以内のときだけ勉強中と数える', () => {
  const now = 10_000_000;
  assert.equal(isActive(now - 60_000, now, true), true);
  assert.equal(isActive(now - 5 * 60_000, now, true), true);
  assert.equal(isActive(now - 5 * 60_000 - 1, now, true), false);
  assert.equal(isActive(now, now, false), false);
});

test('標準時間に対する割合を出し、半分以内なら時間効率2倍の線の内側', () => {
  const log = { bookkeeping: { '2026-12-20': 60 * 200, '2026-12-21': 45 } };
  const summary = summarizeStudyTime(log, 'bookkeeping', '2026-12-21');
  assert.equal(summary.totalMinutes, 12045);
  assert.equal(summary.todayMinutes, 45);
  assert.equal(summary.standardHours, 450);
  assert.equal(summary.targetShare, 0.5);
  assert.ok(Math.abs(summary.shareOfStandard - 12045 / 60 / 450) < 1e-12);
  assert.equal(summary.withinTarget, true);
  assert.equal(summarizeStudyTime({ bookkeeping: { '2026-12-21': 60 * 226 } }, 'bookkeeping', '2026-12-21').withinTarget, false);
  assert.equal(summarizeStudyTime({}, 'liquor-tax', '2026-12-21').totalMinutes, 0);
});

test('時間の表示は「何時間何分」', () => {
  assert.equal(formatHours(0), '0分');
  assert.equal(formatHours(45), '45分');
  assert.equal(formatHours(120), '2時間');
  assert.equal(formatHours(125), '2時間5分');
});
