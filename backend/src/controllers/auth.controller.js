const { User, OTP } = require('../models');
const { generateOTP, getOTPExpiry } = require('../utils/otp');
const { generateToken } = require('../utils/jwt');
const logger = require('../utils/logger');
const emailService = require('../services/email.service');
const { Op } = require('sequelize');
const passport = require('../config/passport');

// Send OTP
exports.sendOTP = async (req, res, next) => {
  try {
    const { type, value } = req.body;

    // Generate OTP
    const otpCode = generateOTP(6);
    const expiresAt = getOTPExpiry(5);

    // Check if user exists
    let user = null;
    if (type === 'phone') {
      user = await User.findOne({ where: { phone: value } });
    } else {
      user = await User.findOne({ where: { email: value } });
    }

    // Create OTP record
    await OTP.create({
      userId: user?.id || null,
      type,
      value,
      code: otpCode,
      expiresAt,
      isUsed: false,
      attempts: 0
    });

    // Send OTP via Email or SMS
    if (type === 'email') {
      try {
        await emailService.sendOTP(value, otpCode, 5);
        logger.info(`OTP email sent to: ${value}`);
      } catch (error) {
        logger.error(`Failed to send OTP email to ${value}:`, error);
        // Continue even if email fails in development
        if (process.env.NODE_ENV === 'production') {
          throw new Error('Failed to send OTP email');
        }
      }
    } else if (type === 'phone') {
      // TODO: Implement SMS sending via Twilio
      logger.info(`OTP generated for phone: ${value} - Code: ${otpCode}`);
    }
    
    // In development, return OTP in response (remove in production)
    const response = {
      success: true,
      message: 'OTP sent successfully',
      expiresIn: 300 // 5 minutes in seconds
    };

    // Only include OTP in development mode for testing
    if (process.env.NODE_ENV === 'development') {
      response.otp = otpCode; // Only for testing
      logger.info(`[DEV ONLY] OTP Code: ${otpCode}`);
    }

    res.status(200).json(response);
  } catch (error) {
    next(error);
  }
};

// Verify OTP
exports.verifyOTP = async (req, res, next) => {
  try {
    const { type, value, otp } = req.body;

    // Find OTP record
    const otpRecord = await OTP.findOne({
      where: {
        type,
        value,
        code: otp,
        isUsed: false,
        expiresAt: { [Op.gt]: new Date() }
      },
      order: [['createdAt', 'DESC']]
    });

    if (!otpRecord) {
      // Check if OTP expired
      const expiredOTP = await OTP.findOne({
        where: { type, value, code: otp, isUsed: false },
        order: [['createdAt', 'DESC']]
      });

      if (expiredOTP) {
        return res.status(400).json({
          success: false,
          error: 'expired',
          message: 'OTP has expired'
        });
      }

      // Increment attempts
      const latestOTP = await OTP.findOne({
        where: { type, value, isUsed: false },
        order: [['createdAt', 'DESC']]
      });

      if (latestOTP) {
        latestOTP.attempts += 1;
        await latestOTP.save();

        if (latestOTP.attempts >= 3) {
          return res.status(400).json({
            success: false,
            error: 'attempts',
            message: 'Too many failed attempts'
          });
        }
      }

      return res.status(400).json({
        success: false,
        error: 'invalid',
        message: 'Invalid OTP'
      });
    }

    // Mark OTP as used
    otpRecord.isUsed = true;
    await otpRecord.save();

    // Find or create user
    let user;
    if (type === 'phone') {
      [user] = await User.findOrCreate({
        where: { phone: value },
        defaults: { phone: value, isVerified: true }
      });
    } else {
      [user] = await User.findOrCreate({
        where: { email: value },
        defaults: { email: value, isVerified: true }
      });
    }

    // Update user verification and last login
    user.isVerified = true;
    user.lastLoginAt = new Date();
    await user.save();

    // Generate JWT token
    const token = generateToken(user.id);

    res.status(200).json({
      success: true,
      token,
      user: {
        id: user.id,
        name: user.name,
        phone: user.phone,
        email: user.email,
        language: user.language,
        currency: user.currency,
        isNewUser: !user.name
      }
    });
  } catch (error) {
    next(error);
  }
};

