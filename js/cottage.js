(function (root) {
  function create({ game, storage, ui, modes }) {
    const { config, art } = root.BirdRush, q = s => document.querySelector(s);
    const canvas = q("#game"), toolbar = q("[data-room-tools]"), tray = q("[data-decor-tray]");
    const spec = id => config.furniture.find(f => f.id === id);
    let scene = "", draft = [], selected = "", visitor = null, cache = null, animation = 0, last = 0, dragging;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    function hint(text) { q("[data-decor-hint]").textContent = text; }
    function layoutValid(layout) {
      return Array.isArray(layout) && layout.length <= config.furniture.length && layout.every((e,i) =>
        e && !layout.slice(0,i).some(other => other.id === e.id) && config.fitsFurniture(spec(e.id),e.x,e.y,layout.slice(0,i)));
    }
    function setScene(value) {
      cancelAnimationFrame(animation);
      scene = value; document.body.dataset.scene = value;
      toolbar.hidden = !["home","visit","edit"].includes(value);
      q("[data-go-out]").hidden = q("[data-decorate]").hidden = value !== "home";
      q("[data-return-home]").hidden = value !== "visit";
      tray.hidden = value !== "edit";
      q("[data-room-title]").textContent = value === "visit" ? "Visiting " + visitor.username + "’s Cottage · Best " + (Number(visitor.best_score) || 0) :
        value === "edit" ? "Decorate" : "My Cottage";
      cache = null;
      ui.draw();
      function animate(now) {
        if (scene !== "home" && scene !== "visit") return;
        if (now-last >= 60 && !document.hidden) { ui.draw(); last=now; }
        animation = requestAnimationFrame(animate);
      }
      if (!reduced.matches && (value === "home" || value === "visit")) animation = requestAnimationFrame(animate);
    }
    function home() {
      if (game.running) return;
      visitor = null; draft = storage.cottage().layout;
      q("#overlay").classList.remove("hidden");
      setScene("home");
      modes.account.homeReady();
    }
    function outings() {
      if (game.running) return;
      setScene("map");
      ui.setMode(game.selectedMode);
      q("#overlay").classList.remove("hidden");
      q('[data-mode="'+game.selectedMode+'"]').focus();
    }
    function visit(person) {
      if (game.running || !person || !Object.hasOwn(config.avatarOptions,person.avatar || "classic") || !layoutValid(person.cottage_layout || [])) return false;
      ui.closeMenu();
      visitor = person; draft = person.cottage_layout || []; setScene("visit"); return true;
    }
    function renderTray() {
      const choices = q("[data-room-inventory]");
      choices.replaceChildren(...storage.cottage().owned.map(id => {
        const option = new Option(spec(id).name, id); option.selected = selected === id; return option;
      }));
      if (!selected) selected = choices.value;
      q("[data-store-piece]").disabled = !draft.some(e=>e.id===selected);
    }
    function decorate() {
      if (scene !== "home") return;
      draft = storage.cottage().layout; selected = ""; renderTray();
      hint(selected ? "Choose a piece, then tap a square." : "Find your first piece in Furniture.");
      setScene("edit");
    }
    function gridPoint(e) {
      const r=canvas.getBoundingClientRect();
      return {x:Math.floor(((e.clientX-r.left)*720/r.width-40)/64), y:Math.floor(((e.clientY-r.top)*480/r.height-48)/48)};
    }
    function place(cell) {
      const f=spec(selected);
      if (!f || !config.fitsFurniture(f,cell.x,cell.y,draft)) { hint("Choose a clear " + (f?.zone || "floor") + " square."); return; }
      draft=draft.filter(e=>e.id!==selected).concat({id:selected,...cell});
      cache=null; hint(f.name + " placed."); renderTray(); ui.draw();
    }
    canvas.addEventListener("pointerdown",e=>{
      if(scene!=="edit" || e.button!==0)return;
      const cell=gridPoint(e);
      const hit=draft.find(p=>{const f=spec(p.id);return p.x<=cell.x&&p.y<=cell.y&&cell.x<p.x+f.w&&cell.y<p.y+f.h;});
      if(hit)selected=hit.id;
      dragging={id:e.pointerId};canvas.setPointerCapture(e.pointerId);renderTray();ui.draw();
    });
    canvas.addEventListener("pointerup",e=>{
      if(scene==="edit" && dragging?.id===e.pointerId)place(gridPoint(e)); dragging=null;
    });
    canvas.addEventListener("pointercancel",()=>{dragging=null;});
    q("[data-room-inventory]").onchange=e=>{selected=e.target.value;renderTray();ui.draw();};
    q("[data-store-piece]").onclick=()=>{draft=draft.filter(e=>e.id!==selected);cache=null;renderTray();ui.draw();};
    q("[data-save-layout]").onclick=()=>{if(scene==="edit" && storage.saveLayout(draft)){home();ui.showToast("Cottage saved","");}};
    q("[data-cancel-layout]").onclick=home;
    q("[data-decorate]").onclick=decorate; q("[data-go-out]").onclick=q("[data-door]").onclick=outings;
    q("[data-return-home]").onclick=home; q("[data-map-home]").onclick=ui.returnHome;
    document.addEventListener("keydown",e=>{if(e.key==="Escape" && scene==="map" && q("#menuOverlay").classList.contains("hidden"))home();});
    window.addEventListener("pagehide",()=>cancelAnimationFrame(animation));
    function draw(c, width, height) {
      if (!["home","edit","visit"].includes(scene)) return false;
      if(!cache || cache.width!==width || cache.height!==height) {
        cache=document.createElement("canvas");cache.width=width;cache.height=height;
        const pen=cache.getContext("2d");pen.scale(width/720,height/480);art.cottageRoom(pen);
        for(const entry of [...draft].sort((a,b)=>a.y-b.y)){
          const f=spec(entry.id);art.furniture(pen,f.id,40+64*entry.x,48+48*entry.y,64*f.w,48*f.h);
        }
      }
      c.drawImage(cache,0,0,720,480);
      if(scene==="edit"){
        const item=spec(selected);
        for(let y=0;y<8;y++)for(let x=0;x<10;x++){
          c.fillStyle=config.fitsFurniture(item,x,y,draft)?"#9bc48955":"#664e3f22";
          c.fillRect(40+64*x,48+48*y,64,48);c.strokeStyle="#fff4d0a8";c.strokeRect(40+64*x,48+48*y,64,48);
        }
      }else{
        c.save();c.translate(95,341);c.scale(1.17,1.17);
        art.oval(c,0,22,20,3,"#a28565");art.paint(c,"M-12 8L-11 23H-3L1 11L4 23H12L13 7Z","#6c6b58");
        art.portrait(c,config.avatarOptions[visitor?.avatar] || config.avatarOptions[game.avatar] || config.avatarOptions.classic,
          config.genderOptions[game.gender] || config.genderOptions.male);c.restore();
        const t=reduced.matches?0:performance.now()/1000;
        c.save();c.translate(0,137);art.farmDog(c,{x:365+64*Math.sin(t*.24),direction:Math.cos(t*.24)>=0?1:-1,
          pose:Math.sin(t*.24)>.86?"sit":"patrol"},t);c.restore();
      }
      return true;
    }
    function shop(container) {
      const list=ui.element("div","furniture-list");
      for(const item of config.furniture){
        const tile=document.createElement("canvas");tile.width=120;tile.height=78;tile.setAttribute("aria-hidden","true");
        art.furniture(tile.getContext("2d"),item.id,10,6,100,65);
        const owned=storage.cottage().owned.includes(item.id);
        const button=ui.element("button","",owned?"Owned":"Buy · "+item.price);button.disabled=owned||storage.getCoins()<item.price;
        button.dataset.furnish=item.id;
        button.onclick=()=>{if(storage.buyFurniture(item.id)){ui.refreshWallet();ui.showToast(item.name+" added","");shop(container);}};
        list.append(ui.element("article","",tile,ui.element("h3","",item.name),ui.element("small","",item.zone==="wall"?"Wall":"Floor"),button));
      }
      container.replaceChildren(list);
    }
    return { home, outings, visit, shop, draw, playing:()=>setScene(""), scene:()=>scene, invalidate:()=>{cache=null;} };
  }
  root.BirdRush.cottage={create};
})(globalThis);
