(function (root) {
  function create({ game, storage, ui, modes, audio }) {
    const { config, art } = root.BirdRush, q = s => document.querySelector(s);
    const canvas = q("#game"), toolbar = q("[data-room-tools]"), tray = q("[data-decor-tray]");
    const spec = id => config.furniture.find(f => f.id === id);
    let scene = "", draft = [], selected = "", visitor = null, cache = null, animation = 0, last = 0, dragging;
    let visitingBeds=[], alarmUntil=0, alarmX=360, alarmY=320, takenCrop="carrot", picking=false;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    function hint(text) { q("[data-decor-hint]").textContent = text; }
    function layoutValid(layout) {
      return Array.isArray(layout) && layout.length <= config.furniture.length && layout.every((e,i) =>
        e && !layout.slice(0,i).some(other => other.id === e.id) && config.fitsFurniture(spec(e.id),e.x,e.y,layout.slice(0,i)));
    }
    function setScene(value) {
      cancelAnimationFrame(animation);
      scene = value; document.body.dataset.scene = value;
      toolbar.hidden = !["home","visit","visitfarm","edit"].includes(value);
      q("[data-go-out]").hidden = q("[data-decorate]").hidden = value !== "home";
      q("[data-return-home]").hidden = !["visit","visitfarm"].includes(value);
      q("[data-switch-visit]").hidden=q("[data-return-home]").hidden;
      q("[data-switch-visit]").textContent=value==="visitfarm"?"Visit Cottage":"Visit Farm";
      tray.hidden = value !== "edit";
      q("[data-room-title]").textContent = value === "visitfarm" ? visitor.username+"’s Farm" : value === "visit" ? "Visiting " + visitor.username + "’s Cottage · Best " + (Number(visitor.best_score) || 0) :
        value === "edit" ? "Decorate" : "My Cottage";
      cache = null;
      ui.draw();
      function animate(now) {
        if (scene !== "home" && scene !== "visit" && scene !== "visitfarm") return;
        if (now-last >= 60 && !document.hidden) { ui.draw(); last=now; }
        animation = requestAnimationFrame(animate);
      }
      if (value==="visitfarm" || !reduced.matches && (value === "home" || value === "visit")) animation = requestAnimationFrame(animate);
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
      ui.refreshStages();
      ui.setMode(game.selectedMode);
      q("#overlay").classList.remove("hidden");
      q('[data-mode="'+game.selectedMode+'"]').focus();
    }
    function visit(person,showFarm=false) {
      if (game.running || !person || !Object.hasOwn(config.avatarOptions,person.avatar || "classic") || !layoutValid(person.cottage_layout || [])) return false;
      ui.closeMenu();
      visitor = person; draft = person.cottage_layout || []; visitingBeds=Array.from({length:9},(_,index)=>{
        const p=person.farm_state?.plots?.[index];
        return {index,crop:p && Object.hasOwn(config.farmCrops,p.cropId)?{...p,cropType:p.cropId}:null};
      });
      alarmUntil=0;setScene(showFarm?"visitfarm":"visit"); return true;
    }
    q("[data-switch-visit]").onclick=()=>modes.friends.visit(visitor.id,scene!=="visitfarm");
    canvas.addEventListener("click",async e=>{
      if(scene!=="visitfarm" || picking)return;
      const rect=canvas.getBoundingClientRect(), {x,y}=config.viewport(rect.width,rect.height).point(e.clientX-rect.left,e.clientY-rect.top);
      const bed=root.BirdRush.farmModule.computeFarmPlotRects(visitingBeds).find(b=>x>=b.x && x<=b.x+b.width && y>=b.y && y<=b.y+b.height);
      if(!bed?.plot.crop)return;
      const guest=modes.account.profile(), host=visitor;
      picking=true;
      try{
        const api=await modes.account.getClient();
        const {data,error}=await api.rpc("steal_friend_crop",{p_owner_id:host.id,p_plot_index:bed.plot.index});
        if(error)throw error;
        if(!data?.ok){ui.showToast(root.BirdRush.friends.pickMessage(data?.code),"");return;}
        if(modes.account.profile()?.id!==guest.id || !Object.hasOwn(config.farmCrops,data.cropId))return;
        storage.addLootToBag({[data.cropId]:1});
        bed.plot.crop={...data.plot,cropType:data.cropId};
        alarmX=bed.x+bed.width/2;alarmY=bed.y+24;takenCrop=data.cropId;
        alarmUntil=performance.now()+2200;audio.playSound("bark");ui.draw();
        ui.showToast("Stole 1x "+config.farmCrops[data.cropId].name+" from "+host.username+"!","");
      }catch{ui.showToast("Could not reach the farm. Try again.","");}finally{picking=false;}
    });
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
      const p=config.viewport(r.width,r.height).point(e.clientX-r.left,e.clientY-r.top);
      return {x:Math.floor((p.x-40)/64),y:Math.floor((p.y-48)/48)};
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
    function draw(c, width, height, background) {
      if(scene==="visitfarm"){
        background("farm");
        const now=Date.now(), t=reduced.matches?0:performance.now()/1000;
        for(const bed of root.BirdRush.farmModule.computeFarmPlotRects(visitingBeds)){
          const crop=bed.plot.crop;
          if(crop?.status==="growing" && crop.ripeAt<=now)crop.status="ripe";
          const ready=crop?.status==="ripe", picked=crop?.stolenBy?.includes(modes.account.profile()?.id);
          const free=ready && !picked && crop.stolenCount<crop.maxSteals;
          const pct=crop?Math.min(100,100*(now-crop.plantedAt)/Math.max(1,crop.ripeAt-crop.plantedAt)):0;
          art.plot(c,bed,pct,t,free,ready?(picked?"Picked":free?"Pick one":"Protected"):null);
        }
        const left=Math.max(0,(alarmUntil-performance.now())/2200), dogX=left?alarmX+(360-alarmX)*Math.max(0,4*left-3):360;
        art.farmDog(c,{x:dogX,direction:alarmX>=360?1:-1,pose:left?"chase":"sit"},t);
        if(left){c.textAlign="center";c.font="bold 15px Georgia";c.fillStyle="#fff4db";c.fillRect(dogX-50,184,100,22);c.fillStyle="#6c3825";c.fillText("Woof! Thief!",dogX,200);c.fillText("−1",alarmX,alarmY-25-(1-left)*32);
          if(!reduced.matches){const f=Math.min(1,(1-left)*1.8);c.save();c.translate(alarmX+(665-alarmX)*f,alarmY+(32-alarmY)*f-80*Math.sin(Math.PI*f));c.scale(.65,.65);art.crop(c,takenCrop,100,false,0);c.restore();}}
        return true;
      }
      if (!["home","edit","visit","map"].includes(scene)) return false;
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
