const express = require('express');
const router = express.Router();
const SkuMaster = require('../models/SkuMaster');

// POST /masters/sku
router.post('/sku', async (req, res) => {
  try {
    const { skuErpCode, name, eanCode, hsnCode, uom, agreedRate, mrp, priceTolerance } = req.body;
    if (!skuErpCode || !name) {
      return res.status(400).json({ error: 'skuErpCode and name are required' });
    }
    const created = await SkuMaster.create({
      skuErpCode: String(skuErpCode).trim(),
      name,
      eanCode: eanCode || null,
      hsnCode: hsnCode || null,
      uom: uom || null,
      agreedRate: agreedRate ?? null,
      mrp: mrp ?? null,
      priceTolerance: priceTolerance ?? 0.05,
    });
    return res.status(201).json(created);
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ error: 'A SKU Master with this skuErpCode already exists' });
    }
    return res.status(400).json({ error: 'Failed to create SKU Master', detail: err.message });
  }
});

// GET /masters/sku
router.get('/sku', async (req, res) => {
  try {
    const { q } = req.query;
    const filter = q
      ? { $or: [{ skuErpCode: new RegExp(q, 'i') }, { name: new RegExp(q, 'i') }, { eanCode: new RegExp(q, 'i') }] }
      : {};
    const list = await SkuMaster.find(filter).sort({ createdAt: -1 });
    return res.json(list);
  } catch (err) {
    return res.status(500).json({ error: 'Failed to fetch SKU Masters', detail: err.message });
  }
});

// GET /masters/sku/:id
router.get('/sku/:id', async (req, res) => {
  try {
    const item = await SkuMaster.findById(req.params.id);
    if (!item) return res.status(404).json({ error: 'SKU Master not found' });
    return res.json(item);
  } catch (err) {
    return res.status(400).json({ error: 'Invalid id' });
  }
});

// PATCH /masters/sku/:id
router.patch('/sku/:id', async (req, res) => {
  try {
    const updates = { ...req.body };
    delete updates._id;
    const updated = await SkuMaster.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    });
    if (!updated) return res.status(404).json({ error: 'SKU Master not found' });
    return res.json(updated);
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ error: 'A SKU Master with this skuErpCode already exists' });
    }
    return res.status(400).json({ error: 'Failed to update SKU Master', detail: err.message });
  }
});

// DELETE /masters/sku/:id
router.delete('/sku/:id', async (req, res) => {
  try {
    const deleted = await SkuMaster.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ error: 'SKU Master not found' });
    return res.json({ success: true });
  } catch (err) {
    return res.status(400).json({ error: 'Invalid id' });
  }
});

module.exports = router;
