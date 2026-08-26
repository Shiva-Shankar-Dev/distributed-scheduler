/**
 * SSE (Server-Sent Events) Live Stream Broadcaster
 * Streams real-time job updates, queue metrics, and worker heartbeats to the Web Dashboard.
 */

const clients = new Set();

function handleSseConnection(req, res) {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.flushHeaders();

  // Send initial connected confirmation
  res.write(`data: ${JSON.stringify({ type: 'CONNECTED', timestamp: new Date().toISOString() })}\n\n`);

  clients.add(res);

  req.on('close', () => {
    clients.delete(res);
  });
}

function broadcastEvent(eventType, payload) {
  const data = JSON.stringify({ type: eventType, payload, timestamp: new Date().toISOString() });
  for (const client of clients) {
    client.write(`data: ${data}\n\n`);
  }
}

module.exports = {
  handleSseConnection,
  broadcastEvent
};
