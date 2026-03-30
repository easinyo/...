const SHEET_NAME = 'AccessCodes';
const ACCESS_CODE_HEADERS = ['Access Code', 'Status', 'Used On', 'Used By'];
let accessCodeSheetCache = null;

/**
 * Configure these values in Apps Script Project Settings > Script properties:
 * - ACCESS_CODE_SECRET: long random shared secret
 * - ACCESS_CODE_SHEET_ID: Google Sheet ID
 */
function doGet(e) {
  return handleRequest_(e, 'GET');
}

function doPost(e) {
  return handleRequest_(e, 'POST');
}

function handleRequest_(e, method) {
  try {
    const payload = getRequestData_(e, method);
    assertAuthorized_(payload.secret);

    if (method === 'GET') {
      return jsonResponse_(validateAccessCode_(payload.accessCode));
    }

    if (method === 'POST') {
      if (payload.action !== 'markUsed') {
        return jsonResponse_(
          {
            ok: false,
            code: 400,
            status: 'error',
            message: 'Unsupported action.'
          }
        );
      }

      return jsonResponse_(markAccessCodeUsed_(payload.accessCode, payload.name));
    }

    return jsonResponse_(
      {
        ok: false,
        code: 405,
        status: 'error',
        message: 'Unsupported method.'
      }
    );
  } catch (error) {
    return jsonResponse_(
      {
        ok: false,
        code: 400,
        status: 'error',
        message: error.message || 'Unknown error.'
      }
    );
  }
}

function getRequestData_(e, method) {
  const data = method === 'GET' ? (e && e.parameter) || {} : parseJsonBody_(e);
  return {
    action: normalizeString_(data.action),
    accessCode: normalizeString_(data.accessCode),
    name: normalizeString_(data.name),
    secret: normalizeString_(data.secret)
  };
}

function parseJsonBody_(e) {
  const rawBody = e && e.postData && e.postData.contents;
  if (!rawBody) {
    throw new Error('Missing JSON body.');
  }

  try {
    return JSON.parse(rawBody);
  } catch (error) {
    throw new Error('Invalid JSON body.');
  }
}

function assertAuthorized_(providedSecret) {
  const expectedSecret = getRequiredProperty_('ACCESS_CODE_SECRET');
  if (!providedSecret || providedSecret !== expectedSecret) {
    throw new Error('Unauthorized request.');
  }
}

function validateAccessCode_(accessCode) {
  if (!accessCode) {
    throw new Error('Missing accessCode.');
  }

  const codeRecord = findAccessCodeRecord_(accessCode);
  if (!codeRecord) {
    return {
      ok: true,
      code: 200,
      status: 'invalid',
      valid: false,
      message: 'Access code not found.'
    };
  }

  if (isUsedStatus_(codeRecord.status)) {
    return {
      ok: true,
      code: 200,
      status: 'used',
      valid: false,
      message: 'Access code has already been used.'
    };
  }

  return {
    ok: true,
    code: 200,
    status: 'valid',
    valid: true,
    message: 'Access code is valid.'
  };
}

function markAccessCodeUsed_(accessCode, name) {
  if (!accessCode) {
    throw new Error('Missing accessCode.');
  }

  if (!name) {
    throw new Error('Missing name.');
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(30000);

  try {
    const codeRecord = findAccessCodeRecord_(accessCode);
    if (!codeRecord) {
      return {
        ok: false,
        code: 404,
        status: 'invalid',
        message: 'Access code not found.'
      };
    }

    if (isUsedStatus_(codeRecord.status)) {
      return {
        ok: false,
        code: 409,
        status: 'used',
        message: 'Access code has already been used.'
      };
    }

    const sheet = getAccessCodeSheet_();
    const timestamp = new Date();

    sheet.getRange(codeRecord.rowIndex, 2, 1, 3).setValues([
      ['Used', timestamp, name]
    ]);

    return {
      ok: true,
      code: 200,
      status: 'used',
      message: 'Access code marked as used.',
      usedOn: timestamp.toISOString(),
      usedBy: name
    };
  } finally {
    lock.releaseLock();
  }
}

function findAccessCodeRecord_(accessCode) {
  const sheet = getAccessCodeSheet_();
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) {
    return null;
  }

  const values = sheet.getRange(2, 1, lastRow - 1, 4).getValues();
  const normalizedTarget = accessCode.trim().toLowerCase();

  for (let index = 0; index < values.length; index += 1) {
    const row = values[index];
    const currentCode = normalizeString_(row[0]);
    if (currentCode.toLowerCase() === normalizedTarget) {
      return {
        rowIndex: index + 2,
        accessCode: currentCode,
        status: normalizeString_(row[1]),
        usedOn: row[2],
        usedBy: normalizeString_(row[3])
      };
    }
  }

  return null;
}

function getAccessCodeSheet_() {
  if (accessCodeSheetCache) {
    return accessCodeSheetCache;
  }

  const spreadsheetId = getRequiredProperty_('ACCESS_CODE_SHEET_ID');
  const spreadsheet = SpreadsheetApp.openById(spreadsheetId);
  let sheet = spreadsheet.getSheetByName(SHEET_NAME);

  if (!sheet) {
    sheet = spreadsheet.insertSheet(SHEET_NAME);
  }

  ensureSheetHeaders_(sheet);
  accessCodeSheetCache = sheet;
  return accessCodeSheetCache;
}

function ensureSheetHeaders_(sheet) {
  const headerRange = sheet.getRange(1, 1, 1, ACCESS_CODE_HEADERS.length);
  const currentHeaders = headerRange.getValues()[0];
  const headersMatch = ACCESS_CODE_HEADERS.every(function(header, index) {
    return currentHeaders[index] === header;
  });

  if (!headersMatch) {
    headerRange.setValues([ACCESS_CODE_HEADERS]);
  }
}

function getRequiredProperty_(key) {
  const value = PropertiesService.getScriptProperties().getProperty(key);
  if (!value) {
    throw new Error('Missing script property: ' + key);
  }

  return value;
}

function normalizeString_(value) {
  return value === null || value === undefined ? '' : String(value).trim();
}

function isUsedStatus_(status) {
  return normalizeString_(status).toLowerCase() === 'used';
}

function jsonResponse_(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}
