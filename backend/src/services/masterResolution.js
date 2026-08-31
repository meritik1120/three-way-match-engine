const SkuMaster = require('../models/SkuMaster');

function normalise(code) {
  if (code === null || code === undefined) return '';
  return String(code).trim().toLowerCase();
}

/**
 * Resolves a single itemCode against the SkuMaster catalogue.
 * Lookup order: skuErpCode -> eanCode. Case-insensitive, whitespace-trimmed.
 * Returns { skuMaster, unmappedReason } — skuMaster is null and
 * unmappedReason is 'unmapped_master_sku' when nothing matches.
 *
 * We never throw or block persistence here — an unresolved item is a soft
 * warning, not a hard failure.
 */
async function resolveItemCode(itemCode) {
  const target = normalise(itemCode);
  if (!target) {
    return { skuMaster: null, unmappedReason: 'unmapped_master_sku' };
  }

  // Fetch candidates and compare normalised in application code, since
  // Mongo's default collation is case-sensitive and we don't want to rely
  // on a specific collation being configured on the cluster.
  const all = await SkuMaster.find({}, '_id skuErpCode eanCode').lean();
  const match = all.find(
    (m) => normalise(m.skuErpCode) === target || normalise(m.eanCode) === target
  );

  if (!match) {
    return { skuMaster: null, unmappedReason: 'unmapped_master_sku' };
  }

  return { skuMaster: match._id, unmappedReason: null };
}

/**
 * Resolves every item in a parsed document's items[] array in place-safe
 * fashion, returning a new array with skuMaster / unmappedReason attached.
 */
async function resolveItems(items) {
  const resolved = [];
  for (const item of items) {
    const { skuMaster, unmappedReason } = await resolveItemCode(item.itemCode);
    resolved.push({ ...item, skuMaster, unmappedReason });
  }
  return resolved;
}

module.exports = { resolveItemCode, resolveItems, normalise };
