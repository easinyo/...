/**
 * Access Code Validation & Tracking — Google Apps Script
 *
 * Sheet layout (first sheet):
 *   A: Access Code | B: Status | C: Used On | D: Used By
 *
 * Endpoints exposed after deploying as a web app:
 *   GET  ?action=validate&accessCode=XXX&secret=KEY
 *   POST { action: "markUsed", accessCode: "XXX", name: "John", secret: "KEY" }
 */

// ─── Configuration ──────────────────────────────────────────────────────────────
var SECRET_KEY = PropertiesService.getScriptProperties().getProperty('SECRET_KEY')
                 || 'CHANGE_ME_TO_A_LONG_RANDOM_STRING';

var SHEET = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('AccessCodes');

// Column indices (1‑based)
var COL_CODE   = 1; // A
var COL_STATUS = 2; // B
var COL_USED   = 3; // C
var COL_BY     = 4; // D

// ─── Helpers ────────────────────────────────────────────────────────────────────

function jsonResponse(data, statusCode) {
  return ContentService
    .createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

function findCodeRow(code) {
  if (!code) return null;

  var data = SHEET.getRange(2, COL_CODE, SHEET.getLastRow() - 1, 1).getValues();
  for (var i = 0; i < data.length; i++) {
    if (String(data[i][0]).trim().toLowerCase() === String(code).trim().toLowerCase()) {
      return i + 2; // row index (1‑based, header = row 1)
    }
  }
  return null;
}

// ─── GET endpoint — validate a code ─────────────────────────────────────────────

function doGet(e) {
  var params = e.parameter || {};

  if (params.secret !== SECRET_KEY) {
    return jsonResponse({ success: false, error: 'Unauthorized: invalid secret key.' });
  }

  var action = params.action;
  if (action !== 'validate') {
    return jsonResponse({ success: false, error: 'Unknown action. Use action=validate.' });
  }

  var code = params.accessCode;
  if (!code) {
    return jsonResponse({ success: false, error: 'Missing parameter: accessCode.' });
  }

  var row = findCodeRow(code);

  if (!row) {
    return jsonResponse({
      success: true,
      status: 'invalid',
      message: 'Access code not found.'
    });
  }

  var status = SHEET.getRange(row, COL_STATUS).getValue();

  if (String(status).toLowerCase() === 'used') {
    var usedOn = SHEET.getRange(row, COL_USED).getValue();
    var usedBy = SHEET.getRange(row, COL_BY).getValue();
    return jsonResponse({
      success: true,
      status: 'used',
      message: 'This access code has already been used.',
      usedOn: usedOn ? new Date(usedOn).toISOString() : '',
      usedBy: usedBy || ''
    });
  }

  return jsonResponse({
    success: true,
    status: 'valid',
    message: 'Access code is valid and available.'
  });
}

// ─── POST endpoint — mark a code as used ────────────────────────────────────────

function doPost(e) {
  var body;
  try {
    body = JSON.parse(e.postData.contents);
  } catch (err) {
    return jsonResponse({ success: false, error: 'Invalid JSON body.' });
  }

  if (body.secret !== SECRET_KEY) {
    return jsonResponse({ success: false, error: 'Unauthorized: invalid secret key.' });
  }

  if (body.action !== 'markUsed') {
    return jsonResponse({ success: false, error: 'Unknown action. Use action=markUsed.' });
  }

  var code = body.accessCode;
  var name = body.name || '';

  if (!code) {
    return jsonResponse({ success: false, error: 'Missing field: accessCode.' });
  }

  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
  } catch (err) {
    return jsonResponse({ success: false, error: 'Server busy. Please try again.' });
  }

  try {
    var row = findCodeRow(code);

    if (!row) {
      return jsonResponse({ success: false, error: 'Access code not found.' });
    }

    var currentStatus = String(SHEET.getRange(row, COL_STATUS).getValue()).toLowerCase();
    if (currentStatus === 'used') {
      return jsonResponse({
        success: false,
        error: 'This access code has already been used.',
        usedOn: new Date(SHEET.getRange(row, COL_USED).getValue()).toISOString(),
        usedBy: SHEET.getRange(row, COL_BY).getValue()
      });
    }

    var now = new Date();
    SHEET.getRange(row, COL_STATUS).setValue('Used');
    SHEET.getRange(row, COL_USED).setValue(now.toISOString());
    SHEET.getRange(row, COL_BY).setValue(name);

    SpreadsheetApp.flush();

    return jsonResponse({
      success: true,
      message: 'Access code marked as used.',
      accessCode: code,
      usedOn: now.toISOString(),
      usedBy: name
    });
  } finally {
    lock.releaseLock();
  }
}
