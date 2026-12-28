import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampVolume,
  getHapticPattern,
  getSoundProfileParams,
  HAPTIC_INTENSITIES,
  SOUND_PROFILES,
  triggerHaptic,
} from './feedback';

test('SOUND_PROFILES exposes classic, soft, crisp, and retro presets in Portuguese', () => {
  assert.deepEqual(
    SOUND_PROFILES.map((p) => p.id),
    ['classic', 'soft', 'crisp', 'retro']
  );
  assert.ok(SOUND_PROFILES.every((p) => p.name.length > 0));
});

test('HAPTIC_INTENSITIES exposes light, medium, and strong levels', () => {
  assert.deepEqual(
    HAPTIC_INTENSITIES.map((p) => p.id),
    ['light', 'medium', 'strong']
  );
});

test('clampVolume keeps values safely inside 0..1 and guards NaN', () => {
  assert.equal(clampVolume(-0.4), 0);
  assert.equal(clampVolume(0), 0);
  assert.equal(clampVolume(0.65), 0.65);
  assert.equal(clampVolume(2.5), 1);
  assert.equal(clampVolume(Number.NaN), 0.75);
});

test('getSoundProfileParams scales gain by clamped volume and differentiates profiles', () => {
  const classic = getSoundProfileParams('classic', 0.8);
  const muted = getSoundProfileParams('classic', 0);
  const soft = getSoundProfileParams('soft', 0.8);
  const crisp = getSoundProfileParams('crisp', 0.8);
  const retro = getSoundProfileParams('retro', 0.8);

  assert.equal(muted.gainScale, 0);
  assert.ok(classic.gainScale > 0);
  assert.ok(soft.filterFreqScale < classic.filterFreqScale);
  assert.ok(crisp.filterFreqScale > classic.filterFreqScale);
  assert.equal(retro.toneType, 'square');
  assert.notEqual(classic.toneType, 'square');
});

test('getHapticPattern returns gentle escalating durations for light, medium, and strong', () => {
  const lightMove = getHapticPattern('move', 'light') as number;
  const medMove = getHapticPattern('move', 'medium') as number;
  const strongMove = getHapticPattern('move', 'strong') as number;

  assert.ok(lightMove > 0 && lightMove < medMove && medMove < strongMove);

  const foundation = getHapticPattern('foundation', 'light');
  assert.ok(Array.isArray(foundation) && foundation.length === 3);

  const victory = getHapticPattern('victory', 'medium');
  assert.ok(Array.isArray(victory) && victory.length >= 5);
});

test('triggerHaptic respects enabled flag and invokes vibrate callback safely', () => {
  let lastPattern: number | number[] | null = null;
  const mockVibrate = (pattern: number | number[]) => {
    lastPattern = pattern;
    return true;
  };

  assert.equal(triggerHaptic('move', false, 'light', mockVibrate), false);
  assert.equal(lastPattern, null);

  assert.equal(triggerHaptic('move', true, 'medium', mockVibrate), true);
  assert.equal(lastPattern, getHapticPattern('move', 'medium'));

  // Missing vibrate API must safely return false without throwing
  assert.equal(triggerHaptic('draw', true, 'light', undefined), false);

  // Throwing vibrate API must be swallowed cleanly
  assert.equal(
    triggerHaptic('move', true, 'light', () => {
      throw new Error('Blocked');
    }),
    false
  );
});
