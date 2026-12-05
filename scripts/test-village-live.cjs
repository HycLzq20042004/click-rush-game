// Run explicitly with credentials for two dedicated QA players. No administrative key is used.
const assert = require("node:assert/strict");
const { withBrowser,stageClick } = require("./browser.cjs");
const { defaultSupabaseConfig } = require("../js/config.js");

withBrowser(async (browser,url) => {
  const players = [];
  for (const key of ["A","B"]) {
    const name = process.env["BIRD_USER_" + key], pass = process.env["BIRD_PASS_" + key];
    if (!name || !pass) throw Error("Set BIRD_USER_A, BIRD_PASS_A, BIRD_USER_B and BIRD_PASS_B for two test players.");
    const context = await browser.newContext(), page = await context.newPage();
    players.push(page);
    page.on("response",async response => {
      const address = new URL(response.url());
      if (address.origin !== defaultSupabaseConfig.url) return;
      const body = response.status() >= 400 ? await response.json().catch(()=>({})) : {};
      console.log(key,response.request().method(),address.pathname,response.status(),body.code || "");
    });
    await page.goto(url); await page.click("#tutorialCloseButton"); await page.click("[data-account-open]");
    await page.fill('[name="username"]',name); await page.fill('[name="password"]',pass);
    if(process.env["BIRD_CREATE_" + key] === "1") await page.click('[data-auth-mode="register"]');
    await page.click(process.env["BIRD_CREATE_" + key] === "1" ? '[value="register"]' : '[value="login"]');
    await page.waitForFunction(()=> !document.querySelector("[data-credentials]").hidden ?
      /unavailable|Could not/.test(document.querySelector("[data-account-message]").textContent) : true, null, {timeout:45000});
    if (!await page.evaluate(()=>!!BirdRush.debug.modes.account.profile())) {
      const errors = await page.evaluate(async()=>{
        const api = await BirdRush.debug.modes.account.getClient();
        if (!(await api.auth.getSession()).data.session) return ["Sign-in failed."];
        const result = [];
        for (const table of ["profiles","player_saves","friendships"]) {
          const r = await api.from(table).select("*").limit(0);
          result.push([table,r.status,r.error?.code,r.error?.message]);
        }
        return result;
      });
      console.log(key,"Account diagnostics",JSON.stringify(errors));
    }
    await page.click("[data-account-close]");
  }
  const [host,guest] = players;
  for (const p of players) assert.ok(await p.evaluate(()=>!!BirdRush.debug.modes.account.profile()),"The public village must open before testing visits.");
  await host.click('[data-open="tasks"]');
  if (await host.locator("#claimDailyButton").isEnabled()) await host.click("#claimDailyButton");
  await host.click("#menuCloseButton");
  await host.click('[data-open="furniture"]');
  const rug = host.locator('[data-furnish="hearth-rug"]');
  if (await rug.isEnabled()) await rug.click();
  await host.click("#menuCloseButton"); await host.click("[data-decorate]");
  await host.selectOption("[data-room-inventory]","hearth-rug"); await stageClick(host,328,360); await host.click("[data-save-layout]");
  await host.waitForFunction(()=>document.querySelector("[data-sync]").textContent.endsWith("Saved"));
  const hostProfile = await host.evaluate(()=>BirdRush.debug.modes.account.profile());
  const projected = await guest.evaluate(async id=>{
    const api = await BirdRush.debug.modes.account.getClient();
    return (await api.from("profiles").select("cottage_layout").eq("id",id).single()).data;
  },hostProfile.id);
  assert.ok(projected?.cottage_layout.some(p=>p.id==="hearth-rug" && p.x===4 && p.y===6));
  await guest.click('[data-open="friends"]'); await guest.getByRole("button",{name:"Refresh",exact:true}).click();
  const card = guest.locator(".friend-list article").filter({hasText:hostProfile.username});
  await guest.waitForFunction(()=>document.querySelector(".friend-list article") || document.querySelector(".friend-list p"));
  const existing=await guest.evaluate(async id=>{const api=await BirdRush.debug.modes.account.getClient();const r=await api.from("friendships").select("*").eq("status","accepted");return r.data?.some(x=>x.requester_id===id||x.addressee_id===id);},hostProfile.id);
  if (!existing) {
    await guest.getByPlaceholder("Username or Code").fill(hostProfile.friend_code);
    await guest.getByRole("button",{name:"Add",exact:true}).click();
    await guest.getByRole("status").filter({hasText:/Request sent|connection/}).waitFor();
    await host.click('[data-open="friends"]'); await host.getByRole("button",{name:"Requests",exact:true}).click();
    await host.locator(".friend-list article").filter({hasText:process.env.BIRD_USER_B.toLowerCase()}).getByText("Accept",{exact:true}).click();
    await host.getByText("Friend added.",{exact:true}).waitFor(); await guest.getByRole("button",{name:"Refresh",exact:true}).click();
  }
  await card.getByText("Cottage",{exact:true}).click(); await guest.waitForSelector("body[data-scene=visit]");
  assert.ok((await guest.textContent("[data-room-title]")).includes(hostProfile.username)); assert.equal(await guest.isVisible("[data-decorate]"),false);
  if(await host.isVisible("#menuCloseButton"))await host.click("#menuCloseButton");
  if (!await host.evaluate(()=>BirdRush.debug.storage.getHuntingBag().carrot_seed)) { await host.click("#openMarketButton"); await host.click('[data-buy-seed="carrot_seed"]'); await host.click("#menuCloseButton"); }
  await host.click("[data-go-out]"); await host.click('[data-mode="farm"]');
  const plot=await host.evaluate(()=>BirdRush.debug.stateApi.farm.plots.findIndex(p=>!p.crop));
  assert.ok(plot>=0);
  const x=202+(plot%3)*157,y=293+Math.floor(plot/3)*70;
  await stageClick(host,x,y);
  await host.waitForFunction(i=>BirdRush.debug.stateApi.farm.plots[i].crop?.cropId==="carrot",plot);
  const capture=async(page,name)=>{if(process.env.BIRD_REVIEW_DIR)await page.screenshot({path:require("node:path").join(process.env.BIRD_REVIEW_DIR,name+".png")});};
  await capture(host,"01-farm");
  await host.evaluate(i=>{const {farm}=BirdRush.debug.stateApi;farm.plots[i].crop.ripeAt=Date.now();BirdRush.debug.modes.farm.updateFarm(.01);},plot);
  await host.waitForFunction(()=>document.querySelector("[data-sync]").textContent.endsWith("Saved"));
  await host.click("#quitButton");
  await guest.click("[data-switch-visit]");await guest.waitForSelector("body[data-scene=visitfarm]");
  const balance=p=>p.evaluate(()=>BirdRush.debug.storage.getHuntingBag().carrot||0);
  const before=await balance(guest);await stageClick(guest,x,y);
  await guest.waitForFunction(n=>BirdRush.debug.storage.getHuntingBag().carrot===n+1,before);
  await guest.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
  await capture(guest,"02-steal");
  await stageClick(guest,x,y);await guest.getByText("You already picked this crop.",{exact:true}).waitFor();
  assert.equal(await balance(guest),before+1);
  await host.click("[data-account-open]"); await host.click("[data-signout]");
  await host.waitForFunction(()=>!BirdRush.debug.modes.account.profile());
  await host.click("[data-account-open]");await host.fill('[name="username"]',process.env.BIRD_USER_A);await host.fill('[name="password"]',process.env.BIRD_PASS_A);
  await host.click('[value="login"]');await host.waitForFunction(()=>!!BirdRush.debug.modes.account.profile());await host.click("[data-account-close]");
  await host.click('[data-open="friends"]');await host.getByRole("button",{name:"Farm Log",exact:true}).click();
  await host.getByText(new RegExp(process.env.BIRD_USER_B+".*took 1x Carrot")).first().waitFor();
  await capture(host,"03-farm-log");await host.click("#menuCloseButton");
  await host.click("[data-go-out]"); await host.click('[data-mode="farm"]');
  assert.equal(await host.evaluate(i=>BirdRush.debug.stateApi.farm.plots[i].crop.stolenCount,plot),1);
  const initial=await balance(host);await stageClick(host,x,y);
  await host.waitForFunction(n=>BirdRush.debug.storage.getHuntingBag().carrot===n+3,initial);
  await host.waitForFunction(()=>document.querySelector("[data-sync]").textContent.endsWith("Saved"));
  console.log("One stolen carrot, duplicate refused, owner restored log and harvested three of four.");
  await guest.click("[data-return-home]"); console.log("Public cloud layout, friendship and read-only visit verified.");
}).catch(e=>{console.error(e.message);process.exitCode=1;});
