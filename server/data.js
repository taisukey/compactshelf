// Mock data only. Every part below is fictional; no real customer,
// supplier, or catalogue data is included in this work sample.

export const STATUSES = ['受入待ち', '検品中', '棚入れ済み', '出庫可']

// status: index into STATUSES. location: shelf address on the floor.
export const parts = [
  { code: 'ENG-100', name: 'エンジン本体（組み立て品）', status: 2, location: 'A-01', qty: 3, note: '子部品を持つ親の例' },
  { code: 'PST-052', name: 'ピストン 52mm', status: 3, location: 'A-02', qty: 24, note: '' },
  { code: 'RNG-052', name: 'ピストンリング 52mm', status: 3, location: 'A-02', qty: 48, note: '' },
  { code: 'GSK-001', name: 'ヘッドガスケット', status: 1, location: 'B-01', qty: 60, note: '厚さ違いに注意' },
  { code: 'CRB-210', name: 'キャブレター 21mm', status: 2, location: 'B-03', qty: 8, note: '' },
  { code: 'EXH-330', name: 'マフラー（競技用）', status: 0, location: 'C-01', qty: 5, note: '入荷待ちの例' },
  { code: 'CHN-219', name: 'チェーン 219', status: 3, location: 'C-02', qty: 40, note: '' },
  { code: 'SPR-078', name: 'リアスプロケット 78T', status: 2, location: 'C-02', qty: 16, note: '' },
  { code: 'TYR-110', name: 'タイヤ（ドライ）', status: 1, location: 'D-01', qty: 32, note: '製造週を確認' },
  { code: 'WHL-180', name: 'ホイール 180mm', status: 3, location: 'D-02', qty: 12, note: '' },
  { code: 'BRK-090', name: 'ブレーキパッド', status: 2, location: 'D-03', qty: 20, note: '' },
  { code: 'FRM-500', name: 'フレーム（組み立て品）', status: 0, location: 'E-01', qty: 2, note: '子部品を持つ親の例' },
]

// One level of BOM: parent code -> child rows (code + quantity per parent).
export const bom = {
  'ENG-100': [
    { code: 'PST-052', qty: 1 },
    { code: 'RNG-052', qty: 2 },
    { code: 'GSK-001', qty: 1 },
    { code: 'CRB-210', qty: 1 },
    { code: 'EXH-330', qty: 1 },
  ],
  'FRM-500': [
    { code: 'WHL-180', qty: 4 },
    { code: 'TYR-110', qty: 4 },
    { code: 'BRK-090', qty: 1 },
    { code: 'CHN-219', qty: 1 },
    { code: 'SPR-078', qty: 1 },
  ],
}
