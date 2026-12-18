import test from 'node:test';
import assert from 'node:assert/strict';

import {
  calculateRoas,
  calculateRoi,
  parseAmount
} from '../lib/marketing-calculator';

test('ROAS calculation', () => {
  assert.equal(calculateRoas(50000,10000)?.roas,5);
  assert.equal(calculateRoas(50000,10000)?.percentage,500);
  assert.equal(calculateRoas(0,10000)?.roas,0);
  assert.equal(calculateRoas(1000,0),null);
  assert.equal(calculateRoas(1000,-5),null);
});

test('ROI calculation', () => {
  assert.equal(calculateRoi(50000,35000)?.roi.toFixed(2),'42.86');
  assert.equal(calculateRoi(50000,35000)?.profit,15000);
  assert.equal(calculateRoi(50000,35000)?.margin,30);
  assert.equal(calculateRoi(5000,10000)?.roi,-50);
  assert.equal(calculateRoi(10000,10000)?.roi,0);
  assert.equal(calculateRoi(10000,0),null);
});

test('Amount validation', () => {
  for (const value of ['', '-5', 'NaN', '1e5', '1.234']) {
    assert.equal(parseAmount(value),null);
  }

  assert.equal(parseAmount('0'),0);
  assert.equal(parseAmount('100.50'),100.5);
});
