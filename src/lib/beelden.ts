/** Illustraties van de huisstijl, met vaste afmetingen zodat de pagina niet verspringt. */
export interface Beeld {
  src: string
  breedte: number
  hoogte: number
}

export const BEVER_BORD: Beeld = { src: '/huisstijl/bever-bord.webp', breedte: 840, hoogte: 576 }
export const BEVER_PAUZE: Beeld = { src: '/huisstijl/bever-pauze.webp', breedte: 560, hoogte: 576 }
export const BEVER_ARCHIEF: Beeld = {
  src: '/huisstijl/bever-archief.webp',
  breedte: 640,
  hoogte: 404,
}
