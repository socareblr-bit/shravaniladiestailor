import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getShopStatus } from './shopHours.ts';

describe('shopHours', () => {
  it('accurately reports Sunday closing at 8:00 PM IST', () => {
    // Sunday 2026-12-27 12:00 UTC = 17:30 IST (open, closes 8:00 PM)
    const sunOpen = new Date('2026-12-27T12:00:00Z');
    const stOpen = getShopStatus(sunOpen);
    assert.equal(stOpen.isOpen, true);
    assert.equal(stOpen.detail, 'Closes 8:00 PM IST');

    // Sunday 2026-12-27 15:00 UTC = 20:30 IST (closed!)
    const sunClosed = new Date('2026-12-27T15:00:00Z');
    const stClosed = getShopStatus(sunClosed);
    assert.equal(stClosed.isOpen, false);
    assert.equal(stClosed.detail, 'Opens Monday at 10:00 AM IST');
  });

  it('accurately reports weekday open until 9:00 PM IST', () => {
    // Monday 2026-12-28 15:00 UTC = 20:30 IST (open, closes 9:00 PM)
    const monEvening = new Date('2026-12-28T15:00:00Z');
    const st = getShopStatus(monEvening);
    assert.equal(st.isOpen, true);
    assert.equal(st.detail, 'Closes 9:00 PM IST');
  });

  it('reports morning closed before 10:00 AM IST', () => {
    // Tuesday 2026-12-29 03:30 UTC = 09:00 IST
    const tueMorning = new Date('2026-12-29T03:30:00Z');
    const st = getShopStatus(tueMorning);
    assert.equal(st.isOpen, false);
    assert.equal(st.detail, 'Opens today at 10:00 AM IST');
  });
});
