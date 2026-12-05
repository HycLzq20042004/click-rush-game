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
  if (!await card.count()) {
    await guest.getByPlaceholder("Username or friend code").fill(hostProfile.friend_code);
    await guest.getByRole("button",{name:"Add Friend",exact:true}).click();
    await guest.getByRole("status").filter({hasText:/Request sent|connection/}).waitFor();
    await host.click('[data-open="friends"]'); await host.getByRole("button",{name:"Requests",exact:true}).click();
    await host.locator(".friend-list article").filter({hasText:process.env.BIRD_USER_B.toLowerCase()}).getByText("Accept",{exact:true}).click();
    await host.getByText("Friend added.",{exact:true}).waitFor(); await guest.getByRole("button",{name:"Refresh",exact:true}).click();
  }
  await card.getByText("Visit",{exact:true}).click(); await guest.waitForSelector("body[data-scene=visit]");
  assert.ok((await guest.textContent("[data-room-title]")).includes(hostProfile.username)); assert.equal(await guest.isVisible("[data-decorate]"),false);
  await guest.click("[data-return-home]"); console.log("Public cloud layout, friendship and read-only visit verified.");
}).catch(e=>{console.error(e.message);process.exitCode=1;});
