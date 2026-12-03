import type { CreatorTab, EventBus, NpcSlotRole } from '../core/eventBus';

export interface MemberCardData {
  role: 'guitarist' | NpcSlotRole;
  roleLabel: string;
  tourNumber: string;
  name: string;
  body: string;
  hairStyle: string;
  hairLabel: string;
  face: string;
  outfit: string;
  accessory: string;
  seedHex: string;
  locked: boolean;
  avatarUrl: string;
}

export interface CreatorViewData {
  name: string;
  body: string;
  skinTone: number;
  hairStyle: string;
  hairColor: number;
  face: string;
  accessory: string | null;
  tab: CreatorTab;
  garments: Record<GarmentSegmentKey, { id: string; color: number; accent: number }>;
  options: {
    bodies: readonly string[];
    skins: readonly number[];
    hairStyles: readonly { id: string; label: string }[];
    tints: readonly number[];
    faces: readonly string[];
    accessories: readonly (string | null)[];
    tops: readonly GarmentOption[];
    bottoms: readonly GarmentOption[];
    shoes: readonly GarmentOption[];
  };
}

export type GarmentSegmentKey = 'top' | 'bottom' | 'shoes';
/** thumb is a cached 3D render data URL, or '' while it is still queued (card shows its label). */
export interface GarmentOption {
  id: string;
  label: string;
  thumb: string;
}

const TABS: readonly CreatorTab[] = ['build', 'head', 'top', 'bottom', 'feet'];
const TAB_SEGMENT: Partial<Record<CreatorTab, GarmentSegmentKey>> = { top: 'top', bottom: 'bottom', feet: 'shoes' };
const SEGMENT_OPTIONS = { top: 'tops', bottom: 'bottoms', shoes: 'shoes' } as const;
/** Matches .creatorGrid grid-template-columns in main.css. */
const GRID_COLUMNS = 3;

export interface BandUiSnapshot {
  cards: MemberCardData[];
  creator: CreatorViewData;
}

function el(id: string): HTMLElement {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing DOM element #${id}`);
  return node;
}

function pretty(v: string | null): string {
  if (!v) return 'None';
  return v
    .replace(/([A-Z])/g, ' $1')
    .replace(/^./, (c) => c.toUpperCase());
}

export class BandScreenView {
  private readonly cardsWrap = el('bandCards');
  private readonly nameInput = el('creatorName') as HTMLInputElement;
  private builtCreator = false;
  private gridTab: CreatorTab | null = null;
  private currentTab: CreatorTab = 'build';

  constructor(
    private readonly bus: EventBus,
    private readonly readSnapshot: () => BandUiSnapshot,
  ) {
    el('btnRerollAll').onclick = () => this.bus.emit('action:rerollAllNpcs');
    el('btnBandStart').onclick = () => this.bus.emit('action:closeBand');
    el('btnCreatorDone').onclick = () => {
      this.bus.emit('action:previewGuitarist', null);
      this.bus.emit('action:closeCreator');
    };
    for (const btn of el('creatorTabs').querySelectorAll<HTMLButtonElement>('[data-tab]')) {
      btn.onclick = () => this.bus.emit('action:setCreatorTab', { tab: btn.dataset.tab as CreatorTab });
    }
    const stepTab = (dir: number): void => {
      const i = TABS.indexOf(this.currentTab);
      this.bus.emit('action:setCreatorTab', { tab: TABS[(i + dir + TABS.length) % TABS.length] });
    };
    window.addEventListener('keydown', (e) => {
      if (el('creatorScreen').classList.contains('hidden') || document.activeElement === this.nameInput) return;
      if (e.code === 'KeyQ') stepTab(-1);
      else if (e.code === 'KeyE') stepTab(1);
      else if (e.code === 'Escape') this.bus.emit('action:previewGuitarist', null);
      else if (e.code.startsWith('Arrow') && this.moveGridFocus(e.code === 'ArrowLeft' ? -1 : e.code === 'ArrowRight' ? 1 : 0, e.code === 'ArrowUp' ? -1 : e.code === 'ArrowDown' ? 1 : 0)) {
        e.preventDefault();
      }
    });
    bus.on('input:padNav', ({ dx, dy }) => {
      if (!el('creatorScreen').classList.contains('hidden')) this.moveGridFocus(dx, dy, true);
    });
    bus.on('input:padConfirm', () => {
      const a = document.activeElement;
      if (!el('creatorScreen').classList.contains('hidden') && a instanceof HTMLButtonElement && el('creatorScreen').contains(a)) a.click();
    });
    bus.on('input:padShoulder', ({ dir }) => {
      if (!el('creatorScreen').classList.contains('hidden')) stepTab(dir);
    });
    el('btnResetKiki').onclick = () => this.bus.emit('action:resetGuitarist');
    el('btnRotLeft').onclick = () => this.bus.emit('action:rotatePreview', { delta: -0.55 });
    el('btnRotRight').onclick = () => this.bus.emit('action:rotatePreview', { delta: 0.55 });

    this.nameInput.oninput = () => {
      this.bus.emit('action:updateGuitarist', { field: 'name', value: this.nameInput.value });
    };

    bus.on('band:updated', () => this.render());
    this.render();
  }

