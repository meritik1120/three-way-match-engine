const express = require('express');
const router = express.Router();
const { buildSummary } = require('../services/summary');

// GET /summary/:poNumber
router.get('/:poNumber', async (req, res) => {
  try {
    const result = await buildSummary(req.params.poNumber);
    return res.json(result);
  } catch (err) {
    return res.status(500).json({ error: 'Failed to build summary', detail: err.message });
  }
});

module.exports = router;
