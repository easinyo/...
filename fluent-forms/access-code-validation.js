/**
 * Fluent Forms pre-submit validation example.
 *
 * Expected markup:
 * - The access code input has name="access_code" (adjust SELECTORS.accessCodeInput if needed).
 * - The submit button exists inside the form.
 * - Include this script on the page containing the form.
 *
 * IMPORTANT:
 * - This client-side GET validation is optional convenience only.
 * - Call a trusted backend proxy that injects the shared secret server-side.
 * - Do not expose the Apps Script secret on a public page.
 */
(function() {
  const CONFIG = {
    validateEndpoint: '/wp-json/access-code/v1/validate',
    debounceMs: 350
  };

  const SELECTORS = {
    form: '.fluentform',
    accessCodeInput: 'input[name="access_code"]',
    submitButton: 'button[type="submit"], input[type="submit"]'
  };

  const state = new WeakMap();

  function init() {
    document.querySelectorAll(SELECTORS.form).forEach(setupForm);
  }

  function setupForm(form) {
    const accessCodeInput = form.querySelector(SELECTORS.accessCodeInput);
    const submitButton = form.querySelector(SELECTORS.submitButton);

    if (!accessCodeInput || !submitButton) {
      return;
    }

    const messageEl = document.createElement('div');
    messageEl.className = 'access-code-validation-message';
    accessCodeInput.insertAdjacentElement('afterend', messageEl);

    state.set(form, {
      timer: null,
      isValid: false,
      lastCode: ''
    });

    accessCodeInput.addEventListener('input', function() {
      handleAccessCodeInput(form, accessCodeInput, submitButton, messageEl);
    });

    form.addEventListener('submit', function(event) {
      const formState = state.get(form);
      if (!formState || !formState.isValid) {
        event.preventDefault();
        renderMessage(messageEl, 'Veuillez saisir un code d’accès valide et disponible.', false);
        submitButton.disabled = false;
      }
    });
  }

  function handleAccessCodeInput(form, input, submitButton, messageEl) {
    const formState = state.get(form);
    const accessCode = input.value.trim();

    formState.isValid = false;
    formState.lastCode = accessCode;
    submitButton.disabled = true;

    if (formState.timer) {
      window.clearTimeout(formState.timer);
    }

    if (!accessCode) {
      renderMessage(messageEl, 'Saisissez un code d’accès.', false);
      return;
    }

    renderMessage(messageEl, 'Validation du code en cours...', true);

    formState.timer = window.setTimeout(function() {
      validateAccessCode(accessCode)
        .then(function(result) {
          if (formState.lastCode !== accessCode) {
            return;
          }

          const isValid = !!(result && result.valid);
          formState.isValid = isValid;
          submitButton.disabled = !isValid;

          if (isValid) {
            renderMessage(messageEl, 'Code valide.', true);
            return;
          }

          renderMessage(
            messageEl,
            result && result.message ? result.message : 'Code invalide ou deja utilise.',
            false
          );
        })
        .catch(function() {
          formState.isValid = false;
          submitButton.disabled = true;
          renderMessage(messageEl, 'Impossible de verifier le code pour le moment.', false);
        });
    }, CONFIG.debounceMs);
  }

  function validateAccessCode(accessCode) {
    const url = new URL(CONFIG.validateEndpoint, window.location.origin);
    url.searchParams.set('accessCode', accessCode);

    return window.fetch(url.toString(), {
      method: 'GET'
    }).then(function(response) {
      return response.json();
    });
  }

  function renderMessage(element, message, isValid) {
    element.textContent = message;
    element.style.color = isValid ? '#0a7a22' : '#b42318';
  }

  document.addEventListener('DOMContentLoaded', init);
})();
