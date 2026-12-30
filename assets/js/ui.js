import { VEHICLE_MODS, MOD_TYPES } from './config.js';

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

  showGarage(vehicles, owned, selected, onSelect, onBack, save) {
    const list = document.getElementById('garage-list');
    list.innerHTML = '';
    this.menu.classList.add('hidden');
    document.getElementById('garage-menu').classList.remove('hidden');
    this._garageHandlers = { onSelect, onBack, save };

    // Build mod HTML for selected vehicle if owned
    const selDef = vehicles.find(v => v.id === selected);
    let modPanel = '';
    if (selDef && owned.includes(selected)) {
      const modHtml = MOD_TYPES.map(modType => {
        const tier = save.getModTier(selected, modType);
        const mod = VEHICLE_MODS[modType];
        const nextTier = tier + 1;
        const tierData = mod.tiers[nextTier - 1];
        const ownedNext = tier >= nextTier;
        const canAfford = tierData && save.canAfford(tierData.cost);
        const installed = tier > 0 ? ` (L${tier} installed)` : '';
        const btnDisabled = ownedNext || !tierData || !canAfford;
        const btnLabel = ownedNext ? 'MAX' : (tierData ? `BUY L${nextTier} ${tierData.cost} cr` : 'MAX');
        return `
          <div style="display:flex;align-items:center;justify-content:space-between;padding:6px 10px;background:rgba(255,255,255,0.03);border-radius:4px;margin:4px 0;">
            <span style="color:var(--text);font-size:0.85rem">${mod.name}${installed}</span>
            <span style="color:var(--muted);font-size:0.75rem">${tierData ? tierData.desc : '—'}</span>
            <button class="btn" data-mod="${modType}" data-vehicle="${selected}" ${btnDisabled ? 'disabled' : ''} style="font-size:0.7rem;padding:4px 8px">${btnLabel}</button>
          </div>
        `;
      }).join('');
      modPanel = `
        <div style="margin-top:14px;padding-top:10px;border-top:1px solid rgba(255,255,255,0.15);">
          <div style="color:var(--accent);font-weight:700;margin-bottom:6px">MODIFICATIONS — ${selDef.name}</div>
          ${modHtml}
        </div>
      `;
    }

    vehicles.forEach(v => {
      const ownedNow = owned.includes(v.id);
      const isSel = selected === v.id;
      const row = document.createElement('div');
      row.style.display = 'flex';
      row.style.alignItems = 'center';
      row.style.justifyContent = 'space-between';
      row.style.padding = '10px 14px';
      row.style.background = isSel ? 'rgba(0,229,255,0.15)' : 'rgba(255,255,255,0.03)';
      row.style.border = '1px solid ' + (isSel ? 'var(--accent)' : 'rgba(0,229,255,0.15)');
      row.style.borderRadius = '4px';
      row.style.cursor = ownedNow ? 'pointer' : 'default';
      row.style.opacity = ownedNow ? '1' : '0.45';
      const info = document.createElement('span');
      info.textContent = v.name + '  ·  ' + v.make + '  ·  ' + v.price + ' cr';
      info.style.color = isSel ? 'var(--accent)' : 'var(--text)';
      info.style.fontWeight = '700';
      const badge = document.createElement('span');
      if (isSel) { badge.textContent = 'DRIVING'; badge.style.color = 'var(--accent)'; badge.style.fontSize = '0.7rem'; badge.style.fontWeight = '900'; }
      else if (!ownedNow) { badge.textContent = 'LOCKED'; badge.style.color = '#ff4444'; badge.style.fontSize = '0.7rem'; }
      else { badge.textContent = 'OWNED'; badge.style.color = '#00e5ff'; badge.style.fontSize = '0.7rem'; }
      row.appendChild(info);
      row.appendChild(badge);
      if (ownedNow) {
        row.onclick = () => { onSelect(v.id); };
      }
      list.appendChild(row);
    });

    // Insert mod panel after list
    const modContainer = document.createElement('div');
    modContainer.innerHTML = modPanel;
    list.parentNode.insertBefore(modContainer, list.nextSibling);

    // Wire mod purchase buttons
    modContainer.querySelectorAll('button[data-mod]').forEach(btn => {
      btn.onclick = (e) => {
        e.preventDefault();
        const vid = btn.dataset.vehicle;
        const modType = btn.dataset.mod;
        const tier = save.getModTier(vid, modType) + 1;
        const tierData = VEHICLE_MODS[modType].tiers[tier - 1];
        if (tierData && save.canAfford(tierData.cost) && this._garageHandlers.save) {
          if (this._garageHandlers.save.spendCredits(tierData.cost)) {
            this._garageHandlers.save.setModTier(vid, modType, tier);
            this._garageHandlers.save.setCredits(save.get('credits'));
            // Refresh garage
            this.showGarage(vehicles, owned, selected, onSelect, onBack, save);
          }
        }
      };
    });
  }

  hideGarage() {
    document.getElementById('garage-menu').classList.add('hidden');
    // Remove any mod panel
    const existing = document.getElementById('garage-menu').nextElementSibling;
    if (existing && existing.classList.contains('mod-panel')) existing.remove();
  }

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
