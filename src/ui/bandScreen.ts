import type { EventBus, NpcSlotRole } from '../core/eventBus';

export interface MemberCardData {
  role: 'guitarist' | NpcSlotRole;
  roleLabel: string;
  name: string;
  body: string;
  hairStyle: string;
  outfit: string;
  accessory: string;
  seedHex: string;
  locked: boolean;
}

export interface CreatorViewData {
  name: string;
  body: string;
  skinTone: number;
  hairStyle: string;
  hairColor: number;
  face: string;
  outfit: string;
  outfitTint: number;
  accessory: string | null;
  options: {
    bodies: readonly string[];
    skins: readonly number[];
    hairStyles: readonly string[];
    tints: readonly number[];
    faces: readonly string[];
    outfits: readonly string[];
    accessories: readonly (string | null)[];
  };
}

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

  constructor(
    private readonly bus: EventBus,
    private readonly readSnapshot: () => BandUiSnapshot,
  ) {
    el('btnRerollAll').onclick = () => this.bus.emit('action:rerollAllNpcs');
    el('btnBandStart').onclick = () => this.bus.emit('action:closeBand');
    el('btnCreatorDone').onclick = () => this.bus.emit('action:closeCreator');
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
      const card = document.createElement('div');
      card.className =
        'bandCard' + (c.role === 'guitarist' ? ' hero' : '') + (c.locked ? ' locked' : '');
      card.dataset.role = c.role;
      card.innerHTML =
        `<div class="bandRole">${c.roleLabel}</div>` +
        `<div class="bandName">${c.name}</div>` +
        `<div class="bandMeta">` +
        `Body: <b>${pretty(c.body)}</b><br>` +
        `Hair: <b>${pretty(c.hairStyle)}</b><br>` +
        `Outfit: <b>${pretty(c.outfit)}</b><br>` +
        `Acc: <b>${pretty(c.accessory)}</b>` +
        `</div>` +
        `<div class="bandSeed">SEED ${c.seedHex}</div>`;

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
      this.buildChoiceRow('cHairStyle', 'hairStyle', c.options.hairStyles);
      this.buildSwatchRow('cHairColor', 'hairColor', c.options.tints);
      this.buildChoiceRow('cFace', 'face', c.options.faces);
      this.buildChoiceRow('cOutfit', 'outfit', c.options.outfits);
      this.buildSwatchRow('cOutfitTint', 'outfitTint', c.options.tints);
      this.buildChoiceRow('cAcc', 'accessory', c.options.accessories);
    }

    this.syncSel('cBody', c.body);
    this.syncSel('cSkin', String(c.skinTone));
    this.syncSel('cHairStyle', c.hairStyle);
    this.syncSel('cHairColor', String(c.hairColor));
    this.syncSel('cFace', c.face);
    this.syncSel('cOutfit', c.outfit);
    this.syncSel('cOutfitTint', String(c.outfitTint));
    this.syncSel('cAcc', c.accessory ?? 'none');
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
