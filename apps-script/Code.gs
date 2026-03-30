/**
 * Access Code Validation & Tracking API (Google Apps Script)
 *
 * Sheet layout (header row required):
 * | Access Code | Status | Used On | Used By |
 *
 * Deploy as Web App and use:
 * - GET  : validate a code (no update)
 * - POST : mark a code as used (update row)
 *
 * Security:
 * - Set SECRET_KEY to a long random value before deployment.
 * - Do not expose this key publicly.
 */

const SHEET_NAME = 'AccessCodes';
const SECRET_KEY = 'REPLACE_WITH_A_LONG_RANDOM_SECRET_KEY';

const COLUMNS = {
  ACCESS_CODE: 1,
  STATUS: 2,
  USED_ON: 3,
  USED_BY: 4
};

const STATUS = {
  AVAILABLE: 'Available',
  USED: 'Used'
};

/**
 * GET endpoint.
 * Example:
 *   ?secret=...&action=validate&accessCode=ABC123
 */
function doGet(e) {
  try {
    const params = (e && e.parameter) || {};
    if (!isAuthorized(params.secret)) {
      return jsonResponse({ ok: false, message: 'Unauthorized' }, 401);
    }

    const action = sanitize(params.action);
    if (action !== 'validate') {
      return jsonResponse(
        { ok: false, message: 'Invalid action. Use action=validate.' },
        400
      );
    }

    const accessCode = sanitize(params.accessCode);
    if (!accessCode) {
      return jsonResponse({ ok: false, message: 'Missing accessCode.' }, 400);
    }

    return validateCodeResponse(accessCode);
  } catch (error) {
    return jsonResponse(
      {
        ok: false,
        message: 'Server error while validating code.',
        error: String(error)
      },
      500
    );
  }
}

/**
 * POST endpoint.
 * Accepts JSON body:
 * {
 *   "action": "markUsed",
 *   "accessCode": "ABC123",
 *   "name": "Jane Doe",
 *   "secret": "..."
 * }
 */
function doPost(e) {
  try {
    const payload = parseJsonBody(e);
    if (!payload) {
      return jsonResponse({ ok: false, message: 'Invalid or empty JSON body.' }, 400);
    }

    if (!isAuthorized(payload.secret)) {
      return jsonResponse({ ok: false, message: 'Unauthorized' }, 401);
    }

    const action = sanitize(payload.action);
    if (action !== 'markUsed') {
      return jsonResponse(
        { ok: false, message: 'Invalid action. Use action=markUsed.' },
        400
      );
    }

    const accessCode = sanitize(payload.accessCode);
    const name = sanitize(payload.name);
    if (!accessCode || !name) {
      return jsonResponse(
        { ok: false, message: 'Missing required fields: accessCode and name.' },
        400
      );
    }

    return markCodeAsUsed(accessCode, name);
  } catch (error) {
    return jsonResponse(
      {
        ok: false,
        message: 'Server error while marking code as used.',
        error: String(error)
      },
      500
    );
  }
}

function validateCodeResponse(accessCode) {
  const rowData = findCodeRow(accessCode);
  if (!rowData) {
    return jsonResponse({
      ok: true,
      status: 'invalid',
      valid: false,
      message: 'Access code not found.'
    });
  }

  const currentStatus = normalizeStatus(rowData.status);
  if (currentStatus === STATUS.USED) {
    return jsonResponse({
      ok: true,
      status: 'used',
      valid: false,
      message: 'Access code already used.'
    });
  }

  return jsonResponse({
    ok: true,
    status: 'valid',
    valid: true,
    message: 'Access code is valid and available.'
  });
}

function markCodeAsUsed(accessCode, name) {
  const rowData = findCodeRow(accessCode);
  if (!rowData) {
    return jsonResponse(
      { ok: false, status: 'invalid', message: 'Access code not found.' },
      404
    );
  }

  const currentStatus = normalizeStatus(rowData.status);
  if (currentStatus === STATUS.USED) {
    return jsonResponse(
      { ok: false, status: 'used', message: 'Access code has already been used.' },
      409
    );
  }

  const sheet = getSheet();
  const timestamp = new Date();

  sheet.getRange(rowData.rowIndex, COLUMNS.STATUS).setValue(STATUS.USED);
  sheet.getRange(rowData.rowIndex, COLUMNS.USED_ON).setValue(timestamp);
  sheet.getRange(rowData.rowIndex, COLUMNS.USED_BY).setValue(name);

  return jsonResponse({
    ok: true,
    status: 'used',
    message: 'Access code marked as used.',
    accessCode: accessCode,
    usedBy: name,
    usedOn: timestamp.toISOString()
  });
}

function findCodeRow(accessCode) {
  const sheet = getSheet();
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) {
    return null;
  }

  const rows = sheet.getRange(2, 1, lastRow - 1, 4).getValues();
  const target = accessCode.trim().toLowerCase();

  for (let i = 0; i < rows.length; i += 1) {
    const code = sanitize(rows[i][COLUMNS.ACCESS_CODE - 1]).toLowerCase();
    if (code && code === target) {
      return {
        rowIndex: i + 2,
        accessCode: rows[i][COLUMNS.ACCESS_CODE - 1],
        status: rows[i][COLUMNS.STATUS - 1],
        usedOn: rows[i][COLUMNS.USED_ON - 1],
        usedBy: rows[i][COLUMNS.USED_BY - 1]
      };
    }
  }

  return null;
}

function getSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    throw new Error(
      'Sheet "' + SHEET_NAME + '" not found. Create it with columns: Access Code, Status, Used On, Used By.'
    );
  }
  return sheet;
}

function parseJsonBody(e) {
  if (!e || !e.postData || !e.postData.contents) {
    return null;
  }
  return JSON.parse(e.postData.contents);
}

function sanitize(value) {
  if (value === null || value === undefined) {
    return '';
  }
  return String(value).trim();
}

function normalizeStatus(status) {
  const cleaned = sanitize(status).toLowerCase();
  return cleaned === STATUS.USED.toLowerCase() ? STATUS.USED : STATUS.AVAILABLE;
}

function isAuthorized(secret) {
  return sanitize(secret) !== '' && sanitize(secret) === SECRET_KEY;
}

function jsonResponse(payload, httpCode) {
  // GAS Web App does not allow custom HTTP status directly from ContentService.
  // We include the desired status in the JSON response for the caller.
  const body = Object.assign({ httpCode: httpCode || 200 }, payload);
  return ContentService.createTextOutput(JSON.stringify(body)).setMimeType(
    ContentService.MimeType.JSON
  );
}
