const speech = require('@google-cloud/speech');
const logger = require('../utils/logger');
const fs = require('fs').promises;

class SpeechService {
  constructor() {
    // Initialize Google Cloud Speech client
    // Credentials should be set via GOOGLE_APPLICATION_CREDENTIALS env variable
    this.client = new speech.SpeechClient();
  }

  /**
   * Convert audio file to text
   * Supports Nepali, Hindi, and English
   */
  async transcribeAudio(audioFilePath, language = 'ne-NP') {
    try {
      logger.info('Starting speech-to-text transcription', { audioFilePath, language });

      // Read audio file
      const audioBytes = await fs.readFile(audioFilePath);

      // Configure request
      const audio = {
        content: audioBytes.toString('base64'),
      };

      const config = {
        encoding: 'LINEAR16',
        sampleRateHertz: 16000,
        languageCode: this.getLanguageCode(language),
        alternativeLanguageCodes: ['hi-IN', 'en-IN'], // Fallback languages
        enableAutomaticPunctuation: true,
        model: 'default',
      };

      const request = {
        audio: audio,
        config: config,
      };

      // Perform transcription
      const [response] = await this.client.recognize(request);
      
      if (!response.results || response.results.length === 0) {
        throw new Error('No transcription results');
      }

      const transcription = response.results
        .map(result => result.alternatives[0].transcript)
        .join('\n');

      const confidence = response.results[0]?.alternatives[0]?.confidence || 0;

      logger.info('Transcription successful', { 
        transcription, 
        confidence,
        language 
      });

      return {
        success: true,
        text: transcription,
        confidence,
        language: response.results[0]?.languageCode || language
      };

    } catch (error) {
      logger.error('Speech-to-text failed', { error: error.message });
      
      // Return error with fallback option
      return {
        success: false,
        error: error.message,
        text: null,
        confidence: 0
      };
    }
  }

  /**
   * Get proper language code for Google Speech API
   */
  getLanguageCode(language) {
    const languageMap = {
      'ne': 'ne-NP',  // Nepali
      'hi': 'hi-IN',  // Hindi
      'en': 'en-IN',  // English (India)
      'ne-NP': 'ne-NP',
      'hi-IN': 'hi-IN',
      'en-IN': 'en-IN',
    };

    return languageMap[language] || 'ne-NP';
  }

  /**
   * Stream audio for real-time transcription
   * (For future implementation)
   */
  async transcribeStream(audioStream, language = 'ne-NP') {
    // TODO: Implement streaming transcription
    // This would allow real-time transcription as user speaks
    throw new Error('Streaming transcription not yet implemented');
  }

  /**
   * Fallback: Use OpenAI Whisper for transcription
   * (When Google Cloud is not available)
   */
  async transcribeWithWhisper(audioFilePath, language = 'ne') {
    try {
      const OpenAI = require('openai');
      const openai = new OpenAI({
        apiKey: process.env.OPENAI_API_KEY
      });

      logger.info('Using Whisper for transcription', { audioFilePath, language });

      const audioFile = await fs.readFile(audioFilePath);
      
      const transcription = await openai.audio.transcriptions.create({
        file: audioFile,
        model: 'whisper-1',
        language: language === 'ne' ? 'ne' : language, // Whisper uses 2-letter codes
        response_format: 'json',
      });

      logger.info('Whisper transcription successful', { 
        text: transcription.text 
      });

      return {
        success: true,
        text: transcription.text,
        confidence: 0.85, // Whisper doesn't provide confidence scores
        language: language
      };

    } catch (error) {
      logger.error('Whisper transcription failed', { error: error.message });
      
      return {
        success: false,
        error: error.message,
        text: null,
        confidence: 0
      };
    }
  }
}

module.exports = new SpeechService();