  render(): void {
    const snap = this.readSnapshot();
    this.renderBandCards(snap.cards);
    this.renderCreator(snap.creator);
  }

  private renderBandCards(cards: MemberCardData[]): void {
    this.cardsWrap.innerHTML = '';
    for (const c of cards) {
      const card = document.createElement('article');
      card.className =
        'bandCard posterCard' +
        ` role-${c.role}` +
        (c.role === 'guitarist' ? ' hero' : '') +
        (c.locked ? ' locked' : '');
      card.dataset.role = c.role;

      const avatarMarkup = c.avatarUrl
        ? `<img class="posterAvatarImg" src="${c.avatarUrl}" alt="${c.name} 3D Avatar" />`
        : `<div class="posterAvatarFallback">${c.roleLabel[0]}</div>`;

      card.innerHTML =
        `<div class="posterTopBar">` +
        `<span class="bandRole">${c.roleLabel}</span>` +
        `<span class="posterTourNo">${c.tourNumber}</span>` +
        `</div>` +
        `<div class="posterAvatarWrap">` +
        avatarMarkup +
        `<span class="posterLiveBadge">${c.role === 'guitarist' ? 'HEADLINER' : c.locked ? 'LOCKED' : 'LIVE ACT'}</span>` +
        `</div>` +
        `<div class="bandName">${c.name}</div>` +
        `<div class="posterTraits">` +
        `<span class="traitChip"><i>HAIR</i><b>${c.hairLabel}</b></span>` +
        `<span class="traitChip"><i>BODY</i><b>${pretty(c.body)}</b></span>` +
        `<span class="traitChip"><i>GEAR</i><b>${pretty(c.outfit)}</b></span>` +
        `<span class="traitChip"><i>VIBE</i><b>${pretty(c.face)}</b></span>` +
        `</div>` +
        `<div class="posterStub">` +
        `<div class="posterBarcode" aria-hidden="true"></div>` +
        `<div class="bandSeed">PASS #${c.seedHex}</div>` +
        `</div>`;

      const actions = document.createElement('div');
      actions.className = 'bandActions';

      if (c.role === 'guitarist') {
        const btnEdit = document.createElement('button');
        btnEdit.className = 'primary';
        btnEdit.id = 'btnCustomizeGtr';
        btnEdit.textContent = 'Customize';
        btnEdit.onclick = () => this.bus.emit('action:openCreator');
        actions.appendChild(btnEdit);
      } else {
        const npcRole = c.role;
        const btnRoll = document.createElement('button');
        btnRoll.textContent = 'Re-roll';
        btnRoll.dataset.action = 'reroll';
        btnRoll.disabled = c.locked;
        btnRoll.onclick = () => this.bus.emit('action:rerollNpc', { role: npcRole });

        const btnLock = document.createElement('button');
        btnLock.textContent = c.locked ? 'Locked' : 'Lock';
        btnLock.dataset.action = 'lock';
        btnLock.classList.toggle('sel', c.locked);
        btnLock.onclick = () => this.bus.emit('action:toggleLockNpc', { role: npcRole });

        actions.append(btnRoll, btnLock);
      }
      card.appendChild(actions);
      this.cardsWrap.appendChild(card);
    }
  }

  private renderCreator(c: CreatorViewData): void {
    if (document.activeElement !== this.nameInput) {
      this.nameInput.value = c.name;
    }

    if (!this.builtCreator) {
      this.builtCreator = true;
      this.buildChoiceRow('cBody', 'body', c.options.bodies);
      this.buildSwatchRow('cSkin', 'skinTone', c.options.skins);
      this.buildLabeledChoiceRow('cHairStyle', 'hairStyle', c.options.hairStyles);
      this.buildSwatchRow('cHairColor', 'hairColor', c.options.tints);
      this.buildChoiceRow('cFace', 'face', c.options.faces);
      this.buildChoiceRow('cAcc', 'accessory', c.options.accessories);
    }
    this.renderTabs(c);

    this.syncSel('cBody', c.body);
    this.syncSel('cSkin', String(c.skinTone));
    this.syncSel('cHairStyle', c.hairStyle);
    this.syncSel('cHairColor', String(c.hairColor));
    this.syncSel('cFace', c.face);
    this.syncSel('cAcc', c.accessory ?? 'none');
  }

