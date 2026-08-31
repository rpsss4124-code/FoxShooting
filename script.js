(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const qa = (selector, root = document) => Array.from(root.querySelectorAll(selector));

  const state = {
    screen: "lobbyScreen",
    running: false,
    paused: false,
    started: false,
    time: 120,
    lives: 3,
    bullets: 15,
    maxBullets: 15,
    defeated: 0,
    combo: 0,
    bestCombo: 0,
    shots: 0,
    misses: 0,
    coins: 0,
    games: 0,
    wins: 0,
    history: [],
    timer: null,
    spawnTimer: null,
    foxTimers: [],
    selectedGun: "Free Gun",
    selectedShooter: "Free Shooter"
  };

  const screens = [
    "loadingScreen", "lobbyScreen", "profileScreen", "gunScreen",
    "shooterScreen", "historyScreen", "settingsScreen", "gameScreen",
    "winScreen", "deadScreen"
  ].map($).filter(Boolean);

  const foxes = qa("#foxArea .fox");

  function showScreen(id) {
    screens.forEach((screen) => {
      screen.classList.toggle("active", screen.id === id);
    });
    state.screen = id;
    if (id !== "gameScreen") stopGameTimers();
  }

  function formatTime(sec) {
    const m = Math.floor(Math.max(0, sec) / 60);
    const s = Math.max(0, sec) % 60;
    return String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
  }

  function updateUI() {
    ["coinAmount", "gameCoins", "walletCoins", "profileCoins", "shopCoinBalance", "coinInfoAmount", "currentGameCoins"].forEach((id) => {
      const el = $(id); if (el) el.textContent = String(state.coins);
    });
    ["gameTimer", "mainGameTimer", "hudTimer"].forEach((id) => {
      const el = $(id); if (el) el.textContent = formatTime(state.time);
    });
    ["bulletCount", "ammoCount", "currentBullets", "hudBulletCount"].forEach((id) => {
      const el = $(id); if (el) el.textContent = String(state.bullets);
    });
    const bulletDisplay = $("bulletDisplay");
    if (bulletDisplay) bulletDisplay.textContent = `${state.bullets} / ${state.maxBullets}`;
    const savedBullets = $("savedBulletCount");
    if (savedBullets) savedBullets.textContent = String(state.bullets);

    const lives = $("livesDisplay");
    if (lives) qa(".life", lives).forEach((el, i) => el.classList.toggle("active", i < state.lives));

    ["comboCount", "comboNumber", "hudComboNumber"].forEach((id) => { const el = $(id); if (el) el.textContent = String(state.combo); });
    ["foxesDefeated", "hudFoxCount", "winFoxCount", "deadFoxCount"].forEach((id) => { const el = $(id); if (el) el.textContent = String(state.defeated); });
    ["totalShots", "winShotsCount", "deadShotsCount", "summaryShots"].forEach((id) => { const el = $(id); if (el) el.textContent = String(state.shots); });
    ["missedShots", "winMissCount", "deadMissCount", "summaryMisses"].forEach((id) => { const el = $(id); if (el) el.textContent = String(state.misses); });
    ["profileLevel", "profilePageLevel", "savedPlayerLevel"].forEach((id) => { const el = $(id); if (el) el.textContent = id === "savedPlayerLevel" ? "1" : "Level 1"; });
    ["profileName", "profilePageName", "savedPlayerName"].forEach((id) => { const el = $(id); if (el) el.textContent = "Player"; });
    ["profileId", "profilePageId", "savedPlayerId"].forEach((id) => { const el = $(id); if (el) el.textContent = id === "savedPlayerId" ? "100001" : "ID: 100001"; });
  }

  function save() {
    try {
      localStorage.setItem("foxShooterGameData", JSON.stringify({
        coins: state.coins, games: state.games, wins: state.wins,
        history: state.history, selectedGun: state.selectedGun,
        selectedShooter: state.selectedShooter
      }));
    } catch (_) {}
  }

  function load() {
    try {
      const data = JSON.parse(localStorage.getItem("foxShooterGameData") || "null");
      if (!data) return;
      state.coins = Number(data.coins) || 0;
      state.games = Number(data.games) || 0;
      state.wins = Number(data.wins) || 0;
      state.history = Array.isArray(data.history) ? data.history.slice(0, 20) : [];
      state.selectedGun = data.selectedGun || "Free Gun";
      state.selectedShooter = data.selectedShooter || "Free Shooter";
    } catch (_) {}
  }

  function stopGameTimers() {
    if (state.timer) clearInterval(state.timer);
    if (state.spawnTimer) clearInterval(state.spawnTimer);
    state.timer = null; state.spawnTimer = null;
    state.foxTimers.forEach(clearTimeout); state.foxTimers = [];
  }

  function hideFoxes() { foxes.forEach((fox) => fox.classList.add("hidden")); }

  function resetGame() {
    stopGameTimers(); hideFoxes();
    state.running = true; state.paused = false; state.started = true;
    state.time = 120; state.lives = 3; state.bullets = state.maxBullets;
    state.defeated = 0; state.combo = 0; state.bestCombo = 0; state.shots = 0; state.misses = 0;
    $("gameSettingsMenu")?.classList.add("hidden");
    $("pauseOverlay")?.classList.add("hidden");
    showScreen("gameScreen");
    updateUI();
    startTimer();
    startSpawning();
  }

  function startTimer() {
    state.timer = setInterval(() => {
      if (!state.running || state.paused) return;
      state.time--;
      updateUI();
      if (state.time <= 0) endGame(false, "Time Up");
    }, 1000);
  }

  function startSpawning() {
    spawnFox();
    state.spawnTimer = setInterval(spawnFox, 1800);
  }

  function spawnFox() {
    if (!state.running || state.paused) return;
    const fox = foxes.find((f) => f.classList.contains("hidden"));
    if (!fox) return;
    fox.style.left = `${8 + Math.random() * 82}%`;
    fox.style.top = `${8 + Math.random() * 70}%`;
    fox.classList.remove("hidden");
    const timer = setTimeout(() => {
      if (!fox.classList.contains("hidden")) {
        fox.classList.add("hidden");
        loseLife();
      }
    }, 4200);
    state.foxTimers.push(timer);
  }

  function useBullet() {
    if (!state.running || state.paused || state.bullets <= 0) {
      if (state.running && state.bullets <= 0) showMessage("OUT OF BULLETS");
      return false;
    }
    state.bullets--; state.shots++; updateUI(); return true;
  }

  function shoot(fox) {
    if (!state.running || state.paused) return;
    if (!useBullet()) return;
    if (!fox) { state.misses++; state.combo = 0; showMessage("MISS!"); updateUI(); return; }
    fox.classList.add("hidden");
    state.defeated++; state.combo++; state.bestCombo = Math.max(state.bestCombo, state.combo);
    const reward = 10 + state.combo * 2;
    state.coins += reward;
    showCombo(reward);
    updateUI();
    if (state.defeated >= 3) endGame(true, "All Foxes Defeated");
  }

  function shootNext() {
    const target = foxes.find((f) => !f.classList.contains("hidden"));
    shoot(target || null);
  }

  function loseLife() {
    if (!state.running || state.paused) return;
    state.lives = Math.max(0, state.lives - 1); state.combo = 0; updateUI();
    showMessage("A FOX ESCAPED!");
    if (state.lives <= 0) endGame(false, "No Lives Left");
  }

  function showMessage(text) {
    const box = $("gameMessage"), label = $("gameMessageText");
    if (!box || !label) return;
    label.textContent = text; box.classList.remove("hidden");
    clearTimeout(box._hideTimer);
    box._hideTimer = setTimeout(() => box.classList.add("hidden"), 1000);
  }

  function showCombo(reward) {
    const box = $("comboDisplay"), text = $("comboText");
    if (box && text) {
      text.textContent = `${state.combo} HIT COMBO! +${reward} 🪙`;
      box.classList.remove("hidden");
      clearTimeout(box._hideTimer);
      box._hideTimer = setTimeout(() => box.classList.add("hidden"), 900);
    }
    const coinEffect = $("coinRewardEffect"), rewardAmount = $("rewardAmount");
    if (coinEffect && rewardAmount) { rewardAmount.textContent = `+${reward} 🪙`; coinEffect.classList.remove("hidden"); }
  }

  function endGame(won, reason) {
    if (!state.started) return;
    state.running = false; state.paused = false; stopGameTimers(); hideFoxes();
    state.games++;
    if (won) { state.wins++; state.coins += 50; }
    const record = { won, score: state.defeated, coins: won ? 50 : 0, combo: state.bestCombo, shots: state.shots, misses: state.misses, time: state.time, reason: reason || "", date: new Date().toLocaleString() };
    state.history.unshift(record); state.history = state.history.slice(0, 20); save(); updateUI();
    fillResults(won, record);
    showScreen(won ? "winScreen" : "deadScreen");
  }

  function fillResults(won, record) {
    const set = (id, value) => { const el = $(id); if (el) el.textContent = value; };
    set("winCoins", `+${record.coins} 🪙`); set("deadCoins", "0 🪙");
    set("deadFoxes", String(record.score)); set("finalWinCoins", `+${record.coins} 🪙`); set("finalDeadCoins", "0 🪙");
    set("finalWinCombo", `${record.combo} HIT`); set("finalDeadCombo", `${record.combo} HIT`); set("finalDeadFoxes", `${record.score} / 3`);
    set("winFoxCount", `${record.score} / 3`); set("winComboCount", `${record.combo} HIT`); set("winShotsCount", String(record.shots)); set("winMissCount", String(record.misses)); set("winTimeRemaining", formatTime(record.time));
    set("deadFoxCount", `${record.score} / 3`); set("deadLivesCount", `${state.lives} / 3`); set("deadShotsCount", String(record.shots)); set("deadMissCount", String(record.misses));
  }

  function renderHistory() {
    const list = $("historyList"); if (!list) return;
    if (!state.history.length) { list.innerHTML = '<p class="no-history">No Game History</p>'; return; }
    list.innerHTML = state.history.slice(0, 20).map((item, i) => `
      <div class="history-item">
        <div class="history-result">${item.won ? "🏆 WIN" : "❌ LOSS"} — Game ${state.history.length - i}</div>
        <div class="history-details"><span>Foxes: ${item.score}</span><span>Coins: ${item.coins} 🪙</span><span>Combo: ${item.combo || 0}</span><small>${item.date || ""}</small></div>
      </div>`).join("");
  }

  function toggleScope() {
    const scope = $("scope"); if (scope) scope.classList.toggle("hidden");
    const overlay = $("scopeOverlay"); if (overlay) overlay.classList.toggle("hidden");
  }

  function togglePause() {
    if (!state.started || state.screen !== "gameScreen") return;
    state.paused = !state.paused; state.running = !state.paused;
    const pause = $("pauseOverlay"); if (pause) pause.classList.toggle("hidden", !state.paused);
    if (state.paused) { const p = $("pauseMenu"); if (p) p.classList.remove("hidden"); }
  }

  function exitToLobby() {
    stopGameTimers(); hideFoxes(); state.running = false; state.paused = false; state.started = false;
    $("gameSettingsMenu")?.classList.add("hidden"); $("pauseOverlay")?.classList.add("hidden");
    save(); showScreen("lobbyScreen"); updateUI();
  }

  function buy(cost, message) {
    if (state.coins < cost) { alert("Not enough coins!"); return false; }
    state.coins -= cost; save(); updateUI(); alert(message || "Purchase successful!"); return true;
  }

  function bind() {
    $("startGameButton")?.addEventListener("click", resetGame);
    $("profileButton")?.addEventListener("click", () => showScreen("profileScreen"));
    $("gunButton")?.addEventListener("click", () => showScreen("gunScreen"));
    $("shooterButton")?.addEventListener("click", () => showScreen("shooterScreen"));
    $("historyButton")?.addEventListener("click", () => { renderHistory(); showScreen("historyScreen"); });
    $("settingsButton")?.addEventListener("click", () => showScreen("settingsScreen"));

    $("profileBackButton")?.addEventListener("click", () => showScreen("lobbyScreen"));
    $("gunBackButton")?.addEventListener("click", () => showScreen("lobbyScreen"));
    $("shooterBackButton")?.addEventListener("click", () => showScreen("lobbyScreen"));
    $("historyBackButton")?.addEventListener("click", () => showScreen("lobbyScreen"));
    $("settingsBackButton")?.addEventListener("click", () => showScreen("lobbyScreen"));
    $("settingsExitButton")?.addEventListener("click", () => showScreen("lobbyScreen"));

    $("shootButton")?.addEventListener("click", shootNext);
    $("scopeButton")?.addEventListener("click", toggleScope);
    $("gameSettingsButton")?.addEventListener("click", () => $("gameSettingsMenu")?.classList.toggle("hidden"));
    $("gameExitButton")?.addEventListener("click", exitToLobby);
    $("resumeButton")?.addEventListener("click", togglePause);
    $("resumeGameButton")?.addEventListener("click", togglePause);
    $("pauseExitButton")?.addEventListener("click", exitToLobby);
    $("restartGameButton")?.addEventListener("click", resetGame);
    $("winLobbyButton")?.addEventListener("click", exitToLobby);
    $("deadLobbyButton")?.addEventListener("click", exitToLobby);
    $("finalWinContinue")?.addEventListener("click", exitToLobby);
    $("finalDeadLobby")?.addEventListener("click", exitToLobby);
    $("finalDeadRetry")?.addEventListener("click", resetGame);
    $("resultPlayAgain")?.addEventListener("click", resetGame);
    $("resultBackToLobby")?.addEventListener("click", exitToLobby);

    foxes.forEach((fox) => fox.addEventListener("click", (e) => { e.preventDefault(); shoot(fox); }));

    qa(".select-gun-button").forEach((btn) => btn.addEventListener("click", () => { state.selectedGun = "Free Gun"; alert("Free Gun selected!"); save(); }));
    qa(".select-shooter-button").forEach((btn) => btn.addEventListener("click", () => { state.selectedShooter = "Free Shooter"; alert("Free Shooter selected!"); save(); }));
    qa(".buy-bullet-button").forEach((btn) => btn.addEventListener("click", () => { const amount = /30/.test(btn.textContent) ? 30 : 15; state.bullets = Math.min(99, state.bullets + amount); updateUI(); save(); alert(`+${amount} bullets added!`); }));
    qa(".buy-gun-button").forEach((btn) => btn.addEventListener("click", () => buy(100, "Gun 2 purchased!")));
    qa(".buy-shooter-button").forEach((btn) => btn.addEventListener("click", () => buy(150, "Shooter 2 purchased!")));

    $("popupCloseButton")?.addEventListener("click", () => $("gamePopup")?.classList.add("hidden"));
    $("closeInGameSettings")?.addEventListener("click", () => $("inGameSettings")?.classList.add("hidden"));
    $("closeShopButton")?.addEventListener("click", () => $("shopSection")?.classList.add("hidden"));
    $("closeProfileButton")?.addEventListener("click", () => $("profileSection")?.classList.add("hidden"));
    $("closeHistoryButton")?.addEventListener("click", () => $("historySection")?.classList.add("hidden"));

    document.addEventListener("keydown", (e) => {
      if (e.code === "Space" && state.screen === "gameScreen") { e.preventDefault(); shootNext(); }
      if (e.code === "Escape" && state.screen === "gameScreen") togglePause();
    });
    window.addEventListener("beforeunload", save);
  }

  function startLoading() {
    const loading = $("loadingScreen"), progress = $("loadingProgress");
    if (!loading || !progress) { showScreen("lobbyScreen"); return; }
    let value = 0;
    const interval = setInterval(() => {
      value += 10; progress.style.width = value + "%";
      if (value >= 100) { clearInterval(interval); setTimeout(() => showScreen("lobbyScreen"), 180); }
    }, 55);
  }

  document.addEventListener("DOMContentLoaded", () => {
    load(); updateUI(); bind(); showScreen("loadingScreen"); startLoading();
    setInterval(save, 5000);
  });
})();
