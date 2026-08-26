/**
 * Retry Policy Backoff Calculator
 * Supports Fixed, Linear, and Exponential backoff strategies with optional jitter.
 */

function calculateNextRetryTime(attemptNumber, policy = {}) {
  const strategy = policy.strategy || 'EXPONENTIAL';
  const initialInterval = policy.initial_interval_ms || 1000;
  const maxInterval = policy.max_interval_ms || 60000;
  const backoffFactor = policy.backoff_factor || 2.0;

  let delayMs = initialInterval;

  switch (strategy) {
    case 'FIXED':
      delayMs = initialInterval;
      break;

    case 'LINEAR':
      delayMs = initialInterval * attemptNumber;
      break;

    case 'EXPONENTIAL':
    default:
      delayMs = initialInterval * Math.pow(backoffFactor, attemptNumber - 1);
      break;
  }

  // Add random jitter (10-20%) to avoid thundering herd problem
  const jitter = delayMs * (0.1 + Math.random() * 0.1);
  delayMs = Math.min(delayMs + jitter, maxInterval);

  const nextRunDate = new Date(Date.now() + Math.round(delayMs));
  return {
    delayMs: Math.round(delayMs),
    nextRunAt: nextRunDate.toISOString().replace('T', ' ').substring(0, 19)
  };
}

module.exports = {
  calculateNextRetryTime
};
