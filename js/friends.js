(function (root) {
  const fields = "id,username,friend_code,avatar,best_score,cottage_layout";
  function relationship(row, me) {
    if (!row || row.requester_id === row.addressee_id ||
        ![row.addressee_id, row.requester_id].includes(me)) return "";
    if (row.status === "accepted") return "friend";
    if (row.status === "pending") return row.addressee_id === me ? "incoming" : "outgoing";
    return "";
  }
  function create({ modes, ui }) {
    const { account, cottage } = modes;
    const query = selector => document.querySelector(selector);
    let owner = "", channel, client, panel, request = 0;
    let rows = [], profiles = new Map(), online = new Set(), tab = "Friends List", note = "";
    const element = (type, text) => ui.element(type, "", text);
    const button = (label, action) => {
      const b = element("button", label);
      b.type = "button";
      b.onclick = action;
      return b;
    };
    function checked(result) {
      if (result.error) throw result.error;
      return result.data;
    }
    function visible() {
      return panel && query("#menuOverlay").dataset.menu === "friends" && !query("#menuOverlay").classList.contains("hidden");
    }
    function reset() {
      const id = account.profile()?.id || "";
      if (id === owner) return;
      const previous = channel;
      if (previous) client.removeChannel(previous).catch(() => {});
      owner = id; channel = null; request++; rows = []; profiles = new Map(); online = new Set(); note = ""; tab = "Friends List";
      if (!id) return;
      account.getClient().then(api => {
        if (owner !== id) return;
        client = api;
        const room = api.channel("bird-rush-cottage-presence", {config:{presence:{key:id}}});
        channel = room;
        room.on("presence", {event:"sync"}, () => {
          if (channel !== room) return;
          online = new Set(Object.keys(room.presenceState()));
          if (visible()) paintPresence();
        }).subscribe(status => {
          if (channel !== room) return;
          if (status === "SUBSCRIBED") room.track({at: Date.now()}).catch(() => {});
          else { online.clear(); if (visible()) paintPresence(); }
        });
      }).catch(() => {});
    }
    function paintPresence() {
      for (const badge of panel.querySelectorAll("[data-friend-online]")) {
        const here = online.has(badge.dataset.friendOnline);
        badge.textContent = here ? "● Online" : "○ Away";
        badge.dataset.here = String(here);
      }
    }
    async function refresh() {
      if (!owner) return;
      const ticket = ++request, id = owner;
      try {
        const api = await account.getClient();
        const links = checked(await api.from("friendships").select("requester_id,addressee_id,status")
          .or("requester_id.eq." + id + ",addressee_id.eq." + id));
        const ids = [...new Set(links.filter(r => relationship(r,id)).map(r => r.requester_id === id ? r.addressee_id : r.requester_id))];
        const people = ids.length ? checked(await api.from("profiles").select("id,username,avatar,best_score").in("id", ids)) : [];
        if (ticket !== request) return;
        rows = links; profiles = new Map(people.map(p => [p.id,p]));
      } catch { if (ticket === request) note = "Village post is unavailable. Try Refresh."; }
      if (ticket === request && visible()) paint();
    }
    async function act(work, success) {
      const id = owner;
      if (!id) return;
      try {
        const message = await work(await account.getClient(), id);
        if (owner !== id) return;
        note = message || success;
      } catch { if (owner !== id) return; note = "That action could not be completed. Try Refresh."; }
      await refresh();
    }
    function add(value) {
      const code = /^BR-\d{4}$/i.test(value.trim());
      const key = code ? value.trim().toUpperCase() : root.BirdRush.account.username(value);
      if (!key) { note = "Enter a username or a friend code."; paint(); return; }
      act(async (api,id) => {
        const person = checked(await api.from("profiles").select("id").eq(code ? "friend_code" : "username",key).maybeSingle());
        if (!person) return "No player found.";
        if (person.id === id) return "That is your own cottage.";
        if (rows.some(r => relationship(r,id) && [r.requester_id,r.addressee_id].includes(person.id))) return "You already have a connection with this player.";
        checked(await api.from("friendships").insert({requester_id:id,addressee_id:person.id,status:"pending"}));
      }, "Request sent.");
    }
    function respond(row,accept) {
      if (relationship(row,owner) !== "incoming") return;
      act(async (api,id) => {
        const table = api.from("friendships");
        checked(await (accept ? table.update({status:"accepted"}) : table.delete())
          .eq("requester_id",row.requester_id).eq("addressee_id",id).eq("status","pending").select().single());
      }, accept ? "Friend added." : "Request declined.");
    }
    async function visit(id) {
      const self = owner;
      try {
        const api = await account.getClient();
        const person = checked(await api.from("profiles").select(fields).eq("id",id).single());
        if (self === owner && cottage.visit(person)) return;
      } catch {}
      note = "This cottage is unavailable right now."; if (visible()) paint();
    }
    function duel() {
      ui.closeMenu(); cottage.outings(); ui.setMode("pk");
      const code = crypto.randomUUID().slice(0,8).toUpperCase();
      ui.setRoomInputValue(code);
      const url = new URL(location.protocol === "file:" ? "https://hyclzq20042004.github.io/click-rush-game/" : location.href);
      url.search = ""; url.hash = ""; url.searchParams.set("room",code);
      ui.openMenu("online");
      navigator.clipboard?.writeText(url.href).then(() => ui.showToast("Invite link copied","")).catch(() => {});
      modes.pk.connectPkRoom();
      ui.showToast("Share room " + code, "");
    }
    function paint() {
      if (!panel) return;
      const me = account.profile();
      if (!me) {
        panel.replaceChildren(element("p","Sign in to add friends and visit their cottages."),button("Sign In",() => {
          ui.closeMenu(); query("[data-account-open]").click();
        })); return;
      }
      const copy = button("Copy code",async () => {
        try { await navigator.clipboard.writeText(me.friend_code); note = "Friend code copied."; }
        catch { note = "Your friend code is " + me.friend_code + "."; }
        paint();
      });
      const input = document.createElement("input");
      input.maxLength = 20; input.placeholder = "Username or friend code"; input.setAttribute("aria-label",input.placeholder);
      const form = document.createElement("form");
      const submit = element("button","Add Friend");
      form.append(input,submit); form.onsubmit = e => { e.preventDefault(); add(input.value); };
      const tabs = element("div",""); tabs.className = "friend-tabs";
      for (const name of ["Friends List","Requests"]) {
        const b = button(name,() => { tab = name; paint(); refresh(); });
        b.setAttribute("aria-pressed",String(tab === name)); tabs.append(b);
      }
      tabs.append(button("Refresh",refresh));
      const list = element("div",""); list.className = "friend-list";
      for (const row of rows) {
        const relation = relationship(row,owner);
        if (!relation || (relation === "friend") !== (tab === "Friends List")) continue;
        const id = row.requester_id === owner ? row.addressee_id : row.requester_id;
        const person = profiles.get(id); if (!person) continue;
        const card = element("article",""), details = element("div","");
        const avatar = Object.hasOwn(root.BirdRush.config.avatarOptions,person.avatar) ? person.avatar : "classic";
        card.append(root.BirdRush.art.picture(avatar));
        details.append(element("strong",person.username),element("small",relation === "friend" ? "Best · " + (Number(person.best_score)||0) : relation === "incoming" ? "Wants to be friends" : "Request sent"));
        card.append(details);
        if (relation === "friend") {
          const badge = element("small",""); badge.dataset.friendOnline = id;
          card.append(badge,button("Visit",() => visit(id)),button("Duel",duel));
        } else if (relation === "incoming") card.append(button("Accept",() => respond(row,true)),button("Decline",() => respond(row,false)));
        list.append(card);
      }
      if (!list.childElementCount) list.append(element("p",tab === "Requests" ? "No requests yet." : "Your friends will appear here."));
      const msg = element("p",note); msg.setAttribute("role","status");
      panel.replaceChildren(element("strong",me.username + " · " + me.friend_code),copy,form,tabs,list,msg); paintPresence();
    }
    function open(container) { panel = container; reset(); paint(); refresh(); }
    window.addEventListener("pagehide", () => { if (channel) { client.removeChannel(channel).catch(()=>{}); channel=null; owner=""; } });
    window.addEventListener("pageshow", reset);
    return {open,reset};
  }
  const api = {relationship,create};
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.BirdRush.friends = api;
})(globalThis);
