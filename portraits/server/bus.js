// In-process pub/sub keyed by event id. Subscribers receive (type, data).
function createBus() {
  const subs = new Map(); // eventId -> Set<fn>
  return {
    publish(eventId, type, data) {
      for (const fn of [...(subs.get(eventId) || [])]) {
        try { fn(type, data); } catch (e) { console.error('bus subscriber failed:', e); }
      }
    },
    subscribe(eventId, fn) {
      if (!subs.has(eventId)) subs.set(eventId, new Set());
      subs.get(eventId).add(fn);
      return () => {
        const set = subs.get(eventId);
        if (!set) return;
        set.delete(fn);
        if (!set.size) subs.delete(eventId);
      };
    },
  };
}

module.exports = { createBus };
