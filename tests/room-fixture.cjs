// Local transport for the two-browser lobby test. Match logic, timers, scoring
// and UI run unmodified on each page. No external account or room is required.
module.exports = function installRoomFixture() {
  function channel(name) {
    const bus = new BroadcastChannel(name);
    const handlers = new Map();
    const members = {};
    let localId;
    bus.onmessage = ({ data }) => {
      if (data.type === "presence") {
        const isNew = !members[data.member.clientId];
        members[data.member.clientId] = [data.member];
        if (isNew && localId) bus.postMessage({ type: "presence", member: members[localId][0] });
        handlers.get("presence:sync")?.();
      } else {
        if (window.dropPkStart && data.event === "pk-start") return;
        handlers.get("broadcast:" + data.event)?.(data);
      }
    };
    return {
      on(type, { event }, callback) { handlers.set(type + ":" + event, callback); return this; },
      subscribe(callback) { queueMicrotask(() => callback("SUBSCRIBED")); },
      async track(member) {
        localId = member.clientId;
        members[localId] = [member];
        bus.postMessage({ type: "presence", member });
      },
      presenceState: () => members,
      send: message => bus.postMessage(message),
      close() { bus.onmessage = null; bus.close(); handlers.clear(); },
    };
  }
  window.supabase = { createClient: () => {
    let active;
    return {
      channel(name) { active = channel(name); return active; },
      async removeAllChannels() { active?.close(); },
    };
  } };
};
