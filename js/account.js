(function (root) {
  const username = value => /^[a-z0-9_]{3,20}$/i.test(String(value).trim()) ? String(value).trim().toLowerCase() : "";
  const validCloud = (data, storage) => data?.version === 1 && typeof data.starter === "boolean" && storage.parseSave(data.code).ok;
  const emptySave = data => data === null || (data && typeof data === "object" && !Array.isArray(data) && Object.keys(data).length === 0);
  const canMerge = (cloud, storage) => validCloud(cloud, storage) && cloud.starter;
  const friendCode = () => "BR-" + String(crypto.getRandomValues(new Uint32Array(1))[0] % 10000).padStart(4, "0");
  let loading;
  function library() {
    if (root.supabase) return Promise.resolve(root.supabase);
    if (!loading) loading = new Promise((resolve, reject) => {
      const source = document.getElementById("pkLibrary").content.querySelector("script");
      const script = document.createElement("script");
      const finish = () => {
        script.onload = script.onerror = null;
        clearTimeout(timer);
        script.remove();
        loading = null;
        if (root.supabase) resolve(root.supabase); else reject(Error("unavailable"));
      };
      const timer = setTimeout(finish, 30000);
      Object.assign(script, { src: source.src, integrity: source.integrity, crossOrigin: source.crossOrigin,
        onload: finish, onerror: finish });
      document.head.append(script);
    });
    return loading;
  }
  function create({ storage, ui, game, pk, modes }) {
    const q = s => document.querySelector(s);
    const dialog = q("[data-account-dialog]"), form = q("[data-account-form]");
    const sessionKey = "br.session";
    let client, profile, remote, timer, busy = false, applying = false, conflict = false, connected = false;
    let reopenAtHome = false;
    let status = storage.player() ? "Offline" : "Guest";
    const userId = () => storage.player();
    const meta = name => "br." + userId() + "." + name;
    function paint(message) {
      const signed = !!userId();
      q("[data-player-caption]").textContent = signed ? profile?.username || storage.getItem(meta("name")) || "Player" : "Sign In";
      q("[data-sync]").textContent = signed ? [profile?.friend_code || storage.getItem(meta("friend")), status].filter(Boolean).join(" · ") : "Guest";
      q("[data-credentials]").hidden = signed;
      q("[data-signout]").hidden = !signed;
      q("[data-use-guest]").hidden = !signed || !remote?.save_data?.starter || conflict;
      q("[data-use-cloud]").hidden = !conflict;
      q("[data-account-close]").textContent = signed ? "Close" : "Play as Guest";
      if (message !== undefined) q("[data-account-message]").textContent = message;
    }
    function changedPlayer() {
      const scene = modes.cottage?.scene();
      const invite = !document.querySelector("#challengeInvite").hidden;
      ui.restoreSettings();
      ui.initialRender();
      if (scene === "map") modes.cottage.outings(); else modes.cottage?.home();
      if (invite) ui.readChallenge(location.search);
      modes.friends?.reset();
      paint();
    }
    async function getClient() {
      const sdk = await library();
      if (!client) {
        const cfg = root.BirdRush.config.defaultSupabaseConfig;
        client = sdk.createClient(cfg.url, cfg.publishableKey, { auth: {
          storageKey: sessionKey, storage: { getItem: storage.getItem, setItem: storage.setItem, removeItem: storage.removeItem },
          detectSessionInUrl: false
        } });
      }
      return client;
    }
    function checked(result) { if (result.error) throw result.error; return result.data; }
    function snapshot(starter = false) { return { version: 1, starter, code: storage.exportSave() }; }
    function schedule(delay) {
      if (!userId() || conflict) return;
      clearTimeout(timer);
      timer = setTimeout(sync, delay);
    }
    storage.onProgress(() => {
      if (!userId() || applying) return;
      storage.setItem(meta("dirty"), "1");
      status = navigator.onLine ? "Saving…" : "Offline";
      paint();
      // Coalesce writes while guaranteeing a checkpoint during a long active farm session.
      if (!timer) schedule(650);
    });
    async function loadProfile(id, name) {
      let row = checked(await client.from("profiles").select("*").eq("id", id).maybeSingle());
      for (let i = 0; !row && i < 8; i++) {
        const result = await client.from("profiles").insert({ id, username: name, friend_code: friendCode(), avatar: "classic", best_score: 0, equipped_weapon: "starter-2", cottage_layout: [] }).select().single();
        if (result.error?.code === "23505") {
          row = checked(await client.from("profiles").select("*").eq("id", id).maybeSingle());
        } else row = checked(result);
      }
      if (!row) throw Error("profile");
      return row;
    }
    function apply(cloud, refresh = true) {
      if (!validCloud(cloud, storage)) throw Error("save");
      applying = true;
      try {
        storage.importSave(cloud.code);
        if (refresh) changedPlayer();
      } finally { applying = false; }
    }
    async function openPlayer(user) {
      const id = user.id, name = username(user.email.split("@")[0]);
      if (!name) throw Error("name");
      const nextProfile = await loadProfile(id, name);
      let row = checked(await client.from("player_saves").select("*").eq("user_id", id).maybeSingle());
      if (row && !emptySave(row.save_data) && !validCloud(row.save_data, storage)) throw Error("save");
      if (game.running || pk.connected) { reopenAtHome = true; return; }
      reopenAtHome = false;
      const previous = userId();
      applying = true;
      try {
        storage.selectPlayer(id);
        if (!row) {
          const entry = { user_id: id, save_data: snapshot(true) };
          const created = await client.from("player_saves").insert(entry).select().single();
          row = created.error?.code === "23505" ? checked(await client.from("player_saves").select("*").eq("user_id",id).single()) : checked(created);
          if (!validCloud(row.save_data, storage)) throw Error("save");
        }
        if (emptySave(row.save_data)) {
          let update = client.from("player_saves").update({save_data:snapshot(true), updated_at:new Date().toISOString()}).eq("user_id",id);
          update = row.updated_at == null ? update.is("updated_at",null) : update.eq("updated_at",row.updated_at);
          row = checked(await update.select().maybeSingle()) || checked(await client.from("player_saves").select("*").eq("user_id",id).single());
          if (!validCloud(row.save_data,storage)) throw Error("save");
        }
        profile = nextProfile;
        storage.setItem(meta("name"), name);
        storage.setItem(meta("friend"), profile.friend_code);
        remote = row;
        connected = true;
        let dirty = storage.getItem(meta("dirty")) === "1";
        conflict = dirty && storage.getItem(meta("base")) !== row.updated_at;
        if (!dirty) apply(row.save_data, false);
        const original=storage.loadField(), merged=mergeField(original,nextProfile.farm_state);
        if(JSON.stringify(merged)!==JSON.stringify(original)) {
          storage.saveField(merged);
          storage.setItem(meta("dirty"),"1");
          dirty=true;
        }
        if (!conflict) storage.setItem(meta("base"), row.updated_at);
        status = conflict ? "Choose save" : dirty ? "Saving…" : "Saved";
        changedPlayer();
        paint(conflict ? "Your other device has a newer save. Your progress here is safe." :
          row.save_data.starter ? "Your cottage is ready. You can bring your guest progress." : "Welcome home.");
        if (dirty && !conflict) schedule(50);
      } catch (error) {
        storage.selectPlayer(previous);
        throw error;
      } finally { applying = false; }
    }
    let fieldQueue=Promise.resolve();
    function mergeField(field, cloud) {
      const merged=field.plots.map((p,i)=>root.BirdRush.config.mergeThefts(p,cloud?.plots?.[i]));
      const active=root.BirdRush.debug?.stateApi.farm;
      if(active?.active) for(const {crop,index} of active.plots) {
        if(crop && crop.harvestId===merged[index].harvestId) Object.assign(crop,{stolenCount:merged[index].stolenCount,stolenBy:merged[index].stolenBy});
      }
      return {...field,plots:merged};
    }
    function publishField(claim) {
      const id=userId();
      const task=async()=>{
        if(!id || id!==userId() || !connected || conflict)throw Error("offline");
        for(let tries=0;tries<4;tries++){
          const row=checked(await client.from("profiles").select("farm_state").eq("id",id).single());
          if(id!==userId())throw Error("player changed");
          const field=mergeField(storage.loadField(),row.farm_state);
          const plots=field.plots.slice();
          if(claim) {
            const old=row.farm_state?.plots?.[claim.index];
            if(!old || old.harvestId!==claim.harvestId || plots[claim.index].harvestId!==claim.harvestId)throw Error("crop changed");
            plots[claim.index]={index:claim.index,status:"empty"};
          }
          const value={plots};
          const prior=row.farm_state?.plots;
          const same=Array.isArray(prior) && prior.length===plots.length && plots.every((plot,i)=>
            Object.entries(plot).every(([key,val])=>JSON.stringify(prior[i]?.[key])===JSON.stringify(val)));
          if(!same){
            let patch=client.from("profiles").update({farm_state:value}).eq("id",id);
            patch=row.farm_state==null?patch.is("farm_state",null):patch.eq("farm_state",JSON.stringify(row.farm_state));
            if(!checked(await patch.select("id").maybeSingle()))continue;
          }
          if(id!==userId())throw Error("player changed");
          if(claim)claim.finish(field.plots[claim.index]);
          else {
            const latest=storage.loadField(), next=mergeField(latest,value);
            if(JSON.stringify(latest)!==JSON.stringify(next))storage.saveField(next);
          }
          return;
        }
        throw Error("field changed");
      };
      fieldQueue=fieldQueue.catch(()=>{}).then(task);return fieldQueue;
    }
    async function sync() {
      clearTimeout(timer); timer = null;
      if (!userId() || conflict || busy) return;
      busy = true;
      q("[data-signout]").disabled = true;
      try {
        if (!navigator.onLine) throw Error("offline");
        await getClient();
        const session = checked(await client.auth.getSession()).session;
        if (session?.user.id !== userId()) throw Error("session");
        if (!connected) await openPlayer(session.user);
        if (!connected || conflict || storage.getItem(meta("dirty")) !== "1") return;
        const local = snapshot();
        const saved = checked(await client.from("player_saves").update({ save_data: local, updated_at: new Date().toISOString() })
          .eq("user_id", userId()).eq("updated_at", remote.updated_at).select().maybeSingle());
        if (!saved) {
          remote = checked(await client.from("player_saves").select("*").eq("user_id", userId()).single());
          conflict = true; status = "Choose save"; paint("Your other device has a newer save. You can keep it or sign out to retain this copy here.");
          return;
        }
        remote = saved;
        storage.setItem(meta("base"), saved.updated_at);
        await publishField();
        const data = storage.parseSave(local.code).envelope.data;
        const publicData = { avatar: data.settings.avatar, equipped_weapon: data.settings.equippedWeapon,
          best_score: Math.max(...Object.values(data.boards).map(b => b.best)), cottage_layout: data.cottage?.layout || [] };
        checked(await client.from("profiles").update(publicData).eq("id", userId()));
        Object.assign(profile, publicData);
        if (snapshot().code === local.code) storage.removeItem(meta("dirty"));
        status = "Saved"; paint();
      } catch { status = "Offline"; paint("Your progress is kept on this device."); }
      finally {
        busy = false;
        q("[data-signout]").disabled = false;
        if (userId() && !conflict && (status === "Offline" || storage.getItem(meta("dirty")) === "1")) schedule(status === "Offline" ? 15000 : 700);
      }
    }
    async function restore() {
      paint();
      if (!storage.getItem(sessionKey) && !userId()) return;
      if (busy) return;
      busy = true;
      try {
        await getClient();
        const session = checked(await client.auth.getSession()).session;
        if (session) await openPlayer(session.user);
        else { connected = false; profile = remote = null; storage.selectPlayer(""); changedPlayer(); }
      } catch { status = "Offline"; paint("Your progress is kept on this device."); if (userId()) schedule(15000); }
      finally { busy = false; }
    }
    for(const tab of form.querySelectorAll("[data-auth-mode]")) tab.onclick=()=>{
      const submit=q("[data-auth-submit]");
      submit.value=tab.dataset.authMode;submit.textContent=tab.textContent;
      for(const other of form.querySelectorAll("[data-auth-mode]")) other.setAttribute("aria-pressed",String(other===tab));
      form.elements.password.autocomplete=submit.value==="login"?"current-password":"new-password";
    };
    q("[data-account-open]").onclick = () => {
      if (game.running || pk.connected) { ui.showToast("Return home to manage your account.", ""); return; }
      q('[data-auth-mode="login"]').click();paint(); dialog.showModal();
    };
    q("[data-account-close]").onclick = () => dialog.close();
    form.onsubmit = async event => {
      event.preventDefault(); if (busy) return;
      const name = username(form.elements.username.value), password = form.elements.password.value;
      if (!name || password.length < 6) { paint("Use 3–20 letters, numbers or underscores and a password of at least 6 characters."); return; }
      busy = true; paint("Opening your cottage…");
      try {
        await getClient();
        const credentials = { email: name + "@player.birdrush.app", password };
        const data = checked(event.submitter?.value === "register" ? await client.auth.signUp({ ...credentials, options: { data: { username: name } } }) :
          await client.auth.signInWithPassword(credentials));
        if (!data.session) throw Error("login");
        await openPlayer(data.session.user);
        form.elements.password.value = "";
      } catch (error) { paint(error.code === "42501" ? "Your account is ready, but the village is unavailable. You can play as a guest." : "Could not open your account. Check your details or play as a guest."); }
      finally { busy = false; }
    };
    q("[data-use-guest]").onclick = () => {
      if (busy || !canMerge(remote?.save_data, storage)) return;
      const id = userId();
      let code;
      try { storage.selectPlayer(""); code = storage.exportSave(); } finally { storage.selectPlayer(id); }
      apply({ code, version: 1, starter: false });
      storage.setItem(meta("dirty"), "1"); remote.save_data.starter = false; paint("Guest progress added."); schedule(0);
    };
    q("[data-use-cloud]").onclick = () => {
      if (busy || !validCloud(remote?.save_data, storage)) return;
      storage.setItem(meta("previous-device-save"), storage.exportSave());
      apply(remote.save_data); storage.setItem(meta("base"), remote.updated_at);
      storage.removeItem(meta("dirty")); conflict = false; status = "Saved"; paint("Cloud save opened.");
    };
    q("[data-signout]").onclick = async () => {
      if (busy) return;
      await sync();
      if (busy) return;
      busy = true; clearTimeout(timer); timer = null;
      try { if (client) await client.auth.signOut({ scope: "local" }); }
      finally {
        storage.removeItem(sessionKey); storage.selectPlayer(""); remote = profile = null; connected = conflict = busy = false;
        status = "Guest"; changedPlayer(); paint("Playing as guest."); dialog.close();
      }
    };
    window.addEventListener("offline", () => { if (userId()) { status = "Offline"; paint(); } });
    window.addEventListener("online", () => userId() ? schedule(10) : restore());
    window.addEventListener("pagehide", () => { clearTimeout(timer); timer = null; });
    function homeReady() { if (reopenAtHome && !busy && !pk.connected) restore(); }
    return { publishField, restore, homeReady, sync, getClient, profile: () => connected ? profile : null };
  }
  const api = { username, validCloud, canMerge, create };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.BirdRush.account = api;
})(globalThis);
