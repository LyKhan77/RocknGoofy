import type { EventBus, GearTabId } from '../core/eventBus';

export interface ShopOption {
  id: string;
  value: string;
  label: string;
  price: number;
  unlocked: boolean;
}

export interface GearUiSnapshot {
  activeTab: GearTabId;
  picks: number;
  unlockCount: number;
  schemaVersion: number;
  bestCount: number;
  guitar: {
    body: string;
    finish: string;
    primary: number;
    secondary: number;
    hardware: string;
    pickguard: string;
    strapColor: number;
  };
  neckSkin: {
    surface: string;
    inlay: string;
    paletteName: string;
    fretGlow: boolean;
  };
  catalog: {
    bodies: ShopOption[];
    finishes: ShopOption[];
    surfaces: ShopOption[];
    inlays: ShopOption[];
    tints: readonly number[];
    hardware: readonly string[];
    pickguards: readonly string[];
    palettes: readonly { id: string; label: string }[];
  };
}

function el(id: string): HTMLElement {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing DOM element #${id}`);
  return node;
}

export class GearScreenView {
  private readonly picksEl = el('gearPicks');
  private readonly statusEl = el('gearStatus');
  private readonly rotBar = el('gearRotBar');
  private readonly jsonBox = el('profileJsonBox') as HTMLTextAreaElement;

