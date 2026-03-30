/**
 * One‑time setup helpers — run these manually from the Apps Script editor.
 */

/**
 * Creates the "AccessCodes" sheet with the expected header row.
 * Run this once after creating the Google Spreadsheet.
 */
function setupSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('AccessCodes');

  if (!sheet) {
    sheet = ss.insertSheet('AccessCodes');
  }

  sheet.getRange('A1:D1').setValues([['Access Code', 'Status', 'Used On', 'Used By']]);
  sheet.getRange('A1:D1').setFontWeight('bold');
  sheet.setFrozenRows(1);

  sheet.setColumnWidth(1, 200);
  sheet.setColumnWidth(2, 100);
  sheet.setColumnWidth(3, 200);
  sheet.setColumnWidth(4, 200);

  Logger.log('Sheet "AccessCodes" is ready.');
}

/**
 * Stores the secret key as a script property so it is not hard‑coded.
 * Edit the value below, then run this function once.
 */
function setSecretKey() {
  var key = 'CHANGE_ME_TO_A_LONG_RANDOM_STRING';
  PropertiesService.getScriptProperties().setProperty('SECRET_KEY', key);
  Logger.log('Secret key stored in script properties.');
}

/**
 * Bulk‑imports access codes from an array. Edit the list and run once.
 * All imported codes start with Status = "Available".
 */
function importCodes() {
  var codes = [
    'CODE-001',
    'CODE-002',
    'CODE-003'
  ];

  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('AccessCodes');
  var startRow = sheet.getLastRow() + 1;

  codes.forEach(function (code, i) {
    sheet.getRange(startRow + i, 1).setValue(code);
    sheet.getRange(startRow + i, 2).setValue('Available');
  });

  Logger.log(codes.length + ' codes imported.');
}
