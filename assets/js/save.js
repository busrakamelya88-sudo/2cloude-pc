const SAVE_KEY = 'hwu_save';

export class SaveSystem {
  constructor() {
    this.data = {
      credits: 50000,
      owned: ['bmw_m3'],
      selected: 'bmw_m3',
      completed: [],
      settings: { quality: 'high', audio: true, masterVolume: 0.7 },
      progress: 0
    };
    this.loaded = false;
  }

  load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        this.data = { ...this.data, ...parsed };
      }
    } catch (e) {
      console.warn('Save load failed', e);
    }
    this.loaded = true;
    return this.data;
  }

  save() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.data));
    } catch (e) {
      console.warn('Save write failed', e);
    }
  }

  get(key) { return this.data[key]; }
  set(key, val) { this.data[key] = val; this.save(); }
  addCredits(amt) { this.data.credits = Math.max(0, this.data.credits + amt); this.save(); }
  spendCredits(amt) {
    if (this.data.credits >= amt) { this.data.credits -= amt; this.save(); return true; }
    return false;
  }
  owns(id) { return this.data.owned.includes(id); }
  own(id) { if (!this.owns(id)) this.data.owned.push(id); this.save(); }
  select(id) { this.data.selected = id; this.save(); }
  complete(raceId) { if (!this.data.completed.includes(raceId)) this.data.completed.push(raceId); this.save(); }
}

export const save = new SaveSystem();