// Resend OTP
exports.resendOTP = async (req, res, next) => {
  try {
    const { type, value } = req.body;

    // Check rate limiting (optional)
    const recentOTP = await OTP.findOne({
      where: {
        type,
        value,
        createdAt: { [Op.gt]: new Date(Date.now() - 60000) } // Last 1 minute
      }
    });

    if (recentOTP) {
      return res.status(429).json({
        success: false,
        message: 'Please wait before requesting a new OTP'
      });
    }

    // Generate new OTP
    const otpCode = generateOTP(6);
    const expiresAt = getOTPExpiry(5);

    // Find user
    let user = null;
    if (type === 'phone') {
      user = await User.findOne({ where: { phone: value } });
    } else {
      user = await User.findOne({ where: { email: value } });
    }

    // Create new OTP record
    await OTP.create({
      userId: user?.id || null,
      type,
      value,
      code: otpCode,
      expiresAt,
      isUsed: false,
      attempts: 0
    });

    // Send OTP via Email or SMS
    if (type === 'email') {
      try {
        await emailService.sendOTP(value, otpCode, 5);
        logger.info(`OTP email resent to: ${value}`);
      } catch (error) {
        logger.error(`Failed to resend OTP email to ${value}:`, error);
        if (process.env.NODE_ENV === 'production') {
          throw new Error('Failed to send OTP email');
        }
      }
    } else if (type === 'phone') {
      // TODO: Implement SMS sending via Twilio
      logger.info(`OTP resent for phone: ${value} - Code: ${otpCode}`);
    }

    const response = {
      success: true,
      message: 'OTP resent successfully',
      expiresIn: 300
    };

    // Only include OTP in development mode for testing
    if (process.env.NODE_ENV === 'development') {
      response.otp = otpCode;
      logger.info(`[DEV ONLY] Resent OTP Code: ${otpCode}`);
    }

    res.status(200).json(response);
  } catch (error) {
    next(error);
  }
};

// Register with password
exports.register = async (req, res, next) => {
  try {
    const { email, password, name } = req.body;

    // Validate required fields
    if (!email || !password || !name) {
      return res.status(400).json({
        success: false,
        message: 'Email, password, and name are required'
      });
    }

    // Validate password strength
    const { validatePassword, hashPassword } = require('../utils/password');
    const validation = validatePassword(password);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        message: 'Password does not meet requirements',
        errors: validation.errors
      });
    }

    // Check if user already exists
    const existingUser = await User.findOne({ where: { email } });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'User with this email already exists'
      });
    }

    // Generate OTP for email verification
    const { generateOTP, getOTPExpiry } = require('../utils/otp');
    const otpCode = generateOTP(6);
    const expiresAt = getOTPExpiry(5);

    // Store OTP temporarily (will be verified before creating user)
    await OTP.create({
      userId: null,
      type: 'email',
      value: email,
      code: otpCode,
      expiresAt,
      isUsed: false,
      attempts: 0
    });

    // Send OTP via email
    try {
      await emailService.sendOTP(email, otpCode, 5);
      logger.info(`Registration OTP sent to: ${email}`);
    } catch (error) {
      logger.error(`Failed to send registration OTP to ${email}:`, error);
      if (process.env.NODE_ENV === 'production') {
        throw new Error('Failed to send verification email');
      }
    }

    // Store registration data temporarily (will be used after OTP verification)
    // In production, use Redis or similar for temporary storage
    // For now, we'll return a token that includes the registration data
    const tempToken = require('jsonwebtoken').sign(
      { email, password, name, type: 'registration' },
      process.env.JWT_SECRET,
      { expiresIn: '10m' }
    );

    const response = {
      success: true,
      message: 'Verification code sent to your email',
      requiresVerification: true,
      tempToken,
      expiresIn: 300
    };

    // Only include OTP in development mode for testing
    if (process.env.NODE_ENV === 'development') {
      response.otp = otpCode;
      logger.info(`[DEV ONLY] Registration OTP: ${otpCode}`);
    }

    res.status(200).json(response);
  } catch (error) {
    next(error);
  }
};

