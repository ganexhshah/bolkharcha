const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const { User } = require('../models');
const logger = require('../utils/logger');

// Configure Google Strategy
passport.use(new GoogleStrategy({
    clientID: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    callbackURL: process.env.GOOGLE_CALLBACK_URL || 'http://localhost:3000/api/v1/auth/google/callback',
    // Allow callback from both localhost and IP address
    proxy: true
  },
  async (accessToken, refreshToken, profile, done) => {
    try {
      logger.info('Google OAuth callback', { profileId: profile.id });

      // Extract user info from Google profile
      const email = profile.emails && profile.emails[0] ? profile.emails[0].value : null;
      const name = profile.displayName || profile.name?.givenName || 'User';
      const googleId = profile.id;
      const photo = profile.photos && profile.photos[0] ? profile.photos[0].value : null;

      if (!email) {
        return done(new Error('No email found in Google profile'), null);
      }

      // Find or create user
      let user = await User.findOne({ where: { email } });

      if (user) {
        // Update existing user with Google info
        user.googleId = googleId;
        user.isVerified = true;
        user.emailVerified = true;
        user.lastLoginAt = new Date();
        if (!user.name) user.name = name;
        await user.save();
        
        logger.info('Existing user logged in with Google', { userId: user.id });
      } else {
        // Create new user
        user = await User.create({
          email,
          name,
          googleId,
          isVerified: true,
          emailVerified: true,
          lastLoginAt: new Date()
        });
        
        logger.info('New user created with Google', { userId: user.id });
      }

      return done(null, user);
    } catch (error) {
      logger.error('Google OAuth error', { error: error.message });
      return done(error, null);
    }
  }
));

// Serialize user for session
passport.serializeUser((user, done) => {
  done(null, user.id);
});

// Deserialize user from session
passport.deserializeUser(async (id, done) => {
  try {
    const user = await User.findByPk(id);
    done(null, user);
  } catch (error) {
    done(error, null);
  }
});

module.exports = passport;
