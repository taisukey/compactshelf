// Mock data only. Every part below is fictional; no real customer,
// supplier, or catalogue data is included in this work sample.
// The sample parts are generic IoT parts, chosen so the sample speaks
// to a broad market and carries no link to any particular industry.

export const STATUSES = ['受入待ち', '検品中', '棚入れ済み', '出庫可']

// status: index into STATUSES. location: shelf address on the floor.
export const parts = [
  { code: 'GWY-100', name: 'IoTゲートウェイ（組み立て品）', nameEn: 'IoT gateway (assembly)', status: 2, location: 'A-01', qty: 6, note: '子部品を持つ親の例', noteEn: 'Example of a parent with child parts' },
  { code: 'MCU-240', name: 'Wi-Fiマイコンモジュール', nameEn: 'Wi-Fi microcontroller module', status: 3, location: 'A-02', qty: 48, note: 'ファームウェア版を確認', noteEn: 'Check the firmware version' },
  { code: 'LTE-001', name: 'LTE通信モジュール', nameEn: 'LTE communication module', status: 3, location: 'A-02', qty: 24, note: '', noteEn: '' },
  { code: 'ANT-240', name: '2.4GHzアンテナ', nameEn: '2.4 GHz antenna', status: 1, location: 'B-01', qty: 80, note: 'ケーブル長違いに注意', noteEn: 'Mind the cable length variants' },
  { code: 'PWR-050', name: 'USB-C電源基板', nameEn: 'USB-C power board', status: 2, location: 'B-03', qty: 36, note: '', noteEn: '' },
  { code: 'ENC-120', name: '防水ケース', nameEn: 'Waterproof enclosure', status: 0, location: 'C-01', qty: 18, note: '入荷待ちの例', noteEn: 'Example still awaiting delivery' },
  { code: 'NOD-500', name: '温湿度センサーノード（組み立て品）', nameEn: 'Temperature / humidity sensor node (assembly)', status: 0, location: 'E-01', qty: 10, note: '子部品を持つ親の例', noteEn: 'Example of a parent with child parts' },
  { code: 'SEN-TH1', name: '温湿度センサー', nameEn: 'Temperature / humidity sensor', status: 3, location: 'C-02', qty: 120, note: '', noteEn: '' },
  { code: 'SEN-CO2', name: 'CO2センサー', nameEn: 'CO2 sensor', status: 2, location: 'C-02', qty: 32, note: '校正日を確認', noteEn: 'Check the calibration date' },
  { code: 'PCB-500', name: 'センサー基板', nameEn: 'Sensor board', status: 1, location: 'D-01', qty: 54, note: '基板の版を確認', noteEn: 'Check the board revision' },
  { code: 'BAT-370', name: '電池パック', nameEn: 'Battery pack', status: 3, location: 'D-02', qty: 40, note: '充電残量を確認', noteEn: 'Check the charge level' },
  { code: 'LED-003', name: '状態表示LED基板', nameEn: 'Status LED board', status: 2, location: 'D-03', qty: 90, note: '', noteEn: '' },
]

// One level of BOM: parent code -> child rows (code + quantity per parent).
export const bom = {
  'GWY-100': [
    { code: 'MCU-240', qty: 1 },
    { code: 'LTE-001', qty: 1 },
    { code: 'ANT-240', qty: 2 },
    { code: 'PWR-050', qty: 1 },
    { code: 'ENC-120', qty: 1 },
  ],
  'NOD-500': [
    { code: 'SEN-TH1', qty: 1 },
    { code: 'SEN-CO2', qty: 1 },
    { code: 'PCB-500', qty: 1 },
    { code: 'BAT-370', qty: 1 },
    { code: 'LED-003', qty: 1 },
  ],
}
