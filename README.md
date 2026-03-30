# Access Code Validation & Tracking

Solution reference pour gerer des codes d'acces avec Google Apps Script, une Google Sheet, et Fluent Forms.

## Structure

- `gas/Code.gs` : Web App Google Apps Script avec endpoints `GET` et `POST`
- `gas/appsscript.json` : manifeste Apps Script minimal
- `fluent-forms/access-code-validation.js` : exemple de validation front avant soumission

## 1. Configuration Google Sheet

Créez une Google Sheet avec un onglet nomme `AccessCodes`.

Colonnes attendues :

| Access Code | Status | Used On | Used By |
| --- | --- | --- | --- |

Ajoutez ensuite vos codes en colonne `Access Code` a partir de la ligne 2.

Le script recree automatiquement ces en-tetes si besoin.

## 2. Setup Google Apps Script

1. Ouvrez [script.google.com](https://script.google.com/) et creez un projet.
2. Copiez le contenu de `gas/Code.gs` dans le fichier `Code.gs`.
3. Copiez `gas/appsscript.json` dans le manifeste du projet.
4. Dans **Project Settings > Script properties**, ajoutez :
   - `ACCESS_CODE_SECRET`
   - `ACCESS_CODE_SHEET_ID`

### Secret key

Utilisez une cle longue et aleatoire, par exemple generee avec :

```bash
openssl rand -hex 32
```

Exemple de valeur :

```text
9c0b69f7c8ce21d0d3fb15d3d8389a8de9cf8c7a52d4867a4d6dca0c2789f442
```

Ne publiez jamais cette cle dans le JavaScript public du site.

### Spreadsheet ID

Prenez l'ID dans l'URL de la Google Sheet :

```text
https://docs.google.com/spreadsheets/d/SPREADSHEET_ID/edit
```

## 3. Deploiement Web App

1. Cliquez sur **Deploy > New deployment**
2. Type : **Web app**
3. Execute as : **Me**
4. Who has access : choisissez le niveau d'acces approprie
5. Deploy

Conservez l'URL du Web App, par exemple :

```text
https://script.google.com/macros/s/DEPLOYMENT_ID/exec
```

## 4. Endpoints disponibles

Les deux endpoints exigent le meme secret partage.

### GET: valider un code sans ecrire dans la feuille

Parametres :

- `accessCode`
- `secret`

Exemple :

```text
GET https://script.google.com/macros/s/DEPLOYMENT_ID/exec?accessCode=ABC123&secret=YOUR_SECRET
```

Reponses JSON possibles :

```json
{
  "ok": true,
  "status": "valid",
  "valid": true,
  "message": "Access code is valid."
}
```

```json
{
  "ok": true,
  "status": "used",
  "valid": false,
  "message": "Access code has already been used."
}
```

```json
{
  "ok": true,
  "status": "invalid",
  "valid": false,
  "message": "Access code not found."
}
```

### POST: marquer un code comme utilise

JSON body attendu :

```json
{
  "action": "markUsed",
  "accessCode": "ABC123",
  "name": "Jean Dupont",
  "secret": "YOUR_SECRET_KEY"
}
```

Reponse de succes :

```json
{
  "ok": true,
  "status": "used",
  "message": "Access code marked as used.",
  "usedOn": "2026-03-30T12:00:00.000Z",
  "usedBy": "Jean Dupont"
}
```

Le `POST` empeche la reutilisation : si le code est deja marque `Used`, la requete retourne un message JSON d'erreur metier au lieu d'ecraser les donnees.

## 5. Tests

### Test GET dans le navigateur

Ouvrez une URL comme :

```text
https://script.google.com/macros/s/DEPLOYMENT_ID/exec?accessCode=ABC123&secret=YOUR_SECRET
```

### Test GET en JavaScript

```js
fetch('https://script.google.com/macros/s/DEPLOYMENT_ID/exec?accessCode=ABC123&secret=YOUR_SECRET')
  .then((response) => response.json())
  .then((data) => console.log(data));
```

### Test POST avec curl

```bash
curl -X POST "https://script.google.com/macros/s/DEPLOYMENT_ID/exec" \
  -H "Content-Type: application/json" \
  -d '{
    "action": "markUsed",
    "accessCode": "ABC123",
    "name": "Jean Dupont",
    "secret": "YOUR_SECRET_KEY"
  }'
```

### Test POST avec Postman

- Method : `POST`
- Header : `Content-Type: application/json`
- Body : raw JSON
- Utilisez le meme payload que l'exemple ci-dessus

### Verification dans la sheet apres POST

Apres un `POST` reussi :

- `Status` devient `Used`
- `Used On` contient un horodatage
- `Used By` contient le nom transmis

## 6. Integration Fluent Forms

### POST webhook obligatoire

Apres la soumission du formulaire, envoyez un webhook `POST` vers le Web App Apps Script.

Payload attendu :

```json
{
  "action": "markUsed",
  "accessCode": "{access_code_field}",
  "name": "{name_field}",
  "secret": "YOUR_SECRET_KEY"
}
```

### Important

Le `POST` est la seule operation qui doit marquer le code comme utilise. Meme si vous activez une validation avant soumission, gardez toujours ce `POST` final.

## 7. Validation avant soumission (optionnelle)

Le fichier `fluent-forms/access-code-validation.js` contient un exemple de script a injecter sur la page pour :

- verifier un code via le endpoint `GET`
- afficher un message si le code est invalide ou deja utilise
- bloquer la soumission jusqu'a ce que le code soit valide

### Variables a adapter dans le script

- `proxyEndpoint`
- `SELECTORS.form`
- `SELECTORS.accessCodeInput`
- `SELECTORS.submitButton`

### Pourquoi un proxy pour le secret ?

La route `GET` requiert le secret, mais ce secret ne doit pas etre expose dans le navigateur. En pratique :

- soit vous n'utilisez pas la pre-validation front
- soit vous appelez un endpoint serveur/proxy prive qui ajoute le secret cote serveur

Exemple de flux plus sur :

1. le navigateur appelle `/wp-json/access-code/v1/validate?accessCode=ABC123`
2. votre endpoint WordPress appelle ensuite le Web App Apps Script
3. le secret est ajoute cote serveur uniquement

Un exemple de proxy WordPress est fourni dans :

- `fluent-forms/wordpress-access-code-proxy.php`

Ce snippet enregistre une route REST :

```text
GET /wp-json/access-code/v1/validate?accessCode=ABC123
```

Pensez a y renseigner :

- l'URL du Web App Apps Script
- le secret partage

## 8. Recommandations

- `POST` est obligatoire pour tracer l'utilisation
- `GET` est optionnel et sert uniquement a la pre-validation
- ne jamais exposer le secret dans du JavaScript public
- utilisez une cle longue et aleatoire
- redeployez le Web App apres toute modification Apps Script

## 9. Notes techniques

Le script Apps Script :

- utilise un verrou (`LockService`) pour eviter les collisions simultanees
- refuse les secrets invalides
- refuse la reutilisation d'un code deja consomme
- retourne toujours du JSON exploitable par Fluent Forms ou un script front
