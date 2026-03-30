# Fluent Forms — Webhook Configuration

## 1. Add a WebHook Integration

1. Open your form in **Fluent Forms → Edit**.
2. Go to **Settings & Integrations → Marketing & CRM Integrations**.
3. Click **Add New Integration → WebHook**.
4. Fill in the fields as follows:

| Field          | Value                                                                 |
| -------------- | --------------------------------------------------------------------- |
| **Name**       | Mark Access Code Used                                                 |
| **Request URL**| `https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec`          |
| **Method**     | POST                                                                  |
| **Format**     | JSON                                                                  |

## 2. Request Body (JSON)

Set the request body to **Custom** and enter:

```json
{
  "action": "markUsed",
  "accessCode": "{inputs.access_code}",
  "name": "{inputs.name}",
  "secret": "YOUR_SECRET_KEY"
}
```

> Replace `{inputs.access_code}` and `{inputs.name}` with the actual Fluent Forms
> shortcodes for your fields. The shortcode is based on the field's **Name Attribute**.
> You can find it by editing the field → **Advanced Options → Name Attribute**.

## 3. Request Headers

Add one header:

| Header Key     | Value              |
| -------------- | ------------------ |
| Content-Type   | application/json   |

## 4. Conditional Logic (Optional)

You can add a condition so the webhook only fires when the access code field is
non‑empty:

- **Condition**: `access_code` → `is not empty`

## 5. Test

1. Submit a test entry via the form.
2. Open your Google Sheet — verify that the matching access code row shows:
   - **Status** = `Used`
   - **Used On** = a timestamp
   - **Used By** = the submitted name
3. Check the Fluent Forms → Entries → Logs for any webhook errors.

## Troubleshooting

| Symptom                             | Fix                                                                 |
| ----------------------------------- | ------------------------------------------------------------------- |
| 401 / Unauthorized                  | Verify that `secret` in the JSON matches the key in Apps Script.    |
| Code not found                      | Ensure the code exists in the sheet and the field shortcode is correct. |
| Sheet not updating                  | Re‑deploy the Apps Script as a web app (`Execute as: Me`, `Access: Anyone`). |
| CORS errors on client‑side GET call | GET requests from a browser require the Apps Script to be deployed as "Anyone" without login. |