  constructor(
    private readonly bus: EventBus,
    private readonly readSnapshot: () => GearUiSnapshot,
    private readonly getExportJson: () => string,
  ) {
    el('btnGearDone').onclick = () => this.bus.emit('action:closeGear');
    el('btnGearRotLeft').onclick = () => this.bus.emit('action:rotatePreview', { delta: -0.55 });
    el('btnGearRotRight').onclick = () => this.bus.emit('action:rotatePreview', { delta: 0.55 });

    const tabs = el('gearTabs');
    tabs.onclick = (e) => {
      const b = (e.target as HTMLElement).closest('button');
      if (!b?.dataset.tab) return;
      this.bus.emit('action:setGearTab', { tab: b.dataset.tab as GearTabId });
    };

    el('btnExportProfile').onclick = () => {
      const text = this.getExportJson();
      this.jsonBox.value = text;
      try {
        const blob = new Blob([text], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'rock-n-goofy-profile.json';
        a.click();
        URL.revokeObjectURL(url);
      } catch {
        /* fallback: JSON is already shown in textarea */
      }
      this.statusEl.textContent = 'Profile exported to JSON.';
    };

    const fileInput = el('profileFile') as HTMLInputElement;
    el('btnImportProfileFile').onclick = () => fileInput.click();
    fileInput.onchange = () => {
      const f = fileInput.files?.[0];
      if (!f) return;
      f.text().then((text) => {
        this.jsonBox.value = text;
        this.bus.emit('action:importProfile', { text });
      });
    };

    el('btnImportProfileText').onclick = () => {
      this.bus.emit('action:importProfile', { text: this.jsonBox.value });
    };

    bus.on('gear:updated', ({ statusMessage }) => {
      if (statusMessage !== undefined) this.statusEl.textContent = statusMessage;
      this.render();
    });
    this.render();
  }

  render(): void {
    const snap = this.readSnapshot();
    this.picksEl.textContent = `${snap.picks} Picks`;

    const tabs = el('gearTabs');
    for (const child of tabs.children) {
      const b = child as HTMLElement;
      b.classList.toggle('sel', b.dataset.tab === snap.activeTab);
    }
    el('gearTabGuitar').classList.toggle('hidden', snap.activeTab !== 'guitar');
    el('gearTabNeck').classList.toggle('hidden', snap.activeTab !== 'neck');
    el('gearTabProfile').classList.toggle('hidden', snap.activeTab !== 'profile');
    this.rotBar.classList.toggle('hidden', snap.activeTab !== 'guitar');

    // Guitar tab
    this.renderShopRow('gBody', snap.catalog.bodies, snap.guitar.body, (v) =>
      this.bus.emit('action:updateGuitar', { field: 'body', value: v }),
    );
    this.renderShopRow('gFinish', snap.catalog.finishes, snap.guitar.finish, (v) =>
      this.bus.emit('action:updateGuitar', { field: 'finishKind', value: v }),
    );
    this.renderSwatches('gPrimary', snap.catalog.tints, snap.guitar.primary, (idx) =>
      this.bus.emit('action:updateGuitar', { field: 'primary', value: idx }),
    );
    this.renderSwatches('gSecondary', snap.catalog.tints, snap.guitar.secondary, (idx) =>
      this.bus.emit('action:updateGuitar', { field: 'secondary', value: idx }),
    );
    this.renderSimpleRow('gHardware', snap.catalog.hardware, snap.guitar.hardware, (v) =>
      this.bus.emit('action:updateGuitar', { field: 'hardware', value: v }),
    );
    this.renderSimpleRow('gPickguard', snap.catalog.pickguards, snap.guitar.pickguard, (v) =>
      this.bus.emit('action:updateGuitar', { field: 'pickguard', value: v }),
    );
    this.renderSwatches('gStrap', snap.catalog.tints, snap.guitar.strapColor, (idx) =>
      this.bus.emit('action:updateGuitar', { field: 'strapColor', value: idx }),
    );

    // NeckSkin tab
    this.renderShopRow('nSurface', snap.catalog.surfaces, snap.neckSkin.surface, (v) =>
      this.bus.emit('action:updateNeckSkin', { field: 'surface', value: v }),
    );
    this.renderShopRow('nInlay', snap.catalog.inlays, snap.neckSkin.inlay, (v) =>
      this.bus.emit('action:updateNeckSkin', { field: 'inlay', value: v }),
    );
    const palWrap = el('nPalette');
    palWrap.innerHTML = '';
    for (const p of snap.catalog.palettes) {
      const btn = document.createElement('button');
      btn.dataset.val = p.id;
      btn.textContent = p.label;
      btn.classList.toggle('sel', snap.neckSkin.paletteName === p.id);
      btn.onclick = () => this.bus.emit('action:updateNeckSkin', { field: 'palette', value: p.id });
      palWrap.appendChild(btn);
    }
    const glowWrap = el('nGlow');
    glowWrap.innerHTML = '';
    for (const [label, on] of [
      ['Fret Glow: Off', false],
      ['Fret Glow: On', true],
    ] as const) {
      const btn = document.createElement('button');
      btn.dataset.val = String(on);
      btn.textContent = label;
      btn.classList.toggle('sel', snap.neckSkin.fretGlow === on);
      btn.onclick = () => this.bus.emit('action:updateNeckSkin', { field: 'fretGlow', value: on });
      glowWrap.appendChild(btn);
    }

    // Profile tab
    el('profileMeta').textContent =
      `Profile schema v${snap.schemaVersion} · ${snap.picks} Picks · ` +
      `${snap.unlockCount} unlocked items · ${snap.bestCount} recorded best scores.`;
  }

  private renderShopRow(
    containerId: string,
    items: ShopOption[],
    activeValue: string,
    onEquip: (val: string) => void,
  ): void {
    const wrap = el(containerId);
    wrap.innerHTML = '';
    for (const item of items) {
      const btn = document.createElement('button');
      btn.dataset.val = item.value;
      btn.dataset.itemId = item.id;
      if (item.unlocked) {
        btn.textContent = item.label;
        btn.classList.toggle('sel', item.value === activeValue);
        btn.onclick = () => onEquip(item.value);
      } else {
        btn.textContent = `${item.label} (${item.price}P)`;
        btn.classList.add('lockedItem');
        btn.onclick = () => this.bus.emit('action:unlockGear', { itemId: item.id });
      }
      wrap.appendChild(btn);
    }
  }

  private renderSimpleRow(
    containerId: string,
    values: readonly string[],
    activeValue: string,
    onSelect: (val: string) => void,
  ): void {
    const wrap = el(containerId);
    wrap.innerHTML = '';
    for (const v of values) {
      const btn = document.createElement('button');
      btn.dataset.val = v;
      btn.textContent = v.replace(/^./, (c) => c.toUpperCase());
      btn.classList.toggle('sel', v === activeValue);
      btn.onclick = () => onSelect(v);
      wrap.appendChild(btn);
    }
  }

  private renderSwatches(
    containerId: string,
    hexes: readonly number[],
    activeIdx: number,
    onSelect: (idx: number) => void,
  ): void {
    const wrap = el(containerId);
    wrap.innerHTML = '';
    hexes.forEach((hex, idx) => {
      const btn = document.createElement('button');
      btn.className = 'swatchBtn';
      btn.dataset.val = String(idx);
      btn.style.background = '#' + hex.toString(16).padStart(6, '0');
      btn.classList.toggle('sel', idx === activeIdx);
      btn.onclick = () => onSelect(idx);
      wrap.appendChild(btn);
    });
  }
}
