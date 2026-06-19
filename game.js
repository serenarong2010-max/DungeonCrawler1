const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const ui = {
  startPanel: document.getElementById("startPanel"),
  endPanel: document.getElementById("endPanel"),
  endTitle: document.getElementById("endTitle"),
  endText: document.getElementById("endText"),
  choicePanel: document.getElementById("choicePanel"),
  choiceText: document.getElementById("choiceText"),
  startBtn: document.getElementById("startBtn"),
  restartBtn: document.getElementById("restartBtn"),
  befriendBtn: document.getElementById("befriendBtn"),
  betrayBtn: document.getElementById("betrayBtn"),
  heroName: document.getElementById("heroName"),
  genderButtons: [...document.querySelectorAll("[data-gender]")],
  timeLeft: document.getElementById("timeLeft"),
  darknessBar: document.getElementById("darknessBar"),
  depth: document.getElementById("roomDepth"),
  hp: document.getElementById("hp"),
  food: document.getElementById("food"),
  water: document.getElementById("water"),
  cores: document.getElementById("cores"),
  gear: document.getElementById("gear"),
  pack: document.getElementById("pack"),
  allies: document.getElementById("allies"),
  log: document.getElementById("log")
};

const TILE = 32;
const WORLD_W = 40;
const WORLD_H = 28;
const keys = {};
const rnd = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

const people = [
  { name: "Mira", role: "cartographer", gift: "Rope", text: "A cartographer counts breaths between moving walls. Her map is tattooed in ash across both palms." },
  { name: "Oren", role: "blacksmith", gift: "Forge kit", text: "A blacksmith feeds blue monster cores into a cracked travel forge and refuses to say how long he has been here." },
  { name: "Sable", role: "blade saint", gift: "Parry charm", text: "A masked duelist waits beside three empty packs. They bow before asking whether mercy still has meaning." },
  { name: "Nix", role: "lantern child", gift: "Lantern oil", text: "A child carrying a green lantern knows lullabies the dungeon seems afraid to hear." },
  { name: "Vey", role: "lost prince", gift: "Silver key", text: "A wounded royal offers a key for protection, but watches your food pouch more than the dark." },
  { name: "The Hollow Nun", role: "oracle", gift: "Mirror shard", text: "An oracle stitched into shadow promises one true answer for one terrible kindness." }
];

const lootNames = ["Water skin", "Dry rations", "Rope", "Storage pouch", "Strange potion", "Iron scrap", "Lantern oil", "Silver thread", "Bone hook", "Chalk marks"];
const gearNames = ["Stone dagger", "Core knife", "Iron fang", "Lantern spear", "Oathbreaker edge", "Watchmade glaive"];
let gender = "female";
let game;

function resetGame() {
  game = {
    state: "title",
    player: { x: 120, y: 120, w: 22, h: 26, vx: 0, vy: 0, hp: 100, speed: 2.45, facing: 1, invuln: 0, jump: 0, parry: 0, skill: 0, attack: 0 },
    heroName: "Ari",
    gender: "female",
    depth: 1,
    roomTime: 120,
    maxRoomTime: 120,
    hungerTick: 0,
    food: 6,
    water: 6,
    cores: 0,
    gear: 0,
    pack: ["Watch", "Small food pack", "Stone dagger"],
    allies: [],
    enemies: [],
    loot: [],
    npcs: [],
    walls: [],
    exit: { x: 0, y: 0, w: 42, h: 74 },
    shake: 0,
    message: "",
    messageTime: 0,
    choiceNpc: null,
    last: performance.now(),
    ending: false,
    log: []
  };
  makeRoom(true);
  addLog("You wake at the entrance with only a watch, a small pack, and a stone dagger.");
  updateUi();
}

