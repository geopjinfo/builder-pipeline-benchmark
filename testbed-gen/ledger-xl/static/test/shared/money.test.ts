import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { allocate, allocateByWeights, convertMinor, formatMinor, formatMoneyWithCode, minorUnitsOf, MoneyParseError, parseMoney, sumMinor } from '../../src/shared/money.js';

describe('money helpers', () => {
  it('parses decimals into minor units without rounding', () => {
    assert.equal(parseMoney('12.34'), 1234);
    assert.equal(parseMoney('-0.5'), -50);
    assert.equal(parseMoney('1,234.56'), 123456);
    assert.equal(parseMoney('7'), 700);
    assert.equal(parseMoney('1500', 'JPY'), 1500);
    assert.equal(parseMoney('1.234', 'KWD'), 1234);
    assert.throws(() => parseMoney('1.234'), MoneyParseError);
    assert.throws(() => parseMoney('12.5', 'JPY'), /decimal places/);
    assert.throws(() => parseMoney('abc'), MoneyParseError);
    assert.throws(() => parseMoney('99999999999999999999'), /out of range/);
  });

  it('formats minor units back', () => {
    assert.equal(formatMinor(1234), '12.34');
    assert.equal(formatMinor(-5), '-0.05');
    assert.equal(formatMinor(1500, 'JPY'), '1500');
    assert.equal(formatMoneyWithCode(-123456), '-1,234.56 USD');
    assert.equal(formatMoneyWithCode(1234567, 'JPY'), '1,234,567 JPY');
    assert.equal(minorUnitsOf('EUR'), 2);
    assert.equal(minorUnitsOf('BHD'), 3);
  });

  it('allocates without losing a cent', () => {
    assert.deepEqual(allocate(100, 3), [34, 33, 33]);
    assert.deepEqual(allocate(-100, 3), [-34, -33, -33]);
    assert.deepEqual(allocate(5, 1), [5]);
    assert.throws(() => allocate(5, 0), RangeError);
    assert.deepEqual(allocateByWeights(1000, [1, 1, 1]), [334, 333, 333]);
    assert.deepEqual(allocateByWeights(100, [70, 20, 10]), [70, 20, 10]);
    assert.deepEqual(allocateByWeights(101, [1, 2]), [34, 67]);
    assert.equal(allocateByWeights(99999, [3, 5, 7, 11]).reduce((a, b) => a + b, 0), 99999);
    assert.throws(() => allocateByWeights(100, []), RangeError);
  });

  it('converts with micro rates and sums safely', () => {
    assert.equal(convertMinor(10000, 920000), 9200);
    assert.equal(convertMinor(1, 1_500_000), 2);
    assert.equal(convertMinor(-1, 1_500_000), -2);
    assert.equal(convertMinor(333, 333_333), 111);
    assert.equal(sumMinor([1, 2, 3]), 6);
    assert.throws(() => sumMinor([1.5]), RangeError);
  });
});
