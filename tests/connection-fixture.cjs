// The test controls subscription acknowledgements independently of the app's clock.
module.exports = function installConnectionFixture() {
  const transport = { attempts: [], removed: [], disconnected: 0 };
  window.pkTransport = transport;
  function createClient() {
    let active;
    return {
      channel() {
        const room = {
          on() { return room; },
          subscribe(notify) { room.notify = notify; },
          async track() { return "ok"; },
          send() {},
          presenceState() { return {}; },
        };
        transport.attempts.push(room);
        active = room;
        return room;
      },
      async removeAllChannels() {
        if (active) transport.removed.push(active);
        transport.disconnected++;
      },
    };
  }
  window.supabase = { createClient };
};