function makeRoom(first = false) {
  const margin = TILE * 2;
  game.roomTime = Math.max(42, 125 - game.depth * 5);
  game.maxRoomTime = game.roomTime;
  game.walls = [];
  game.enemies = [];
  game.loot = [];
  game.npcs = [];
  game.exit = { x: canvas.width - 80, y: rnd(120, canvas.height - 160), w: 42, h: 74 };
  game.player.x = first ? 90 : 72;
  game.player.y = first ? canvas.height / 2 : game.exit.y;

  for (let x = 0; x < WORLD_W; x++) {
    game.walls.push({ x: x * TILE, y: 0, w: TILE, h: TILE });
    game.walls.push({ x: x * TILE, y: canvas.height - TILE, w: TILE, h: TILE });
  }
  for (let y = 1; y < WORLD_H; y++) {
    game.walls.push({ x: 0, y: y * TILE, w: TILE, h: TILE });
    game.walls.push({ x: canvas.width - TILE, y: y * TILE, w: TILE, h: TILE });
  }
  for (let i = 0; i < 12 + game.depth; i++) {
    const w = rnd(1, 4) * TILE;
    const h = rnd(1, 3) * TILE;
    const wall = { x: rnd(4, 25) * TILE, y: rnd(2, 17) * TILE, w, h };
    if (Math.abs(wall.x - game.player.x) > 130 && Math.abs(wall.x - game.exit.x) > 120) game.walls.push(wall);
  }

  const enemyCount = first ? 2 : clamp(2 + Math.floor(game.depth / 2), 2, 9);
  for (let i = 0; i < enemyCount; i++) spawnEnemy();
  for (let i = 0; i < rnd(2, 4); i++) spawnLoot(Math.random() < .25 ? "chest" : "fallen");
  if (!first && Math.random() < .62) spawnNpc();
  if (game.depth % 5 === 0) addLog(`The watch scratches a warning: room ${game.depth} is an illusion maze.`);
  updateUi();
}

function spawnEnemy() {
  const names = ["Gnawer", "Ash Warden", "Glass Mite", "Mourner", "Hook Shade", "Clock Eater"];
  const spot = findOpenSpot(24, 24, 165);
  game.enemies.push({
    x: spot.x,
    y: spot.y,
    w: 24,
    h: 24,
    hp: 22 + game.depth * 4,
    speed: 0.7 + game.depth * 0.04,
    name: names[rnd(0, names.length - 1)],
    hit: 0
  });
}

function spawnLoot(kind, x, y) {
  const spot = findOpenSpot(20, 20, 70, x, y);
  const item = lootNames[rnd(0, lootNames.length - 1)];
  game.loot.push({ x: spot.x, y: spot.y, w: 20, h: 20, item, kind });
}

function spawnNpc() {
  const template = people[(game.depth + rnd(0, people.length - 1)) % people.length];
  const spot = findOpenSpot(24, 30, 130);
  game.npcs.push({ ...template, x: spot.x, y: spot.y, w: 24, h: 30, met: false });
}

