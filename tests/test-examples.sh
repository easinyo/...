#!/usr/bin/env bash
# ──────────────────────────────────────────────────────────────────────────────
# Access Code API — Test examples using curl
# Replace the variables below with your actual values.
# ──────────────────────────────────────────────────────────────────────────────

BASE_URL="https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec"
SECRET="YOUR_SECRET_KEY"
CODE="CODE-001"
NAME="Jean Dupont"

echo "═══════════════════════════════════════════════"
echo " 1. GET — Validate an access code"
echo "═══════════════════════════════════════════════"

curl -sL "${BASE_URL}?action=validate&accessCode=${CODE}&secret=${SECRET}" | python3 -m json.tool

echo ""
echo "═══════════════════════════════════════════════"
echo " 2. POST — Mark code as used"
echo "═══════════════════════════════════════════════"

curl -sL -X POST "${BASE_URL}" \
  -H "Content-Type: application/json" \
  -d "{
    \"action\": \"markUsed\",
    \"accessCode\": \"${CODE}\",
    \"name\": \"${NAME}\",
    \"secret\": \"${SECRET}\"
  }" | python3 -m json.tool

echo ""
echo "═══════════════════════════════════════════════"
echo " 3. GET — Validate the same code (should be 'used')"
echo "═══════════════════════════════════════════════"

curl -sL "${BASE_URL}?action=validate&accessCode=${CODE}&secret=${SECRET}" | python3 -m json.tool

echo ""
echo "═══════════════════════════════════════════════"
echo " 4. POST — Attempt reuse (should fail)"
echo "═══════════════════════════════════════════════"

curl -sL -X POST "${BASE_URL}" \
  -H "Content-Type: application/json" \
  -d "{
    \"action\": \"markUsed\",
    \"accessCode\": \"${CODE}\",
    \"name\": \"Autre Personne\",
    \"secret\": \"${SECRET}\"
  }" | python3 -m json.tool

echo ""
echo "═══════════════════════════════════════════════"
echo " 5. GET — Invalid code"
echo "═══════════════════════════════════════════════"

curl -sL "${BASE_URL}?action=validate&accessCode=FAKE-999&secret=${SECRET}" | python3 -m json.tool

echo ""
echo "═══════════════════════════════════════════════"
echo " 6. POST — Wrong secret key"
echo "═══════════════════════════════════════════════"

curl -sL -X POST "${BASE_URL}" \
  -H "Content-Type: application/json" \
  -d "{
    \"action\": \"markUsed\",
    \"accessCode\": \"${CODE}\",
    \"name\": \"Hacker\",
    \"secret\": \"wrong_key\"
  }" | python3 -m json.tool
