// 楽観的ロック（updatedAt ベース競合検出）のテスト
import { describe, it, expect } from 'vitest';
import { assertNotStale, OptimisticLockError } from './optimistic-lock';

describe('assertNotStale', () => {
  const baseDate = new Date('2025-03-15T10:30:00.000Z');

  it('タイムスタンプが一致する場合は例外をスローしない', () => {
    expect(() => assertNotStale(baseDate, new Date('2025-03-15T10:30:00.000Z'))).not.toThrow();
  });

  it('clientUpdatedAt が ISO 文字列でも一致すれば例外なし', () => {
    expect(() => assertNotStale(baseDate, '2025-03-15T10:30:00.000Z')).not.toThrow();
  });

  it('タイムスタンプが不一致の場合は OptimisticLockError をスロー', () => {
    const staleDate = new Date('2025-03-15T09:00:00.000Z');
    expect(() => assertNotStale(baseDate, staleDate)).toThrow(OptimisticLockError);
  });

  it('エラーメッセージが正しい', () => {
    const staleDate = new Date('2025-03-15T09:00:00.000Z');
    expect(() => assertNotStale(baseDate, staleDate)).toThrow(
      '他のユーザーがデータを更新しました。最新のデータを確認してください。'
    );
  });

  it('1ミリ秒の差でも不一致として検出する', () => {
    const slightlyOff = new Date('2025-03-15T10:30:00.001Z');
    expect(() => assertNotStale(baseDate, slightlyOff)).toThrow(OptimisticLockError);
  });

  it('clientUpdatedAt が ISO 文字列で不一致の場合もスロー', () => {
    expect(() => assertNotStale(baseDate, '2025-03-15T09:00:00.000Z')).toThrow(OptimisticLockError);
  });
});