function rects(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function isOpenSpot(rect, minPlayerDistance = 0) {
  if (rect.x < 36 || rect.y < 36 || rect.x + rect.w > canvas.width - 36 || rect.y + rect.h > canvas.height - 36) return false;
  if (dist(rect, game.player) < minPlayerDistance) return false;
  if (game.walls.some(wall => rects(rect, wall))) return false;
  if (game.enemies.some(enemy => rects(rect, enemy))) return false;
  if (game.loot.some(loot => rects(rect, loot))) return false;
  if (game.npcs.some(npc => rects(rect, npc))) return false;
  return true;
}

function findOpenSpot(w, h, minPlayerDistance = 0, preferredX, preferredY) {
  if (Number.isFinite(preferredX) && Number.isFinite(preferredY)) {
    const near = { x: clamp(preferredX, 40, canvas.width - w - 40), y: clamp(preferredY, 40, canvas.height - h - 40), w, h };
    if (isOpenSpot(near, 0)) return near;
  }
  for (let i = 0; i < 250; i++) {
    const rect = { x: rnd(70, canvas.width - w - 80), y: rnd(55, canvas.height - h - 60), w, h };
    if (isOpenSpot(rect, minPlayerDistance)) return rect;
  }
  return { x: 72, y: 72, w, h };
}

function moveEntity(ent, dx, dy) {
  ent.x += dx;
  for (const wall of game.walls) if (rects(ent, wall)) ent.x -= dx;
  ent.y += dy;
  for (const wall of game.walls) if (rects(ent, wall)) ent.y -= dy;
  ent.x = clamp(ent.x, 34, canvas.width - ent.w - 34);
  ent.y = clamp(ent.y, 34, canvas.height - ent.h - 34);
}

function update(dt) {
  if (game.state !== "play") return;
  const p = game.player;
  game.roomTime -= dt;
  game.hungerTick += dt;
  if (game.hungerTick > 16) {
    game.hungerTick = 0;
    if (game.food > 0) game.food--;
    if (game.water > 0) game.water--;
    if (game.food <= 0 || game.water <= 0) {
      p.hp -= 8;
      showMessage(game.food <= 0 ? "Hunger gnaws at you. Press F to eat." : "Thirst claws at you. Press R to drink.");
    }
  }
  if (game.roomTime <= 0) endGame("Lost to the Darkness", "You checked the watch too late. The room folded inward and kept your shadow walking after your body stopped.");

  let dx = 0;
  let dy = 0;
  if (keys.w) dy -= p.speed;
  if (keys.s) dy += p.speed;
  if (keys.a) { dx -= p.speed; p.facing = -1; }
  if (keys.d) { dx += p.speed; p.facing = 1; }
  if (dx && dy) { dx *= .72; dy *= .72; }
  if (p.jump > 0) { dx *= 1.7; dy *= 1.7; p.jump -= dt; }
  moveEntity(p, dx, dy);

  p.attack = Math.max(0, p.attack - dt);
  p.invuln = Math.max(0, p.invuln - dt);
  p.parry = Math.max(0, p.parry - dt);
  p.skill = Math.max(0, p.skill - dt);
  game.messageTime = Math.max(0, game.messageTime - dt);
  game.shake = Math.max(0, game.shake - dt * 14);

  for (const enemy of game.enemies) {
    const angle = Math.atan2(p.y - enemy.y, p.x - enemy.x);
    moveEntity(enemy, Math.cos(angle) * enemy.speed, Math.sin(angle) * enemy.speed);
    enemy.hit = Math.max(0, enemy.hit - dt);
    if (rects(p, enemy) && p.invuln <= 0) {
      const blocked = p.parry > 0;
      const betrayalShield = game.allies.some(a => a.trust > 60) && Math.random() < .18;
      if (blocked || betrayalShield) {
        enemy.hp -= 12;
        p.invuln = .35;
        showMessage(blocked ? "Parried." : "An ally pulls you clear.");
      } else {
        p.hp -= 9;
        p.invuln = .75;
        game.shake = 7;
        showMessage(`${enemy.name} cuts through the dark.`);
      }
    }
  }
  game.enemies = game.enemies.filter(enemy => {
    if (enemy.hp > 0) return true;
    game.cores++;
    if (Math.random() < .45) spawnLoot("core", enemy.x, enemy.y);
    addLog(`You killed a ${enemy.name} and took its core.`);
    return false;
  });

  if (p.hp <= 0) endGame("Killed in the Deep", "The dungeon grows quiet around you. Somewhere nearby, another lost player finds your pack.");
  if (rects(p, game.exit) && game.enemies.length === 0) nextRoom();
  if (game.depth >= 18 && game.cores >= 12 && game.allies.length >= 2) endGame("A Door Remembers Home", "Your allies hold the darkness back while your watch unlocks a real sunrise. Not everyone trusts you, but enough of them chose to stand beside you.");
  updateUi();
}

function attack() {
  if (game.state !== "play") return;
  const p = game.player;
  p.attack = .16;
  const blade = { x: p.x + (p.facing > 0 ? 12 : -34), y: p.y - 8, w: 46, h: 42 };
  for (const enemy of game.enemies) {
    if (rects(blade, enemy)) {
      enemy.hp -= 17 + game.gear * 7;
      enemy.hit = .25;
    }
  }
}

function useSkill() {
  if (game.state !== "play" || game.player.skill > 0) return;
  if (game.cores <= 0) {
    showMessage("No cores to burn.");
    return;
  }
  game.cores--;
  game.player.skill = 5;
  for (const enemy of game.enemies) {
    if (dist(game.player, enemy) < 135) enemy.hp -= 34 + game.gear * 5;
  }
  showMessage("You bite a core and exhale blue fire.");
}

function parry() {
  if (game.state !== "play") return;
  game.player.parry = .42;
}

function eatFood() {
  if (game.state !== "play") return;
  if (game.food > 0) {
    game.food--;
    game.hungerTick = 0;
    game.player.hp = clamp(game.player.hp + 14, 0, 100);
    showMessage("You eat from the ration pack.");
    updateUi();
    return;
  }
  if (game.cores > 0) {
    game.cores--;
    game.hungerTick = 0;
    game.player.hp = clamp(game.player.hp + 10, 0, 100);
    game.food += 1;
    showMessage("You eat a core. It tastes like lightning and old blood.");
    updateUi();
    return;
  }
  showMessage("No food or edible cores left.");
}

function drinkWater() {
  if (game.state !== "play") return;
  if (game.water <= 0) {
    showMessage("No water left.");
    return;
  }
  game.water--;
  game.hungerTick = 0;
  game.player.hp = clamp(game.player.hp + 8, 0, 100);
  showMessage("You drink from the water skin.");
  updateUi();
}

function interact() {
  if (game.state !== "play") return;
  const p = game.player;
  for (let i = game.loot.length - 1; i >= 0; i--) {
    const loot = game.loot[i];
    if (dist(p, loot) < 42) {
      collectLoot(loot);
      game.loot.splice(i, 1);
      return;
    }
  }
  for (const npc of game.npcs) {
    if (!npc.met && dist(p, npc) < 56) {
      npc.met = true;
      game.choiceNpc = npc;
      game.state = "choice";
      ui.choiceText.textContent = `${npc.text} Do you keep ${npc.name} close, or take what they carry before the darkness does?`;
      ui.choicePanel.classList.remove("hidden");
      return;
    }
  }
  if (game.cores >= 3) {
    game.cores -= 3;
    game.gear = clamp(game.gear + 1, 0, gearNames.length - 1);
    addLog(`You forged monster cores into ${gearNames[game.gear]}.`);
    showMessage("Cores harden into a better weapon.");
  }
}

function collectLoot(loot) {
  if (loot.item.includes("Water")) game.water += 2;
  else if (loot.item.includes("ration")) game.food += 2;
  else if (loot.item.includes("potion")) game.player.hp = clamp(game.player.hp + 24, 0, 100);
  else if (loot.kind === "core") game.cores++;
  else if (!game.pack.includes(loot.item)) game.pack.push(loot.item);
  addLog(`Found ${loot.item} from ${loot.kind === "chest" ? "a rare chest" : "the fallen"}.`);
}

function chooseNpc(befriend) {
  const npc = game.choiceNpc;
  ui.choicePanel.classList.add("hidden");
  game.state = "play";
  game.choiceNpc = null;
  if (!npc) return;
  if (befriend) {
    const trust = rnd(38, 86);
    game.allies.push({ name: npc.name, role: npc.role, trust, hunger: rnd(1, 3) });
    game.pack.push(npc.gift);
    addLog(`${npc.name} joins you. Trust: ${trust}. Gift: ${npc.gift}.`);
  } else {
    game.food += 1;
    game.water += 1;
    game.cores += Math.random() < .5 ? 1 : 0;
    addLog(`You betrayed ${npc.name}. The dungeon remembers.`);
    if (Math.random() < .28) {
      game.player.hp -= 18;
      showMessage(`${npc.name} left a hidden blade in your ribs.`);
    }
  }
  game.npcs = game.npcs.filter(n => n !== npc);
}

function nextRoom() {
  const allyBetrayal = game.allies.find(a => Math.random() * 100 > a.trust + 28);
  if (allyBetrayal) {
    game.food = Math.max(0, game.food - 2);
    game.water = Math.max(0, game.water - 1);
    game.allies = game.allies.filter(a => a !== allyBetrayal);
    addLog(`${allyBetrayal.name} vanishes with supplies before the next door opens.`);
  }
  game.depth++;
  addLog(`Room ${game.depth}: the dungeon rearranges around your watch.`);
  makeRoom(false);
}

function showMessage(text) {
  game.message = text;
  game.messageTime = 2.2;
}

function addLog(text) {
  game.log.unshift(text);
  game.log = game.log.slice(0, 8);
}

function endGame(title, text) {
  if (game.ending) return;
  game.ending = true;
  game.state = "end";
  ui.endTitle.textContent = title;
  ui.endText.textContent = text;
  ui.endPanel.classList.remove("hidden");
}

function updateUi() {
  ui.timeLeft.textContent = formatTime(game.roomTime);
  ui.darknessBar.style.width = `${clamp(game.roomTime / game.maxRoomTime, 0, 1) * 100}%`;
  ui.depth.textContent = `Depth ${game.depth}`;
  ui.hp.textContent = Math.ceil(game.player.hp);
  ui.food.textContent = game.food;
  ui.water.textContent = game.water;
  ui.cores.textContent = game.cores;
  ui.gear.textContent = gearNames[game.gear];
  ui.pack.innerHTML = game.pack.slice(-8).map(item => `<li>${item}</li>`).join("");
  ui.allies.innerHTML = game.allies.length ? game.allies.map(a => `<li>${a.name}, ${a.role} (${a.trust})</li>`).join("") : "<li>Alone</li>";
  ui.log.innerHTML = game.log.map(entry => `<li>${entry}</li>`).join("");
}

function formatTime(seconds) {
  seconds = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(seconds / 60).toString().padStart(2, "0");
  const s = (seconds % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

function draw() {
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (game.shake > 0) ctx.translate(rnd(-game.shake, game.shake), rnd(-game.shake, game.shake));
  drawFloor();
  game.walls.forEach(drawWall);
  drawExit();
  game.loot.forEach(drawLoot);
  game.npcs.forEach(drawNpc);
  game.enemies.forEach(drawEnemy);
  drawPlayer();
  drawDarkness();
  drawTextOverlays();
  ctx.restore();
}

function drawFloor() {
  ctx.fillStyle = "#15181c";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (let y = 0; y < canvas.height; y += TILE) {
    for (let x = 0; x < canvas.width; x += TILE) {
      ctx.fillStyle = (x / TILE + y / TILE) % 2 ? "#1d2025" : "#171a1f";
      ctx.fillRect(x, y, TILE, TILE);
      if (Math.random() < .012) {
        ctx.fillStyle = "#3a3d45";
        ctx.fillRect(x + rnd(2, 20), y + rnd(2, 20), rnd(3, 8), 2);
      }
    }
  }
}

function drawWall(wall) {
  ctx.fillStyle = "#303641";
  ctx.fillRect(wall.x, wall.y, wall.w, wall.h);
  ctx.fillStyle = "#191d23";
  ctx.fillRect(wall.x + 4, wall.y + 4, wall.w - 8, wall.h - 8);
  ctx.fillStyle = "#4b5360";
  ctx.fillRect(wall.x, wall.y, wall.w, 4);
}

function drawExit() {
  const e = game.exit;
  ctx.fillStyle = game.enemies.length ? "#261014" : "#73602d";
  ctx.fillRect(e.x, e.y, e.w, e.h);
  ctx.fillStyle = game.enemies.length ? "#5a2025" : "#f0c36c";
  ctx.fillRect(e.x + 10, e.y + 8, e.w - 20, e.h - 16);
}

function drawPlayer() {
  const p = game.player;
  const coat = game.gender === "female" ? "#7d384f" : "#2f5970";
  if (p.attack > 0) {
    ctx.fillStyle = "#d9d1bd";
    ctx.fillRect(p.x + (p.facing > 0 ? 18 : -22), p.y + 8, 30, 5);
  }
  ctx.fillStyle = "#14181f";
  ctx.fillRect(p.x + 3, p.y + 24, 16, 5);
  ctx.fillStyle = coat;
  ctx.fillRect(p.x + 2, p.y + 9 - p.jump * 18, 18, 18);
  ctx.fillStyle = "#c99567";
  ctx.fillRect(p.x + 5, p.y + 1 - p.jump * 18, 12, 10);
  ctx.fillStyle = "#f0c36c";
  ctx.fillRect(p.x + (p.facing > 0 ? 18 : -4), p.y + 14 - p.jump * 18, 5, 8);
  if (p.parry > 0) {
    ctx.strokeStyle = "#89d7d1";
    ctx.lineWidth = 3;
    ctx.strokeRect(p.x - 7, p.y - 7, p.w + 14, p.h + 14);
  }
}

function drawEnemy(enemy) {
  ctx.fillStyle = enemy.hit > 0 ? "#f0c36c" : "#82322f";
  ctx.fillRect(enemy.x, enemy.y, enemy.w, enemy.h);
  ctx.fillStyle = "#111";
  ctx.fillRect(enemy.x + 5, enemy.y + 7, 4, 4);
  ctx.fillRect(enemy.x + 15, enemy.y + 7, 4, 4);
  ctx.fillStyle = "#cf5a47";
  ctx.fillRect(enemy.x - 2, enemy.y + enemy.h, enemy.w + 4, 4);
}

function drawLoot(loot) {
  ctx.fillStyle = loot.kind === "chest" ? "#8f6b35" : loot.kind === "core" ? "#4da6a0" : "#656b74";
  ctx.fillRect(loot.x, loot.y, loot.w, loot.h);
  ctx.fillStyle = "#f0c36c";
  ctx.fillRect(loot.x + 7, loot.y + 5, 6, 4);
}

function drawNpc(npc) {
  ctx.fillStyle = "#314f4b";
  ctx.fillRect(npc.x + 2, npc.y + 10, 20, 20);
  ctx.fillStyle = "#bda078";
  ctx.fillRect(npc.x + 6, npc.y, 12, 12);
  ctx.fillStyle = "#cfd06e";
  ctx.fillRect(npc.x - 4, npc.y + 14, 5, 8);
}

function drawDarkness() {
  const p = game.player;
  const danger = 1 - clamp(game.roomTime / game.maxRoomTime, 0, 1);
  const radius = 340 - danger * 80 + game.allies.length * 10;
  const g = ctx.createRadialGradient(p.x + 10, p.y + 12, 45, p.x + 10, p.y + 12, radius);
  g.addColorStop(0, "rgba(0,0,0,0)");
  g.addColorStop(.56, "rgba(0,0,0,.24)");
  g.addColorStop(1, `rgba(0,0,0,${.66 + danger * .18})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = `rgba(22, 0, 20, ${danger * .22})`;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}

function drawTextOverlays() {
  ctx.font = "16px Courier New";
  ctx.fillStyle = "#f0c36c";
  ctx.fillText("Exit opens when hostile entities are dead", 22, 28);
  if (game.messageTime > 0) {
    ctx.fillStyle = "#f4efe1";
    ctx.fillRect(18, canvas.height - 54, Math.min(760, game.message.length * 10 + 24), 34);
    ctx.fillStyle = "#111317";
    ctx.fillText(game.message, 30, canvas.height - 31);
  }
}

function loop(now) {
  const dt = Math.min(.05, (now - game.last) / 1000);
  game.last = now;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}

ui.genderButtons.forEach(button => {
  button.addEventListener("click", () => {
    gender = button.dataset.gender;
    ui.genderButtons.forEach(b => b.classList.toggle("selected", b === button));
  });
});

ui.startBtn.addEventListener("click", () => {
  resetGame();
  game.state = "play";
  game.heroName = ui.heroName.value.trim() || "Ari";
  game.gender = gender;
  ui.startPanel.classList.add("hidden");
  addLog(`${game.heroName} steps past the threshold. The door behind them becomes stone.`);
});

ui.restartBtn.addEventListener("click", () => {
  ui.endPanel.classList.add("hidden");
  ui.startPanel.classList.remove("hidden");
  resetGame();
});

ui.befriendBtn.addEventListener("click", () => chooseNpc(true));
ui.betrayBtn.addEventListener("click", () => chooseNpc(false));

window.addEventListener("keydown", event => {
  const key = event.key.toLowerCase();
  keys[key] = true;
  if ([" ", "w", "a", "s", "d", "e", "f", "r", "h", "j", "k"].includes(key)) event.preventDefault();
  if (key === " " && game.state === "play") game.player.jump = .18;
  if (key === "e") interact();
  if (key === "f") eatFood();
  if (key === "r") drinkWater();
  if (key === "h") attack();
  if (key === "j") useSkill();
  if (key === "k") parry();
});

window.addEventListener("keyup", event => {
  keys[event.key.toLowerCase()] = false;
});

resetGame();
requestAnimationFrame(loop);