// Verify registration OTP and create account
exports.verifyRegistration = async (req, res, next) => {
  try {
    const { tempToken, otp } = req.body;

    if (!tempToken || !otp) {
      return res.status(400).json({
        success: false,
        message: 'Verification code and token are required'
      });
    }

    // Verify temp token
    let registrationData;
    try {
      registrationData = require('jsonwebtoken').verify(tempToken, process.env.JWT_SECRET);
      if (registrationData.type !== 'registration') {
        throw new Error('Invalid token type');
      }
    } catch (error) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired verification token'
      });
    }

    const { email, password, name } = registrationData;

    // Find OTP record
    const otpRecord = await OTP.findOne({
      where: {
        type: 'email',
        value: email,
        code: otp,
        isUsed: false,
        expiresAt: { [Op.gt]: new Date() }
      },
      order: [['createdAt', 'DESC']]
    });

    if (!otpRecord) {
      // Check if OTP expired
      const expiredOTP = await OTP.findOne({
        where: { type: 'email', value: email, code: otp, isUsed: false },
        order: [['createdAt', 'DESC']]
      });

      if (expiredOTP) {
        return res.status(400).json({
          success: false,
          error: 'expired',
          message: 'Verification code has expired'
        });
      }

      // Increment attempts
      const latestOTP = await OTP.findOne({
        where: { type: 'email', value: email, isUsed: false },
        order: [['createdAt', 'DESC']]
      });

      if (latestOTP) {
        latestOTP.attempts += 1;
        await latestOTP.save();

        if (latestOTP.attempts >= 3) {
          return res.status(400).json({
            success: false,
            error: 'attempts',
            message: 'Too many failed attempts'
          });
        }
      }

      return res.status(400).json({
        success: false,
        error: 'invalid',
        message: 'Invalid verification code'
      });
    }

    // Mark OTP as used
    otpRecord.isUsed = true;
    await otpRecord.save();

    // Check again if user exists (in case created during OTP verification)
    const existingUser = await User.findOne({ where: { email } });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'User with this email already exists'
      });
    }

    // Hash password
    const { hashPassword } = require('../utils/password');
    const hashedPassword = await hashPassword(password);

    // Create user
    const user = await User.create({
      email,
      password: hashedPassword,
      name,
      isVerified: true,
      emailVerified: true,
      lastLoginAt: new Date()
    });

    // Generate JWT token
    const token = generateToken(user.id);

    logger.info(`New user registered and verified: ${email}`);

    res.status(201).json({
      success: true,
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        language: user.language,
        currency: user.currency,
        isNewUser: false
      }
    });
  } catch (error) {
    next(error);
  }
};

// Login with password
exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    // Validate required fields
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required'
      });
    }

    // Find user
    const user = await User.findOne({ where: { email } });
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }

    // Check if account is locked
    if (user.lockedUntil && user.lockedUntil > new Date()) {
      const minutesLeft = Math.ceil((user.lockedUntil - new Date()) / 60000);
      return res.status(423).json({
        success: false,
        message: `Account is locked. Try again in ${minutesLeft} minutes`
      });
    }

    // Check if user has password set
    if (!user.password) {
      return res.status(400).json({
        success: false,
        message: 'This account uses OTP authentication. Please login with OTP'
      });
    }

    // Compare password
    const { comparePassword } = require('../utils/password');
    const isMatch = await comparePassword(password, user.password);

    if (!isMatch) {
      // Increment failed attempts
      user.failedLoginAttempts += 1;

      // Lock account after 5 failed attempts
      if (user.failedLoginAttempts >= 5) {
        user.lockedUntil = new Date(Date.now() + 30 * 60000); // Lock for 30 minutes
        await user.save();
        
        logger.warn(`Account locked due to failed attempts: ${email}`);
        
        return res.status(423).json({
          success: false,
          message: 'Account locked due to too many failed attempts. Try again in 30 minutes'
        });
      }

      await user.save();

      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
        attemptsLeft: 5 - user.failedLoginAttempts
      });
    }

    // Reset failed attempts and update last login
    user.failedLoginAttempts = 0;
    user.lockedUntil = null;
    user.lastLoginAt = new Date();
    await user.save();

    // Generate JWT token
    const token = generateToken(user.id);

    logger.info(`User logged in: ${email}`);

    res.status(200).json({
      success: true,
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        language: user.language,
        currency: user.currency,
        isNewUser: false
      }
    });
  } catch (error) {
    next(error);
  }
};

