// Mock data only. Every part below is fictional; no real customer,
// supplier, or catalogue data is included in this work sample.
// The sample parts are generic IoT parts, chosen so the sample speaks
// to a broad market and carries no link to any particular industry.

export const STATUSES = ['受入待ち', '検品中', '棚入れ済み', '出庫可']

export interface Part {
  code: string
  name: string
  nameEn: string
  nameIt: string
  status: number // index into STATUSES
  location: string // shelf address on the floor
  level: number
  bin: number
  height: string // low / mid / high
  qty: number
  note: string
  noteEn: string
  noteIt: string
}

export interface BomChild {
  code: string
  qty: number
  nameIt: string
  noteIt: string
}

export const parts: Part[] = [
  { code: 'GWY-100', name: 'IoTゲートウェイ（組み立て品）', nameEn: 'IoT gateway (assembly)', status: 2, location: 'A-01', level: 2, bin: 1, height: 'mid', qty: 6, note: '子部品を持つ親の例', noteEn: 'Example of a parent with child parts', nameIt: 'Gateway IoT (assemblato)', noteIt: 'Esempio di genitore con ricambi figli' },
  { code: 'MCU-240', name: 'Wi-Fiマイコンモジュール', nameEn: 'Wi-Fi microcontroller module', status: 3, location: 'A-02', level: 2, bin: 2, height: 'mid', qty: 48, note: 'ファームウェア版を確認', noteEn: 'Check the firmware version', nameIt: 'Modulo microcontrollore Wi-Fi', noteIt: 'Controllare la versione del firmware' },
  { code: 'LTE-001', name: 'LTE通信モジュール', nameEn: 'LTE communication module', status: 3, location: 'A-02', level: 2, bin: 3, height: 'mid', qty: 24, note: '', noteEn: '', nameIt: 'Modulo di comunicazione LTE', noteIt: '' },
  { code: 'ANT-240', name: '2.4GHzアンテナ', nameEn: '2.4 GHz antenna', status: 1, location: 'B-01', level: 1, bin: 1, height: 'high', qty: 80, note: 'ケーブル長違いに注意', noteEn: 'Mind the cable length variants', nameIt: 'Antenna 2,4 GHz', noteIt: 'Attenzione alle lunghezze del cavo' },
  { code: 'PWR-050', name: 'USB-C電源基板', nameEn: 'USB-C power board', status: 2, location: 'B-03', level: 3, bin: 1, height: 'low', qty: 36, note: '', noteEn: '', nameIt: 'Scheda di alimentazione USB-C', noteIt: '' },
  { code: 'ENC-120', name: '防水ケース', nameEn: 'Waterproof enclosure', status: 0, location: 'C-01', level: 1, bin: 2, height: 'low', qty: 18, note: '入荷待ちの例', noteEn: 'Example still awaiting delivery', nameIt: 'Contenitore impermeabile', noteIt: 'Esempio in attesa di consegna' },
  { code: 'NOD-500', name: '温湿度センサーノード（組み立て品）', nameEn: 'Temperature / humidity sensor node (assembly)', status: 0, location: 'E-01', level: 1, bin: 1, height: 'mid', qty: 10, note: '子部品を持つ親の例', noteEn: 'Example of a parent with child parts', nameIt: 'Nodo sensore temperatura/umidità (assemblato)', noteIt: 'Esempio di genitore con ricambi figli' },
  { code: 'SEN-TH1', name: '温湿度センサー', nameEn: 'Temperature / humidity sensor', status: 3, location: 'C-02', level: 2, bin: 1, height: 'mid', qty: 120, note: '', noteEn: '', nameIt: 'Sensore temperatura/umidità', noteIt: '' },
  { code: 'SEN-CO2', name: 'CO2センサー', nameEn: 'CO2 sensor', status: 2, location: 'C-02', level: 2, bin: 2, height: 'mid', qty: 32, note: '校正日を確認', noteEn: 'Check the calibration date', nameIt: 'Sensore CO2', noteIt: 'Controllare la data di calibrazione' },
  { code: 'PCB-500', name: 'センサー基板', nameEn: 'Sensor board', status: 1, location: 'D-01', level: 1, bin: 3, height: 'high', qty: 54, note: '基板の版を確認', noteEn: 'Check the board revision', nameIt: 'Scheda sensore', noteIt: 'Controllare la revisione della scheda' },
  { code: 'BAT-370', name: '電池パック', nameEn: 'Battery pack', status: 3, location: 'D-02', level: 2, bin: 4, height: 'low', qty: 40, note: '充電残量を確認', noteEn: 'Check the charge level', nameIt: 'Pacco batteria', noteIt: 'Controllare il livello di carica' },
  { code: 'LED-003', name: '状態表示LED基板', nameEn: 'Status LED board', status: 2, location: 'D-03', level: 3, bin: 2, height: 'low', qty: 90, note: '', noteEn: '', nameIt: 'Scheda LED di stato', noteIt: '' },
]

// One level of BOM: parent code -> child rows (code + quantity per parent).
export const bom: Record<string, BomChild[]> = {
  'GWY-100': [
    { code: 'MCU-240', qty: 1, nameIt: 'Modulo microcontrollore Wi-Fi', noteIt: 'Controllare la versione del firmware' },
    { code: 'LTE-001', qty: 1, nameIt: 'Modulo di comunicazione LTE', noteIt: '' },
    { code: 'ANT-240', qty: 2, nameIt: 'Antenna 2,4 GHz', noteIt: 'Attenzione alle lunghezze del cavo' },
    { code: 'PWR-050', qty: 1, nameIt: 'Scheda di alimentazione USB-C', noteIt: '' },
    { code: 'ENC-120', qty: 1, nameIt: 'Contenitore impermeabile', noteIt: 'Esempio in attesa di consegna' },
  ],
  'NOD-500': [
    { code: 'SEN-TH1', qty: 1, nameIt: 'Sensore temperatura/umidità', noteIt: '' },
    { code: 'SEN-CO2', qty: 1, nameIt: 'Sensore CO2', noteIt: 'Controllare la data di calibrazione' },
    { code: 'PCB-500', qty: 1, nameIt: 'Scheda sensore', noteIt: 'Controllare la revisione della scheda' },
    { code: 'BAT-370', qty: 1, nameIt: 'Pacco batteria', noteIt: 'Controllare il livello di carica' },
    { code: 'LED-003', qty: 1, nameIt: 'Scheda LED di stato', noteIt: '' },
  ],
}
