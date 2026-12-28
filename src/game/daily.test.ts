import test from 'node:test'
import assert from 'node:assert/strict'
import {
  buildDailyShareText,
  formatCountdownPt,
  formatDailyDatePt,
  formatDailyShortPt,
  getDailyChallengeInfo,
  getDailyChallengeSeed,
  getDailyDateKey,
  getDailyHistorySummaries,
  getDailyStreak,
  getDayAttempts,
  getMsUntilNextDaily,
  hashDateKey,
  MAX_DAILY_ATTEMPTS,
  normalizeDailyStore,
  recordDailyAttempt,
} from './daily'
import { dealGame } from './rules'
import { solveKlondike } from './solver'

test('getDailyDateKey uses UTC YYYY-MM-DD consistently across timezones', () => {
  assert.equal(getDailyDateKey(new Date('2026-12-28T00:01:00Z')), '2026-12-28')
  assert.equal(getDailyDateKey(new Date('2026-12-28T23:59:59Z')), '2026-12-28')
  assert.equal(getDailyDateKey(new Date('2026-01-05T12:00:00-03:00')), '2026-01-05')
})

test('hashDateKey and getDailyChallengeSeed are deterministic and produce solvable deals', () => {
  assert.equal(hashDateKey('2026-12-28'), hashDateKey('2026-12-28'))
  assert.notEqual(hashDateKey('2026-12-28'), hashDateKey('2026-12-29'))

  const seedA = getDailyChallengeSeed('2026-12-28')
  const seedB = getDailyChallengeSeed('2026-12-28')
  assert.equal(seedA, seedB)
  assert.ok(Number.isInteger(seedA) && seedA > 0)

  const info = getDailyChallengeInfo(new Date('2026-12-28T12:00:00Z'))
  assert.equal(info.dateKey, '2026-12-28')
  assert.equal(info.seed, seedA)
  assert.equal(info.drawCount, 1)

  // Deal generated from the daily seed is reproducible and solvable
  const deal1 = dealGame(1, seedA)
  const deal2 = dealGame(1, seedB)
  assert.deepEqual(
    deal1.tableau.map((col) => col.map((c) => c.id)),
    deal2.tableau.map((col) => col.map((c) => c.id)),
  )
  const check = solveKlondike(deal1, 2600, 160)
  assert.equal(check.solvable, true)
})

test('recordDailyAttempt tracks personal best time/moves and caps stored records', () => {
  let store = normalizeDailyStore(null)

  const first = recordDailyAttempt(
    store,
    {
      dateKey: '2026-12-28',
      seed: 12345,
      elapsedSeconds: 180,
      moves: 110,
      score: 620,
      undoCount: 2,
    },
    new Date('2026-12-28T10:00:00Z'),
  )
  store = first.store
  assert.equal(first.isNewBestTime, true)
  assert.equal(first.isNewBestMoves, true)

  const second = recordDailyAttempt(
    store,
    {
      dateKey: '2026-12-28',
      seed: 12345,
      elapsedSeconds: 145,
      moves: 115,
      score: 640,
      undoCount: 0,
    },
    new Date('2026-12-28T11:00:00Z'),
  )
  store = second.store
  assert.equal(second.isNewBestTime, true)
  assert.equal(second.isNewBestMoves, false)

  const third = recordDailyAttempt(
    store,
    {
      dateKey: '2026-12-28',
      seed: 12345,
      elapsedSeconds: 160,
      moves: 96,
      score: 680,
      undoCount: 0,
    },
    new Date('2026-12-28T12:00:00Z'),
  )
  store = third.store
  assert.equal(third.isNewBestTime, false)
  assert.equal(third.isNewBestMoves, true)

  const byTime = getDayAttempts(store, '2026-12-28', 'time')
  assert.deepEqual(
    byTime.map((r) => r.elapsedSeconds),
    [145, 160, 180],
  )

  const byMoves = getDayAttempts(store, '2026-12-28', 'moves')
  assert.deepEqual(
    byMoves.map((r) => r.moves),
    [96, 110, 115],
  )

  for (let i = 0; i < MAX_DAILY_ATTEMPTS + 10; i++) {
    store = recordDailyAttempt(
      store,
      {
        dateKey: '2026-12-20',
        seed: 999,
        elapsedSeconds: 200 + i,
        moves: 100,
        score: 500,
        undoCount: 0,
      },
      new Date('2026-12-20T12:00:00Z'),
    ).store
  }
  assert.equal(store.attempts.length, MAX_DAILY_ATTEMPTS)
})