// Forgot password - send reset email
exports.forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({
        success: false,
        message: 'Email is required'
      });
    }

    // Find user
    const user = await User.findOne({ where: { email } });
    if (!user) {
      // Don't reveal if user exists
      return res.status(200).json({
        success: true,
        message: 'If an account exists with this email, a password reset link has been sent'
      });
    }

    // Check if user has password set
    if (!user.password) {
      return res.status(400).json({
        success: false,
        message: 'This account uses OTP authentication and does not have a password'
      });
    }

    // Generate reset token
    const { generateResetToken, hashResetToken } = require('../utils/password');
    const { PasswordResetToken } = require('../models');
    
    const resetToken = generateResetToken();
    const hashedToken = hashResetToken(resetToken);
    const expiresAt = new Date(Date.now() + 60 * 60000); // 1 hour

    // Create reset token record
    await PasswordResetToken.create({
      userId: user.id,
      token: hashedToken,
      expiresAt,
      used: false
    });

    // Send reset email
    try {
      await emailService.sendPasswordReset(email, resetToken);
      logger.info(`Password reset email sent to: ${email}`);
    } catch (error) {
      logger.error(`Failed to send password reset email to ${email}:`, error);
      if (process.env.NODE_ENV === 'production') {
        throw new Error('Failed to send password reset email');
      }
    }

    // In development, return token for testing
    const response = {
      success: true,
      message: 'If an account exists with this email, a password reset link has been sent'
    };

    if (process.env.NODE_ENV === 'development') {
      response.resetToken = resetToken;
      logger.info(`[DEV ONLY] Reset Token: ${resetToken}`);
    }

    res.status(200).json(response);
  } catch (error) {
    next(error);
  }
};

// Reset password with token
exports.resetPassword = async (req, res, next) => {
  try {
    const { token, newPassword } = req.body;

    if (!token || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Token and new password are required'
      });
    }

    // Validate password strength
    const { validatePassword, hashPassword, hashResetToken } = require('../utils/password');
    const validation = validatePassword(newPassword);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        message: 'Password does not meet requirements',
        errors: validation.errors
      });
    }

    // Hash token and find record
    const { PasswordResetToken } = require('../models');
    const hashedToken = hashResetToken(token);
    
    const resetRecord = await PasswordResetToken.findOne({
      where: {
        token: hashedToken,
        used: false,
        expiresAt: { [Op.gt]: new Date() }
      }
    });

    if (!resetRecord) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired reset token'
      });
    }

    // Find user
    const user = await User.findByPk(resetRecord.userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Update password
    const hashedPassword = await hashPassword(newPassword);
    user.password = hashedPassword;
    user.failedLoginAttempts = 0;
    user.lockedUntil = null;
    await user.save();

    // Mark token as used
    resetRecord.used = true;
    await resetRecord.save();

    logger.info(`Password reset successful for user: ${user.email}`);

    res.status(200).json({
      success: true,
      message: 'Password has been reset successfully'
    });
  } catch (error) {
    next(error);
  }
};

// Change password (authenticated)
exports.changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const userId = req.user.id;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Current password and new password are required'
      });
    }

    // Find user
    const user = await User.findByPk(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Check if user has password set
    if (!user.password) {
      // Allow setting password for OTP users
      const { validatePassword, hashPassword } = require('../utils/password');
      const validation = validatePassword(newPassword);
      if (!validation.isValid) {
        return res.status(400).json({
          success: false,
          message: 'Password does not meet requirements',
          errors: validation.errors
        });
      }

      const hashedPassword = await hashPassword(newPassword);
      user.password = hashedPassword;
      await user.save();

      logger.info(`Password set for OTP user: ${user.email}`);

      return res.status(200).json({
        success: true,
        message: 'Password has been set successfully'
      });
    }

    // Verify current password
    const { comparePassword, validatePassword, hashPassword } = require('../utils/password');
    const isMatch = await comparePassword(currentPassword, user.password);

    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Current password is incorrect'
      });
    }

    // Validate new password
    const validation = validatePassword(newPassword);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        message: 'Password does not meet requirements',
        errors: validation.errors
      });
    }

    // Update password
    const hashedPassword = await hashPassword(newPassword);
    user.password = hashedPassword;
    await user.save();

    logger.info(`Password changed for user: ${user.email}`);

    res.status(200).json({
      success: true,
      message: 'Password has been changed successfully'
    });
  } catch (error) {
    next(error);
  }
};

