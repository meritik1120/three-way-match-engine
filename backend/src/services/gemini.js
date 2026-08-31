const fs = require('fs');
const { GoogleGenerativeAI, SchemaType } = require('@google/generative-ai');

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');
const MODEL_NAME = process.env.GEMINI_MODEL || 'gemini-1.5-flash';

const PROMPTS = {
  po: `You are extracting structured data from a Purchase Order (PO) document.
Return ONLY valid JSON (no markdown fences, no commentary) with this exact shape:
{
  "poNumber": string,
  "poDate": string (ISO 8601 date, e.g. "2026-03-17"),
  "vendorName": string,
  "items": [
    { "itemCode": string, "description": string, "quantity": number }
  ]
}
Rules:
- itemCode is the vendor/SKU item code column on the document (may be labeled "Item Code", "SKU Code", "S.No" is NOT the item code — skip if no code column exists, use the description's first distinguishing token as a last resort but prefer an explicit code).
- quantity must be a number (parse "50" -> 50), never a string.
- If a field is not present on the document, use null for that field (but items must always be an array, even if empty).
- Do not invent data that is not on the document.`,

  grn: `You are extracting structured data from a Goods Receipt Note (GRN) document.
Return ONLY valid JSON (no markdown fences, no commentary) with this exact shape:
{
  "grnNumber": string,
  "poNumber": string,
  "grnDate": string (ISO 8601 date),
  "items": [
    { "itemCode": string, "description": string, "receivedQuantity": number, "mrp": number | null }
  ]
}
Rules:
- receivedQuantity is the actually received/accepted quantity column (e.g. "Recv Qty"), NOT the expected quantity.
- mrp is the per-unit MRP if shown on the document, otherwise null.
- quantity/mrp must be numbers, never strings.
- If a field is not present on the document, use null for that field (items must always be an array).
- Do not invent data that is not on the document.`,

  invoice: `You are extracting structured data from a vendor Tax Invoice document.
Return ONLY valid JSON (no markdown fences, no commentary) with this exact shape:
{
  "invoiceNumber": string,
  "poNumber": string (this is usually labeled "Customer Order No." or similar reference to the PO),
  "invoiceDate": string (ISO 8601 date),
  "items": [
    { "itemCode": string, "description": string, "quantity": number, "unitRate": number | null, "mrp": number | null }
  ]
}
Rules:
- itemCode is the vendor's own item/SKU code column (e.g. "Item Code"), not the serial number.
- unitRate is the per-unit rate/price billed (e.g. "Rate [INR]"), mrp is the MRP if shown separately, else null.
- quantity/unitRate/mrp must be numbers, never strings.
- If a field is not present on the document, use null for that field (items must always be an array).
- Do not invent data that is not on the document.`,
};

const REQUIRED_FIELDS = {
  po: ['poNumber', 'poDate', 'vendorName', 'items'],
  grn: ['grnNumber', 'poNumber', 'grnDate', 'items'],
  invoice: ['invoiceNumber', 'poNumber', 'invoiceDate', 'items'],
};

const REQUIRED_ITEM_FIELDS = {
  po: ['itemCode', 'description', 'quantity'],
  grn: ['itemCode', 'description', 'receivedQuantity'],
  invoice: ['itemCode', 'description', 'quantity'],
};

function stripCodeFences(text) {
  return text
    .trim()
    .replace(/^```json/i, '')
    .replace(/^```/, '')
    .replace(/```$/, '')
    .trim();
}

function validateShape(documentType, parsed) {
  if (!parsed || typeof parsed !== 'object') {
    return 'Parsed output is not a JSON object';
  }
  const required = REQUIRED_FIELDS[documentType];
  for (const field of required) {
    if (!(field in parsed)) {
      return `Missing required field "${field}"`;
    }
  }
  if (!Array.isArray(parsed.items)) {
    return '"items" must be an array';
  }
  const itemFields = REQUIRED_ITEM_FIELDS[documentType];
  for (let i = 0; i < parsed.items.length; i++) {
    const item = parsed.items[i];
    for (const field of itemFields) {
      if (item[field] === undefined) {
        return `Item[${i}] missing required field "${field}"`;
      }
    }
  }
  return null; // valid
}

function fileToGenerativePart(filePath, mimeType) {
  const data = fs.readFileSync(filePath);
  return {
    inlineData: {
      data: data.toString('base64'),
      mimeType,
    },
  };
}

/**
 * Calls Gemini once for the given document type + file, validates the
 * returned JSON against the minimum required shape, and retries exactly
 * once on malformed output before throwing.
 */
async function extractDocument(documentType, filePath, mimeType) {
  if (!PROMPTS[documentType]) {
    throw new Error(`Unsupported documentType: ${documentType}`);
  }

  const model = genAI.getGenerativeModel({ model: MODEL_NAME });
  const filePart = fileToGenerativePart(filePath, mimeType);
  const prompt = PROMPTS[documentType];

  let lastError = null;

  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const result = await model.generateContent([prompt, filePart]);
      const text = result.response.text();
      const cleaned = stripCodeFences(text);

      let parsed;
      try {
        parsed = JSON.parse(cleaned);
      } catch (e) {
        lastError = `Attempt ${attempt}: Gemini did not return valid JSON`;
        continue;
      }

      const validationError = validateShape(documentType, parsed);
      if (validationError) {
        lastError = `Attempt ${attempt}: ${validationError}`;
        continue;
      }

      return parsed; // success
    } catch (err) {
      lastError = `Attempt ${attempt}: ${err.message}`;
    }
  }

  const error = new Error(
    `Failed to extract structured data from ${documentType} after 2 attempts. Last error: ${lastError}`
  );
  error.code = 'GEMINI_EXTRACTION_FAILED';
  throw error;
}

module.exports = { extractDocument, validateShape };
