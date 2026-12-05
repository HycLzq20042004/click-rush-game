// A shared in-memory village for isolated browser profiles. The public-service smoke uses the real SDK.
function village() {
  const accounts = new Map(), presence = new Map();
  const db = { profiles: [], player_saves: [], friendships: [], farm_steal_logs: [] };
  async function install(context) {
    await context.exposeBinding("villageCall",async ({page}, op, args) => {
      if (op === "join" || op === "leave") {
        if (op === "join") presence.set(page,args); else presence.delete(page);
        for (const client of presence.keys()) await client.evaluate(keys => window.villagePresence?.(keys),[...presence.values()]).catch(()=>{});
        return;
      }
      if (op === "login" || op === "register") {
        const {email,password} = args;
        if (op === "register" && !accounts.has(email)) accounts.set(email,{email,password,id:require("node:crypto").randomUUID()});
        const player = accounts.get(email);
        return player?.password === password ? {data:{session:{user:{id:player.id,email}}}} : {error:{code:"login"}};
      }
      const {table,action,values,filters,ids,me,single} = args;
      let data = db[table].filter(row => filters.every(([k,v]) => (k==="farm_state"?JSON.stringify(row[k])===v:row[k] === v)) && (!ids || ids.includes(row.id)));
      if (table === "player_saves") data = data.filter(r => r.user_id === me);
      if (table === "friendships") data = data.filter(r => r.requester_id === me || r.addressee_id === me);
      if (action === "insert") {
        const row = table==="profiles"?{farm_state:{plots:[]},...values}:{...values};
        if (table === "player_saves") row.updated_at = new Date().toISOString();
        db[table].push(row); data = [row];
      } else if (action === "update") for (const row of data) Object.assign(row,values);
      else if (action === "delete") db[table] = db[table].filter(r=>!data.includes(r));
      return {data: single ? data[0] || null : data};
    });
    await context.addInitScript(() => {
      window.supabase = {createClient(url,key,{auth}) {
        const load = () => JSON.parse(auth.storage.getItem(auth.storageKey) || "null");
        async function login(op,args) {
          const result = await villageCall(op,args);
          if (result.data) auth.storage.setItem(auth.storageKey,JSON.stringify(result.data.session));
          return result;
        }
        return {
          auth:{getSession: async()=>({data:{session:load()}}), signUp:a=>login("register",a),
            signInWithPassword:a=>login("login",a),signOut:async()=>{auth.storage.removeItem(auth.storageKey);return {};}},
          channel() {
            let notify, state={};
            window.villagePresence = keys => { state=Object.fromEntries(keys.map(k=>[k,[{}]])); notify?.(); };
            return {on(event,filter,cb){notify=cb;return this;},presenceState:()=>state,
              subscribe(cb){queueMicrotask(()=>cb("SUBSCRIBED"));return this;},track:()=>villageCall("join",load().user.id)};
          },
          removeChannel:()=>villageCall("leave"),
          from(table) {
            const args={table,action:"read",filters:[],me:load()?.user.id};
            const chain={select(){return this;},insert(v){args.action="insert";args.values=v;return this;},
              update(v){args.action="update";args.values=v;return this;},delete(){args.action="delete";return this;},
              eq(k,v){args.filters.push([k,v]);return this;},order(){return this;},limit(){return this;},or(){return this;},in(k,ids){args.ids=ids;return this;},
              single(){args.single=true;return this;},maybeSingle(){return this.single();},
              then(ok,fail){return villageCall("query",args).then(ok,fail);}};
            return chain;
          }
        };
      }};
    });
  }
  return {install,db};
}
module.exports = village;
