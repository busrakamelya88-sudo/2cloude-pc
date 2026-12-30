export class UI {
  constructor() {
    this.root = document.getElementById('ui-root');
    this.menu = document.getElementById('main-menu');
    this.hud = document.getElementById('hud');
    this.speedEl = document.getElementById('speed');
    this.rpmEl = document.getElementById('rpm');
    this.gearEl = document.getElementById('gear');
    this.nitroEl = document.getElementById('nitro-fill');
    this.posEl = document.getElementById('position');
    this.damageEl = document.getElementById('damage');
    this.creditsEl = document.getElementById('credits');
    this.controlsHint = document.getElementById('controls-hint');
    this.raceHud = document.getElementById('race-hud');
    this.raceEventEl = document.getElementById('race-event');
    this.raceLapEl = document.getElementById('race-lap');
    this.raceLapTotalEl = document.getElementById('race-lap-total');
    this.raceCpEl = document.getElementById('race-cp');
    this.raceCpTotalEl = document.getElementById('race-cp-total');
    this.raceTimeEl = document.getElementById('race-time');
    this.raceResult = document.getElementById('race-result');
    this.resultRewardEl = document.getElementById('result-reward');
    this.resultTimeEl = document.getElementById('result-time');
    this.resultPosEl = document.getElementById('result-pos');
    this.state = 'menu';
  }

  showMenu() {
    this.state = 'menu';
    this.menu.classList.remove('hidden');
    this.hud.classList.add('hidden');
    this.raceHud.classList.add('hidden');
    this.raceResult.classList.add('hidden');
    document.getElementById('continue-btn').disabled = !this.hasSave();
  }

  showHud() {
    this.state = 'hud';
    this.menu.classList.add('hidden');
    this.hud.classList.remove('hidden');
    this.raceHud.classList.add('hidden');
    this.raceResult.classList.add('hidden');
  }

  showRaceHud() { this.raceHud.classList.remove('hidden'); }
  hideRaceHud() { this.raceHud.classList.add('hidden'); }

  setSpeed(kmh) { this.speedEl.textContent = Math.round(kmh); }
  setRpm(rpm) {
    this.rpmEl.textContent = Math.round(rpm);
    this.rpmEl.style.color = rpm > 6200 ? '#ff4444' : '#00e5ff';
  }
  setGear(gear) { this.gearEl.textContent = gear; }
  setNitro(percent) { this.nitroEl.style.width = percent + '%'; }
  setPosition(pos) { this.posEl.textContent = pos; }
  setDamage(dmg) {
    this.damageEl.textContent = Math.round(dmg);
    this.damageEl.style.color = dmg > 60 ? '#ff4444' : dmg > 30 ? '#ffcc00' : '#00e5ff';
  }
  setCredits(c) { this.creditsEl.textContent = c; }

  setRaceInfo(progress, elapsed, lap, totalLaps, position) {
    this.raceHud.classList.remove('hidden');
    this.raceLapEl.textContent = lap;
    this.raceLapTotalEl.textContent = '/ ' + totalLaps;
    this.setRacePosition(position);
    this.raceTimeEl.textContent = elapsed.toFixed(1);
  }

  setRaceEvent(name) {
    if (this.raceEventEl) this.raceEventEl.textContent = name;
  }

  setRacePosition(pos) {
    if (this.posEl) this.posEl.textContent = pos;
  }

  setRaceCheckpoint(cp, total) {
    if (this.raceCpEl) this.raceCpEl.textContent = cp;
    if (this.raceCpTotalEl) this.raceCpTotalEl.textContent = '/ ' + total;
  }

  showRaceResult(reward, elapsed, position) {
    this.hud.classList.add('hidden');
    this.raceHud.classList.add('hidden');
    this.raceResult.classList.remove('hidden');
    this.resultRewardEl.textContent = reward;
    this.resultTimeEl.textContent = elapsed.toFixed(2);
    this.resultPosEl.textContent = position;
  }

  hideRaceResult() { this.raceResult.classList.add('hidden'); }

  hasSave() {
    try { return !!localStorage.getItem('hwu_save'); } catch(e) { return false; }
  }

  bind(handlers) {
    document.getElementById('play-btn').onclick = () => { handlers.onPlay && handlers.onPlay(); };
    document.getElementById('continue-btn').onclick = () => { handlers.onContinue && handlers.onContinue(); };
    document.getElementById('garage-btn').onclick = () => { handlers.onGarage && handlers.onGarage(); };
    document.getElementById('settings-btn').onclick = () => { handlers.onSettings && handlers.onSettings(); };
    document.getElementById('events-btn').onclick = () => { handlers.onEvents && handlers.onEvents(); };
    document.getElementById('exit-btn').onclick = () => { handlers.onExit && handlers.onExit(); };
    document.getElementById('result-continue').onclick = () => { handlers.onResultContinue && handlers.onResultContinue(); };
  }

  togglePause(paused) {
    document.getElementById('pause').classList.toggle('hidden', !paused);
  }

  resize() {}
}

export const ui = new UI();
