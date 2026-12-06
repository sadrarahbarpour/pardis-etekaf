import ExcelJS from 'exceljs';

export interface ExcelSheetDefinition {
  name: string;
  columns: Array<{ header: string; key: string; width?: number }>;
  rows: Array<Record<string, string | number>>;
}

export async function buildRtlExcelBuffer(sheets: ExcelSheetDefinition[]): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'سامانه جامع اعتکاف شهرستان پردیس';
  workbook.created = new Date();

  for (const sheetDef of sheets) {
    const ws = workbook.addWorksheet(sheetDef.name.slice(0, 31), {
      views: [{ rightToLeft: true }],
    });

    ws.columns = sheetDef.columns.map((c) => ({
      header: c.header,
      key: c.key,
      width: c.width ?? 22,
    }));

    const headerRow = ws.getRow(1);
    headerRow.font = { name: 'Vazirmatn', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
    headerRow.alignment = { horizontal: 'right', vertical: 'middle' };
    headerRow.height = 26;
    headerRow.eachCell((cell) => {
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF065F46' },
      };
    });

    for (const rowData of sheetDef.rows) {
      const row = ws.addRow(rowData);
      row.font = { name: 'Vazirmatn', size: 10 };
      row.alignment = { horizontal: 'right', vertical: 'middle' };
    }
  }

  const out = await workbook.xlsx.writeBuffer();
  return Buffer.from(out);
}
