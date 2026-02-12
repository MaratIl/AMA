const conciergeService = require('../services/ai.service');

const caseTaskByStep = async (req, res) => {
  try {
    const { messages } = req.body;

    if (!messages || typeof messages !== 'string') {
      return res.status(400).json({
        error: 'Field "messages" with text string is required',
      });
    }

    const result = await conciergeService.processMessage(messages);

    res.json({
      success: true,
      ...result,
    });
  } catch (error) {
    console.error('AI Controller error:', error);
    res.status(500).json({
      error: 'Internal AI service error',
      details: error.message,
    });
  }
};

module.exports = { caseTaskByStep };
