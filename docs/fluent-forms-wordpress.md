# Fluent Forms (WordPress) - validation GET avant soumission

Ce guide montre comment appeler l'endpoint **GET** de ton Apps Script pour verifier un code d'acces **avant d'autoriser l'envoi** du formulaire Fluent Forms.

## Important

- Le GET sert a la **pre-validation** (UX).
- Le POST reste **obligatoire** pour marquer le code comme utilise.
- En front-end, il ne faut pas exposer ton secret reel.  
  Solution recommandee: passer par un endpoint WordPress intermediaire (proxy) qui appelle Apps Script avec le secret cote serveur.

---

## Option rapide (direct GET depuis le navigateur, non recommande en production)

Utilise seulement pour test, car le secret est visible dans le JS.

1. Dans Fluent Forms, note:
   - l'ID du formulaire (ex: `12`)
   - le `name` du champ code (ex: `access_code`)
2. Va dans **Fluent Forms > Global Settings > Custom JS** (ou dans le JS du theme/page).
3. Colle ce script et adapte les constantes:

```html
<script>
document.addEventListener('DOMContentLoaded', function () {
  const FORM_ID = 12;
  const FIELD_NAME = 'access_code';
  const APPS_SCRIPT_URL = 'https://script.google.com/macros/s/XXXX/exec';
  const SECRET = 'REMPLACE_PAR_TON_SECRET';

  const form = document.querySelector(`#fluentform_${FORM_ID}`);
  if (!form) return;

  const codeInput = form.querySelector(`[name="${FIELD_NAME}"]`);
  const submitBtn = form.querySelector('button[type="submit"], input[type="submit"]');
  if (!codeInput || !submitBtn) return;

  // Zone de message
  const msg = document.createElement('div');
  msg.style.marginTop = '8px';
  msg.style.fontSize = '13px';
  codeInput.insertAdjacentElement('afterend', msg);

  let lastValidationOk = false;

  async function validateCode() {
    const code = (codeInput.value || '').trim();
    if (!code) {
      msg.textContent = 'Entre ton code d acces.';
      msg.style.color = '#b45309';
      submitBtn.disabled = true;
      lastValidationOk = false;
      return false;
    }

    submitBtn.disabled = true;
    msg.textContent = 'Verification du code...';
    msg.style.color = '#374151';

    const url = `${APPS_SCRIPT_URL}?action=validate&accessCode=${encodeURIComponent(code)}&secret=${encodeURIComponent(SECRET)}`;

    try {
      const res = await fetch(url, { method: 'GET' });
      const data = await res.json();

      if (data && data.valid === true && data.status === 'valid') {
        msg.textContent = 'Code valide.';
        msg.style.color = '#15803d';
        submitBtn.disabled = false;
        lastValidationOk = true;
        return true;
      }

      if (data && data.status === 'used') {
        msg.textContent = 'Ce code a deja ete utilise.';
      } else {
        msg.textContent = 'Code invalide.';
      }
      msg.style.color = '#b91c1c';
      submitBtn.disabled = true;
      lastValidationOk = false;
      return false;
    } catch (e) {
      msg.textContent = 'Erreur reseau pendant la verification.';
      msg.style.color = '#b91c1c';
      submitBtn.disabled = true;
      lastValidationOk = false;
      return false;
    }
  }

  // Validation quand l'utilisateur quitte le champ
  codeInput.addEventListener('blur', validateCode);

  // Re-verification au submit
  form.addEventListener('submit', async function (evt) {
    if (!lastValidationOk) {
      evt.preventDefault();
      const ok = await validateCode();
      if (!ok) return false;
      // Si valide, on laisse l'utilisateur recliquer submit
      // (plus robuste qu'un submit force selon les versions/plugins)
      msg.textContent = 'Code valide. Clique a nouveau sur Envoyer.';
    }
  });
});
</script>
```

---

## Option recommandee (production): proxy WordPress pour proteger le secret

Principe:

1. Le front appelle `/wp-json/access-code/v1/validate?code=...`
2. Ton endpoint WordPress appelle Apps Script avec `secret` cote serveur
3. Le front recoit seulement `valid/invalid/used` sans jamais voir le secret

Tu peux ensuite garder exactement le meme JS front, mais en remplacant l'URL GET par ton endpoint WordPress.

---

## Rappel POST (obligatoire)

Apres soumission Fluent Forms, envoie le webhook POST:

```json
{
  "action": "markUsed",
  "accessCode": "{access_code_field}",
  "name": "{name_field}",
  "secret": "YOUR_SECRET_KEY"
}
```

Ce POST est la verite finale qui bloque la reutilisation.
