// Shapes the API returns, as the screen uses them.
export interface Part {
  code: string
  name: string
  nameEn: string
  nameIt: string
  status: number
  statusLabel?: string
  location: string
  level: number
  bin: number
  height: string
  qty: number
  note: string
  noteEn: string
  noteIt: string
}

export interface BomChild extends Part {
  qtyPerParent: number
}

export interface BomView {
  parent: Part
  children: BomChild[]
}

export interface Edge {
  parent: string
  child: string
  qty: number
}
