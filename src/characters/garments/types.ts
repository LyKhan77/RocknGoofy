/** Geometry detail level: band members are 'hero'; crowd Tier A uses 'low' (spec §5.6). */
export type CharacterLod = 'hero' | 'low';

/** Garment material path per quality tier (spec §5.7): toon on Low, PBR on Medium, PBR + maps on High/Ultra. */
export type GarmentMaterialTier = 'toon' | 'pbr' | 'pbrMapped';
