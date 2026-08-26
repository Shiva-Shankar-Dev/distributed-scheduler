import { describe, it, expect } from 'vitest';
const { calculateNextRetryTime } = require('../src/worker/retryCalculator');
const { generateAiFailureSummary } = require('../src/worker/aiSummarizer');

describe('Retry Policy & AI Diagnostics Tests', () => {
  it('Fixed strategy should maintain constant interval', () => {
    const policy = { strategy: 'FIXED', initial_interval_ms: 5000 };
    const res1 = calculateNextRetryTime(1, policy);
    const res2 = calculateNextRetryTime(3, policy);

    expect(res1.delayMs).toBeGreaterThanOrEqual(5000);
    expect(res2.delayMs).toBeGreaterThanOrEqual(5000);
  });

  it('Linear strategy should scale delay linearly with attempt count', () => {
    const policy = { strategy: 'LINEAR', initial_interval_ms: 1000 };
    const res1 = calculateNextRetryTime(1, policy);
    const res2 = calculateNextRetryTime(2, policy);

    expect(res2.delayMs).toBeGreaterThan(res1.delayMs);
  });

  it('Exponential strategy should double delay interval with jitter', () => {
    const policy = { strategy: 'EXPONENTIAL', initial_interval_ms: 1000, backoff_factor: 2.0 };
    const res1 = calculateNextRetryTime(1, policy);
    const res2 = calculateNextRetryTime(2, policy);

    expect(res2.delayMs).toBeGreaterThanOrEqual(2000);
  });

  it('AI Failure summarizer should categorize 504 Gateway Timeout correctly', () => {
    const summary = generateAiFailureSummary('HTTP 504 Gateway Timeout from target server', '', 3);
    expect(summary).toContain('Network / Gateway Timeout');
    expect(summary).toContain('Recommended Action');
  });
});
