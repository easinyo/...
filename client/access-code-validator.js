/**
 * Fluent Forms — Client‑side access code pre‑validation snippet.
 *
 * Usage:
 *   1. Replace APPS_SCRIPT_URL with your deployed web app URL.
 *   2. Replace YOUR_SECRET_KEY with the same secret used in Apps Script.
 *   3. Replace 'access_code' with the actual Fluent Forms field name attribute.
 *   4. Add this script via Fluent Forms → Settings → Custom CSS/JS, or via a
 *      Custom HTML block / theme footer.
 */

(function () {
  'use strict';

  // ─── Configuration ──────────────────────────────────────────────────────────
  var APPS_SCRIPT_URL = 'https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec';
  var SECRET_KEY      = 'YOUR_SECRET_KEY';
  var FIELD_NAME      = 'access_code';       // name="access_code" in Fluent Forms
  var DEBOUNCE_MS     = 600;                 // wait before calling API after typing stops
  // ─────────────────────────────────────────────────────────────────────────────

  var timer    = null;
  var isValid  = false;

  function getField() {
    return document.querySelector('[name="' + FIELD_NAME + '"]');
  }

  function getFeedbackEl(field) {
    var id = 'access-code-feedback';
    var el = document.getElementById(id);
    if (!el) {
      el = document.createElement('div');
      el.id = id;
      el.style.marginTop = '4px';
      el.style.fontSize = '13px';
      field.parentNode.appendChild(el);
    }
    return el;
  }

  function showMessage(field, text, color) {
    var fb = getFeedbackEl(field);
    fb.textContent = text;
    fb.style.color = color;
  }

  function validateCode(code) {
    var field = getField();
    if (!field) return;

    if (!code || code.trim() === '') {
      showMessage(field, '', '#666');
      isValid = false;
      return;
    }

    showMessage(field, 'Vérification en cours…', '#666');

    var url = APPS_SCRIPT_URL
      + '?action=validate'
      + '&accessCode=' + encodeURIComponent(code.trim())
      + '&secret=' + encodeURIComponent(SECRET_KEY);

    fetch(url)
      .then(function (res) { return res.json(); })
      .then(function (data) {
        if (!data.success) {
          showMessage(field, 'Erreur : ' + (data.error || 'Réponse inattendue.'), '#c0392b');
          isValid = false;
          return;
        }

        switch (data.status) {
          case 'valid':
            showMessage(field, '✓ Code valide.', '#27ae60');
            isValid = true;
            break;
          case 'used':
            showMessage(field, '✗ Ce code a déjà été utilisé.', '#c0392b');
            isValid = false;
            break;
          case 'invalid':
          default:
            showMessage(field, '✗ Code invalide.', '#c0392b');
            isValid = false;
            break;
        }
      })
      .catch(function () {
        showMessage(field, 'Erreur réseau. Veuillez réessayer.', '#e67e22');
        isValid = false;
      });
  }

  function init() {
    var field = getField();
    if (!field) {
      setTimeout(init, 500);
      return;
    }

    field.addEventListener('input', function () {
      clearTimeout(timer);
      timer = setTimeout(function () {
        validateCode(field.value);
      }, DEBOUNCE_MS);
    });

    field.addEventListener('blur', function () {
      clearTimeout(timer);
      validateCode(field.value);
    });

    // Block Fluent Forms submission if code is invalid
    var form = field.closest('form');
    if (form) {
      form.addEventListener('submit', function (e) {
        if (!isValid) {
          e.preventDefault();
          e.stopImmediatePropagation();
          showMessage(field, '✗ Veuillez entrer un code d'accès valide avant de soumettre.', '#c0392b');
          field.focus();
        }
      });

      // Also intercept Fluent Forms AJAX submit via jQuery if available
      if (typeof jQuery !== 'undefined') {
        jQuery(form).on('fluentform_submission_starting', function (e) {
          if (!isValid) {
            e.preventDefault();
            showMessage(field, '✗ Veuillez entrer un code d'accès valide avant de soumettre.', '#c0392b');
            field.focus();
            return false;
          }
        });
      }
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
