/**
 * AI Failure Summarizer
 * Provides intelligent root cause diagnostics for failed jobs.
 */

function generateAiFailureSummary(errorMessage, errorStack, attemptCount) {
  let summary = `🤖 AI Diagnostic Analysis (Failed after ${attemptCount} attempts):\n`;

  const msg = (errorMessage || '').toLowerCase();
  const stack = (errorStack || '').toLowerCase();

  if (msg.includes('timeout') || msg.includes('econnreset') || msg.includes('etimedout')) {
    summary += `• Root Cause: Network / Gateway Timeout.\n• Details: Target service or database endpoint failed to respond within the expected threshold.\n• Recommended Action: Verify network connectivity, target service health, or increase job execution timeout limit.`;
  } else if (msg.includes('syntaxerror') || msg.includes('cannot read property') || msg.includes('undefined')) {
    summary += `• Root Cause: Code Runtime Null / TypeError.\n• Details: Unhandled exception in task payload processing logic.\n• Recommended Action: Inspect payload parameter structure and update task handler code before replaying.`;
  } else if (msg.includes('401') || msg.includes('403') || msg.includes('unauthorized') || msg.includes('forbidden')) {
    summary += `• Root Cause: Authentication / Authorization Failure.\n• Details: API key or token supplied in payload was rejected by downstream service.\n• Recommended Action: Refresh API secrets in configuration and retry manually.`;
  } else if (msg.includes('429') || msg.includes('rate limit')) {
    summary += `• Root Cause: downstream API Rate Limit Exceeded.\n• Details: Downstream provider throttled request execution.\n• Recommended Action: Increase queue delay interval or apply queue rate limiting.`;
  } else {
    summary += `• Root Cause: Unclassified Execution Exception.\n• Error Message: "${errorMessage || 'Unknown Error'}"\n• Recommended Action: Review stack trace logs and execute manual DLQ replay once resolved.`;
  }

  return summary;
}

module.exports = {
  generateAiFailureSummary
};