// Google OAuth - Initiate
exports.googleAuth = passport.authenticate('google', {
  scope: ['profile', 'email'],
  session: false
});

// Google OAuth - Callback
exports.googleCallback = (req, res, next) => {
  passport.authenticate('google', { session: false }, (err, user, info) => {
    if (err) {
      logger.error('Google OAuth error:', err);
      // Show error page instead of redirect
      return res.send(`
        <html>
          <head><title>Authentication Error</title></head>
          <body style="font-family: Arial; text-align: center; padding: 50px;">
            <h1>❌ Authentication Failed</h1>
            <p>There was an error signing in with Google.</p>
            <p style="color: #666;">You can close this window and try again.</p>
          </body>
        </html>
      `);
    }

    if (!user) {
      logger.warn('Google OAuth failed - no user');
      return res.send(`
        <html>
          <head><title>Authentication Error</title></head>
          <body style="font-family: Arial; text-align: center; padding: 50px;">
            <h1>❌ Authentication Failed</h1>
            <p>Could not retrieve user information from Google.</p>
            <p style="color: #666;">You can close this window and try again.</p>
          </body>
        </html>
      `);
    }

    try {
      // Generate JWT token
      const token = generateToken(user.id);
      
      logger.info(`Google OAuth successful for user: ${user.email}`);
      
      // Show success page with token that user can copy
      res.send(`
        <html>
          <head>
            <title>Sign In Successful</title>
            <meta name="viewport" content="width=device-width, initial-scale=1">
          </head>
          <body style="font-family: Arial; text-align: center; padding: 20px; background: #0B1220; color: white;">
            <div style="max-width: 500px; margin: 0 auto;">
              <h1 style="color: #10B981;">✅ Sign In Successful!</h1>
              <p style="margin: 20px 0;">Welcome, ${user.name || user.email}!</p>
              
              <div style="background: #1F2937; padding: 20px; border-radius: 10px; margin: 20px 0;">
                <p style="margin-bottom: 10px; color: #9CA3AF;">Your authentication token:</p>
                <input 
                  type="text" 
                  value="${token}" 
                  id="tokenInput"
                  readonly
                  style="width: 100%; padding: 10px; background: #374151; border: 1px solid #4B5563; border-radius: 5px; color: white; font-size: 12px;"
                />
                <button 
                  onclick="copyToken()"
                  style="margin-top: 10px; padding: 10px 20px; background: #10B981; color: white; border: none; border-radius: 5px; cursor: pointer; font-size: 16px;"
                >
                  📋 Copy Token
                </button>
                <p id="copyStatus" style="margin-top: 10px; color: #10B981; display: none;">✓ Copied!</p>
              </div>
              
              <div style="background: #1F2937; padding: 15px; border-radius: 10px; margin: 20px 0;">
                <p style="font-size: 14px; color: #9CA3AF; margin: 0;">
                  <strong>Next Steps:</strong><br/>
                  1. Copy the token above<br/>
                  2. Go back to the app<br/>
                  3. The app will automatically log you in
                </p>
              </div>
              
              <p style="color: #6B7280; font-size: 12px;">You can close this window now.</p>
            </div>
            
            <script>
              function copyToken() {
                const input = document.getElementById('tokenInput');
                input.select();
                document.execCommand('copy');
                document.getElementById('copyStatus').style.display = 'block';
                setTimeout(() => {
                  document.getElementById('copyStatus').style.display = 'none';
                }, 2000);
              }
              
              // Auto-copy on load
              window.onload = function() {
                copyToken();
              };
            </script>
          </body>
        </html>
      `);
    } catch (error) {
      logger.error('Error generating token after Google OAuth:', error);
      return res.send(`
        <html>
          <head><title>Authentication Error</title></head>
          <body style="font-family: Arial; text-align: center; padding: 50px;">
            <h1>❌ Token Generation Failed</h1>
            <p>Could not generate authentication token.</p>
            <p style="color: #666;">You can close this window and try again.</p>
          </body>
        </html>
      `);
    }
  })(req, res, next);
};
