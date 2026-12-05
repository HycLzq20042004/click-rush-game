(function (root) {
  const fields = "id,username,friend_code,avatar,best_score,cottage_layout,farm_state";
  const pickMessage=code=>({not_ripe:"This crop is still growing.",already_stolen:"You already picked this crop.",nothing_left:"The remaining harvest belongs to your friend.",not_friends:"Add this farmer as a friend first."}[code] || "This bed is empty.");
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
    let logs=[];
    let rows = [], profiles = new Map(), online = new Set(), tab = "Friends", note = "";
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
      owner = id; channel = null; request++; rows = []; profiles = new Map(); online = new Set(); logs=[]; note = ""; tab = "Friends";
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
        const people = ids.length ? checked(await api.from("profiles").select("id,username,avatar,best_score,farm_state").in("id", ids)) : [];
        const history=checked(await api.from("farm_steal_logs").select("id,owner_id,thief_id,thief_username,crop_id,created_at").or("owner_id.eq."+id+",thief_id.eq."+id).order("created_at",{ascending:false}).limit(10));
        if (ticket !== request) return;
        logs=history;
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
    async function visit(id,showFarm=false) {
      const self = owner;
      try {
        const api = await account.getClient();
        const person = checked(await api.from("profiles").select(fields).eq("id",id).single());
        if (self === owner && cottage.visit(person,showFarm)) return;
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
        panel.replaceChildren(element("p","Guest journal"),button("Sign In",() => {
          ui.closeMenu(); query("[data-account-open]").click();
        })); return;
      }
      const copy = button("Code: "+me.friend_code,async () => {
        try { await navigator.clipboard.writeText(me.friend_code); note = "Friend code copied."; }
        catch { note = "Your friend code is " + me.friend_code + "."; }
        paint();
      });
      const input = document.createElement("input");
      input.maxLength = 20; input.placeholder = "Username or Code"; input.setAttribute("aria-label",input.placeholder);
      const form = document.createElement("form");
      const submit = element("button","Add");
      form.append(input,submit); form.onsubmit = e => { e.preventDefault(); add(input.value); };
      const tabs = element("div",""); tabs.className = "friend-tabs";
      for (const name of ["Friends","Requests","Farm Log"]) {
        const b = button(name,() => { tab = name; paint(); refresh(); });
        if(name==="Requests" && rows.some(row=>relationship(row,owner)==="incoming")) b.dataset.notice="";
        if(name==="Farm Log"){
          const recent=logs.find(l=>l.owner_id===owner),key="br."+owner+".farm-log";
          if(recent && tab===name)root.BirdRush.storage.defaultStorage.setItem(key,recent.id);
          else if(recent && root.BirdRush.storage.defaultStorage.getItem(key)!==recent.id)b.dataset.notice="";
        }
        b.setAttribute("aria-pressed",String(tab === name)); tabs.append(b);
      }
      const refreshButton = button("↻",refresh);
      refreshButton.setAttribute("aria-label","Refresh");
      const list = element("div",""); list.className = "friend-list";
      if(tab==="Farm Log") for(const log of logs){
        const incoming=log.owner_id===owner, other=incoming?log.thief_id:log.owner_id;
        const name=root.BirdRush.config.farmCrops[log.crop_id]?.name || "crop";
        const mins=Math.max(0,Math.floor((Date.now()-Date.parse(log.created_at))/60000));
        const card=element("article",(incoming?log.thief_username+" took":"You picked")+" 1x "+name+" · "+(mins?mins+"m ago":"just now"));
        card.prepend(root.BirdRush.art.picture(profiles.get(other)?.avatar || "classic"));
        if(profiles.has(other))card.append(button("Visit Farm",()=>visit(other,true)));list.append(card);
      }
      else for (const row of rows) {
        const relation = relationship(row,owner);
        if (!relation || (relation === "friend") !== (tab === "Friends")) continue;
        const id = row.requester_id === owner ? row.addressee_id : row.requester_id;
        const person = profiles.get(id); if (!person) continue;
        const card = element("article",""), details = element("div","");
        const avatar = Object.hasOwn(root.BirdRush.config.avatarOptions,person.avatar) ? person.avatar : "classic";
        card.append(root.BirdRush.art.picture(avatar));
        details.append(element("strong",person.username),element("small",relation === "friend" ? "Best · " + (Number(person.best_score)||0) : relation === "incoming" ? "Wants to be friends" : "Request sent"));
        card.append(details);
        if (relation === "friend") {
          const badge = element("small",""); badge.dataset.friendOnline = id;
          if(person.farm_state?.plots?.some(p=>p && ["ripe","growing"].includes(p.status) && Date.now()>=p.ripeAt && p.stolenCount<p.maxSteals && !p.stolenBy?.includes(owner)))card.append(element("strong","Ripe!"));
          card.append(button("Visit Farm",()=>visit(id,true)),badge,button("Cottage",() => visit(id)),button("Duel",duel));
        } else if (relation === "incoming") card.append(button("Accept",() => respond(row,true)),button("Decline",() => respond(row,false)));
        list.append(card);
      }
      if (!list.childElementCount) list.append(element("p",tab==="Farm Log"?"No visits yet":tab === "Requests" ? "No requests yet" : "No friends yet"));
      const msg = element("p",note); msg.setAttribute("role","status");
      const header = element("header",""); header.append(tabs,copy,refreshButton);
      panel.replaceChildren(header,...(tab==="Friends" ? [form] : []),list,msg); paintPresence();
    }
    function open(container) { panel = container; reset(); paint(); refresh(); }
    window.addEventListener("pagehide", () => { if (channel) { client.removeChannel(channel).catch(()=>{}); channel=null; owner=""; } });
    window.addEventListener("pageshow", reset);
    return {open,reset,visit};
  }
  const api = {relationship,pickMessage,create};
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.BirdRush.friends = api;
})(globalThis);
