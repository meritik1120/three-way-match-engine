const express = require('express');
const router = express.Router();
const { computeMatch } = require('../services/matchEngine');

// GET /match/:poNumber — always recomputes live, never cached.
router.get('/:poNumber', async (req, res) => {
  try {
    const result = await computeMatch(req.params.poNumber);
    return res.json(result);
  } catch (err) {
    return res.status(500).json({ error: 'Failed to compute match', detail: err.message });
  }
});

module.exports = router;
