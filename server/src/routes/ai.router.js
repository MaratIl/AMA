const express = require('express');
const { caseTaskByStep } = require('../controllers/ai.controller');

const router = express.Router();

router.post('/case-task-by-step', caseTaskByStep);

module.exports = router;