  /** Tabs, pane visibility and the garment grid; cards are rebuilt only when the tab changes. */
  private renderTabs(c: CreatorViewData): void {
    this.currentTab = c.tab;
    for (const btn of el('creatorTabs').querySelectorAll<HTMLButtonElement>('[data-tab]')) {
      const on = btn.dataset.tab === c.tab;
      btn.classList.toggle('sel', on);
      btn.setAttribute('aria-selected', String(on));
    }
    const segment = TAB_SEGMENT[c.tab];
    for (const pane of el('creatorScreen').querySelectorAll<HTMLElement>('[data-pane]')) {
      const name = pane.dataset.pane;
      pane.classList.toggle('hidden', segment ? name !== 'garment' : name !== c.tab);
    }
    if (!segment) return;
    const options = c.options[SEGMENT_OPTIONS[segment]];
    const pick = c.garments[segment];
    if (this.gridTab !== c.tab) {
      this.gridTab = c.tab;
      el('cGridLabel').textContent = `${c.tab.toUpperCase()}: ${options.length} STYLES`;
      this.buildGarmentGrid(segment, options);
      this.buildSwatchRow('cColor', `${segment}Color`, c.options.tints);
      this.buildSwatchRow('cAccent', `${segment}Accent`, c.options.tints);
    }
    for (const card of el('cGrid').querySelectorAll<HTMLButtonElement>('.garmentCard')) {
      const opt = options.find((o) => o.id === card.dataset.val);
      const img = card.querySelector('img')!;
      if (opt?.thumb && img.getAttribute('src') !== opt.thumb) img.src = opt.thumb;
      card.classList.toggle('hasThumb', Boolean(opt?.thumb));
      card.classList.toggle('sel', card.dataset.val === pick.id);
      card.setAttribute('aria-pressed', String(card.dataset.val === pick.id));
    }
    this.syncSel('cColor', String(pick.color));
    this.syncSel('cAccent', String(pick.accent));
  }

  /**
   * Move focus inside the 3-column garment grid (arrows / D-pad, spec §5.5). From outside the grid,
   * a gamepad step enters it at the selected card. Returns true when focus moved.
   */
  private moveGridFocus(dx: number, dy: number, enterFromOutside = false): boolean {
    const cards = [...el('cGrid').querySelectorAll<HTMLButtonElement>('.garmentCard')];
    if (!cards.length || el('cGrid').closest('.hidden')) return false;
    const at = cards.indexOf(document.activeElement as HTMLButtonElement);
    if (at < 0) {
      if (!enterFromOutside) return false;
      (cards.find((c) => c.classList.contains('sel')) ?? cards[0]).focus();
      return true;
    }
    const next = at + dx + dy * GRID_COLUMNS;
    if (next < 0 || next >= cards.length) return false;
    cards[next].focus();
    return true;
  }

  private buildGarmentGrid(segment: GarmentSegmentKey, options: readonly GarmentOption[]): void {
    const grid = el('cGrid');
    grid.innerHTML = '';
    const field = `${segment}Id`;
    const preview = (value: string | null): void =>
      this.bus.emit('action:previewGuitarist', value === null ? null : { field, value });
    for (const o of options) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'garmentCard';
      card.dataset.val = o.id;
      card.innerHTML = `<img alt="" decoding="async" /><span class="garmentLabel">${o.label}</span>`;
      card.onmouseenter = () => preview(o.id);
      card.onfocus = () => preview(o.id);
      card.onmouseleave = () => preview(null);
      card.onblur = () => preview(null);
      card.onclick = () => this.bus.emit('action:updateGuitarist', { field, value: o.id });
      grid.appendChild(card);
    }
  }

  private buildChoiceRow(
    containerId: string,
    field: string,
    values: readonly (string | null)[],
  ): void {
    const wrap = el(containerId);
    wrap.innerHTML = '';
    for (const v of values) {
      const btn = document.createElement('button');
      const key = v ?? 'none';
      btn.dataset.val = key;
      btn.textContent = pretty(v);
      btn.onclick = () => this.bus.emit('action:updateGuitarist', { field, value: v });
      wrap.appendChild(btn);
    }
  }

  private buildLabeledChoiceRow(
    containerId: string,
    field: string,
    values: readonly { id: string; label: string }[],
  ): void {
    const wrap = el(containerId);
    wrap.innerHTML = '';
    for (const v of values) {
      const btn = document.createElement('button');
      btn.dataset.val = v.id;
      btn.textContent = v.label;
      btn.onclick = () => this.bus.emit('action:updateGuitarist', { field, value: v.id });
      wrap.appendChild(btn);
    }
  }

  private buildSwatchRow(containerId: string, field: string, hexes: readonly number[]): void {
    const wrap = el(containerId);
    wrap.innerHTML = '';
    hexes.forEach((hex, idx) => {
      const btn = document.createElement('button');
      btn.className = 'swatchBtn';
      btn.dataset.val = String(idx);
      btn.style.background = '#' + hex.toString(16).padStart(6, '0');
      btn.title = '#' + hex.toString(16).padStart(6, '0');
      btn.onclick = () => this.bus.emit('action:updateGuitarist', { field, value: idx });
      wrap.appendChild(btn);
    });
  }

  private syncSel(containerId: string, activeVal: string): void {
    const wrap = el(containerId);
    for (const child of wrap.children) {
      const b = child as HTMLElement;
      b.classList.toggle('sel', b.dataset.val === activeVal);
    }
  }
}