test('getDailyStreak counts consecutive completed days ending today or yesterday', () => {
  let store = normalizeDailyStore(null)
  const dates = ['2026-12-24', '2026-12-25', '2026-12-27', '2026-12-28']
  for (const dateKey of dates) {
    store = recordDailyAttempt(
      store,
      {
        dateKey,
        seed: 100,
        elapsedSeconds: 120,
        moves: 90,
        score: 700,
        undoCount: 0,
      },
      new Date(`${dateKey}T12:00:00Z`),
    ).store
  }

  assert.deepEqual(getDailyStreak(store, '2026-12-28'), {
    currentStreak: 2,
    bestStreak: 2,
    totalDaysWon: 4,
  })

  // Before completing Dec 29, the 2-day streak through Dec 28 stays alive
  assert.deepEqual(getDailyStreak(store, '2026-12-29'), {
    currentStreak: 2,
    bestStreak: 2,
    totalDaysWon: 4,
  })

  // After skipping Dec 29, currentStreak resets to 0 on Dec 30
  assert.deepEqual(getDailyStreak(store, '2026-12-30'), {
    currentStreak: 0,
    bestStreak: 2,
    totalDaysWon: 4,
  })
})

test('getDailyHistorySummaries, formatting helpers, countdown, and share text work cleanly', () => {
  let store = normalizeDailyStore(null)
  store = recordDailyAttempt(
    store,
    { dateKey: '2026-12-28', seed: 1010, elapsedSeconds: 150, moves: 98, score: 650, undoCount: 1 },
    new Date('2026-12-28T08:00:00Z'),
  ).store
  store = recordDailyAttempt(
    store,
    {
      dateKey: '2026-12-28',
      seed: 1010,
      elapsedSeconds: 112,
      moves: 104,
      score: 710,
      undoCount: 0,
    },
    new Date('2026-12-28T09:00:00Z'),
  ).store
  store = recordDailyAttempt(
    store,
    {
      dateKey: '2026-12-27',
      seed: 1011,
      elapsedSeconds: 190,
      moves: 120,
      score: 590,
      undoCount: 3,
    },
    new Date('2026-12-27T09:00:00Z'),
  ).store

  const summaries = getDailyHistorySummaries(store)
  assert.equal(summaries.length, 2)
  assert.equal(summaries[0].dateKey, '2026-12-28')
  assert.equal(summaries[0].attempts, 2)
  assert.equal(summaries[0].bestTimeSeconds, 112)
  assert.equal(summaries[0].bestMoves, 98)
  assert.equal(summaries[0].hasNoUndoWin, true)
  assert.equal(summaries[1].hasNoUndoWin, false)

  assert.equal(formatDailyShortPt('2026-12-28'), '28 dez')
  assert.equal(formatDailyDatePt('2026-12-28'), '28 de dezembro de 2026')

  const msLeft = getMsUntilNextDaily(new Date('2026-12-28T21:30:00Z'))
  assert.equal(formatCountdownPt(msLeft), '02h 30m')

  const info = getDailyChallengeInfo(new Date('2026-12-28T12:00:00Z'))
  const bestToday = getDayAttempts(store, '2026-12-28', 'time')[0]
  const share = buildDailyShareText(info, bestToday)
  assert.match(share, /Desafio Diário/)
  assert.match(share, /28\/12\/2026/)
  assert.match(share, /01:52/)
  assert.match(share, /104 jogadas/)
  assert.match(share, /Sem desfazer/)
})
