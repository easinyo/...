# Access Code Validation & Tracking

Système de validation et suivi de codes d'accès via **Google Apps Script** et **Fluent Forms** (WordPress).

## Architecture

```
┌──────────────┐     GET (validate)      ┌──────────────────┐     ┌─────────────────┐
│  Navigateur  │ ──────────────────────►  │  Google Apps      │ ──► │  Google Sheets   │
│  (JS client) │                          │  Script (Web App) │     │  "AccessCodes"   │
└──────┬───────┘                          └────────▲──────────┘     └─────────────────┘
       │                                           │
       │  submit                                   │ POST (markUsed)
       ▼                                           │
┌──────────────┐    Webhook POST           ────────┘
│ Fluent Forms │ ──────────────────────►
│ (WordPress)  │
└──────────────┘
```

## Structure du projet

```
.
├── apps-script/
│   ├── appsscript.json      # Manifest Apps Script
│   ├── Code.gs               # Endpoints GET & POST
│   └── Setup.gs              # Helpers de configuration initiale
├── client/
│   └── access-code-validator.js  # Snippet JS de pré-validation (Fluent Forms)
├── fluent-forms/
│   └── webhook-config.md     # Guide de configuration du webhook
├── tests/
│   ├── test-examples.sh      # Tests curl
│   └── test-examples.js      # Tests fetch (Node / navigateur)
└── README.md
```

## 1. Configuration Google Apps Script

### 1.1 Créer le Google Sheet

1. Créez un nouveau Google Spreadsheet.
2. Copiez le contenu de `apps-script/Code.gs` et `apps-script/Setup.gs` dans l'éditeur Apps Script (Extensions → Apps Script).
3. Exécutez la fonction **`setupSheet()`** pour créer l'onglet `AccessCodes` avec les en-têtes :

| Access Code | Status | Used On | Used By |
| ----------- | ------ | ------- | ------- |

### 1.2 Configurer la clé secrète

1. Éditez la variable `key` dans `Setup.gs → setSecretKey()` avec une clé longue et aléatoire.
2. Exécutez **`setSecretKey()`** — elle sera stockée dans les propriétés du script.

> **Recommandation** : utilisez une clé d'au moins 32 caractères, par exemple générée avec `openssl rand -hex 32`.

### 1.3 Importer des codes

1. Éditez le tableau `codes` dans `Setup.gs → importCodes()`.
2. Exécutez **`importCodes()`**. Chaque code sera ajouté avec le statut `Available`.

### 1.4 Déployer en tant que Web App

1. Dans l'éditeur Apps Script : **Déployer → Nouveau déploiement**.
2. Type : **Application Web**.
3. **Exécuter en tant que** : Moi.
4. **Accès** : Tout le monde (même anonyme).
5. Notez l'URL de déploiement.

## 2. Endpoints API

### GET — Valider un code

Vérifie si un code est valide, déjà utilisé, ou inexistant. **Ne modifie pas** la feuille.

```
GET <URL>?action=validate&accessCode=CODE-001&secret=YOUR_SECRET_KEY
```

Réponses possibles :

```json
// Code valide
{ "success": true, "status": "valid", "message": "Access code is valid and available." }

// Code déjà utilisé
{ "success": true, "status": "used", "message": "This access code has already been used.", "usedOn": "...", "usedBy": "..." }

// Code inexistant
{ "success": true, "status": "invalid", "message": "Access code not found." }

// Clé secrète incorrecte
{ "success": false, "error": "Unauthorized: invalid secret key." }
```

### POST — Marquer un code comme utilisé

Met à jour la feuille : `Status` → `Used`, horodatage, nom.

```bash
curl -L -X POST "<URL>" \
  -H "Content-Type: application/json" \
  -d '{
    "action": "markUsed",
    "accessCode": "CODE-001",
    "name": "Jean Dupont",
    "secret": "YOUR_SECRET_KEY"
  }'
```

Réponses possibles :

```json
// Succès
{ "success": true, "message": "Access code marked as used.", "accessCode": "CODE-001", "usedOn": "2026-03-30T12:00:00.000Z", "usedBy": "Jean Dupont" }

// Déjà utilisé
{ "success": false, "error": "This access code has already been used.", "usedOn": "...", "usedBy": "..." }

// Code inexistant
{ "success": false, "error": "Access code not found." }
```

## 3. Intégration Fluent Forms

### 3.1 Webhook POST (obligatoire)

Configure un webhook dans Fluent Forms pour envoyer les soumissions à l'Apps Script.

Voir le guide détaillé : [`fluent-forms/webhook-config.md`](fluent-forms/webhook-config.md)

**Corps JSON du webhook :**

```json
{
  "action": "markUsed",
  "accessCode": "{inputs.access_code}",
  "name": "{inputs.name}",
  "secret": "YOUR_SECRET_KEY"
}
```

### 3.2 Pré-validation GET côté client (optionnel)

Ajoute une validation en temps réel pendant que l'utilisateur saisit son code.

1. Ouvrez `client/access-code-validator.js`.
2. Remplacez `APPS_SCRIPT_URL`, `SECRET_KEY` et `FIELD_NAME` par vos valeurs.
3. Ajoutez le script dans votre site WordPress :
   - Via **Fluent Forms → Paramètres → CSS/JS personnalisé**, ou
   - Dans un bloc **HTML personnalisé**, ou
   - Dans le **footer du thème**.

Le script :
- Attend que l'utilisateur finisse de taper (debounce de 600 ms).
- Appelle l'endpoint GET pour valider le code.
- Affiche un message vert (valide), rouge (invalide/utilisé), ou orange (erreur réseau).
- Bloque la soumission du formulaire tant que le code n'est pas valide.

## 4. Tests

### curl

```bash
cd tests
bash test-examples.sh
```

### Node.js / navigateur

```bash
node tests/test-examples.js
```

Ou collez le contenu de `test-examples.js` dans la console du navigateur.

## 5. Sécurité & recommandations

| Règle | Détail |
| ----- | ------ |
| **POST obligatoire** | Seul le POST modifie la feuille. C'est le seul moyen fiable de marquer un code. |
| **GET optionnel** | Uniquement pour la pré-validation UX côté client. |
| **Clé secrète** | Ne jamais exposer la clé dans du code client accessible publiquement. Pour la pré-validation, envisagez un proxy backend ou une clé de lecture seule. |
| **Verrou (Lock)** | Le POST utilise `LockService` pour éviter les conditions de concurrence. |
| **Comparaison insensible à la casse** | Les codes sont comparés sans tenir compte de la casse. |
| **Déploiement** | Après chaque modification du code, créez un **nouveau déploiement** dans Apps Script. |

## Licence

Ce projet est fourni tel quel, sans garantie. Adaptez-le à vos besoins.
