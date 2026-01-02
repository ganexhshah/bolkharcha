const logger = require('../utils/logger');
const speechService = require('../services/speech.service');

/**
 * Speech Controller
 * Handles speech-to-text and text-to-speech
 */

class SpeechController {
  /**
   * Transcribe audio to text using Whisper
   */
  async transcribe(req, res, next) {
    try {
      // Check if audio file is uploaded
      if (!req.file) {
        return res.status(400).json({
          success: false,
          message: 'No audio file uploaded'
        });
      }

      const { language = 'ne' } = req.body;
      const audioPath = req.file.path;

      logger.info('Transcribing audio', { audioPath, language });

      // Transcribe using Whisper
      const text = await speechService.transcribe(audioPath, language);

      res.json({
        success: true,
        text,
        language
      });

    } catch (error) {
      logger.error('Transcription error', { error: error.message });
      next(error);
    }
  }

  /**
   * Synthesize text to speech
   */
  async synthesize(req, res, next) {
    try {
      const { text, language = 'ne' } = req.body;

      if (!text) {
        return res.status(400).json({
          success: false,
          message: 'Text is required'
        });
      }

      logger.info('Synthesizing speech', { text, language });

      // Generate speech audio
      const audioBuffer = await speechService.synthesize(text, language);

      // Send audio file
      res.set({
        'Content-Type': 'audio/mpeg',
        'Content-Length': audioBuffer.length
      });
      res.send(audioBuffer);

    } catch (error) {
      logger.error('Synthesis error', { error: error.message });
      next(error);
    }
  }

  /**
   * Process voice command (transcribe + chat)
   */
  async processVoiceCommand(req, res, next) {
    try {
      if (!req.file) {
        return res.status(400).json({
          success: false,
          message: 'No audio file uploaded'
        });
      }

      const { language = 'ne', pendingTransaction = null } = req.body;
      const userId = req.userId;
      const audioPath = req.file.path;

      logger.info('Processing voice command', { audioPath, language, userId });

      // Step 1: Transcribe audio to text
      const text = await speechService.transcribe(audioPath, language);
      
      logger.info('Transcribed text', { text });

      // Step 2: Process with chat AI
      const chatController = require('./chat.controller');
      const mockReq = {
        body: {
          message: text,
          language,
          pendingTransaction: pendingTransaction ? JSON.parse(pendingTransaction) : null
        },
        userId
      };

      const mockRes = {
        json: (data) => {
          // Return both text response and audio
          res.json({
            ...data,
            transcribedText: text,
            shouldSpeak: true
          });
        }
      };

      await chatController.processMessage(mockReq, mockRes, next);

    } catch (error) {
      logger.error('Voice command error', { error: error.message });
      next(error);
    }
  }
}

module.exports = new SpeechController();
