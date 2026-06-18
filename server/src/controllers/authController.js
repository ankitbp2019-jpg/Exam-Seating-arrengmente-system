import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';
import { config } from '../config/index.js';
import { logger } from '../utils/logger.js';

const generateToken = (userId) => {
  return jwt.sign({ id: userId }, config.jwtSecret, {
    expiresIn: config.jwtExpiry
  });
};

export const register = async (req, res) => {
  try {
    const { name, email, username, password, role } = req.body;

    // Validation
    if (!name || !email || !username || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide all required fields: name, email, username, password'
      });
    }

    const existingUser = await User.findOne({
      $or: [{ email: email.toLowerCase() }, { username: username.toLowerCase() }]
    });

    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: existingUser.email === email.toLowerCase()
          ? 'Email already registered'
          : 'Username already taken'
      });
    }

    const user = await User.create({
      name,
      email: email.toLowerCase(),
      username: username.toLowerCase(),
      password,
      role: role === 'user' ? 'user' : 'admin'
    });

    const token = generateToken(user._id);

    logger.info(`✅ New ${user.role} registered: ${username}`);

    res.status(201).json({
      success: true,
      message: 'Registration successful',
      data: {
        token,
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          username: user.username,
          role: user.role
        }
      }
    });
  } catch (error) {
    logger.error('❌ Registration error:', error.message);
    console.error('FULL REGISTRATION ERROR:', error);
    res.status(500).json({
      success: false,
      message: 'Registration failed',
      error: error.message,
      details: process.env.NODE_ENV === 'development' ? error.stack : undefined
    });
  }
};

export const login = async (req, res) => {
  try {
    const { identifier, password } = req.body;

    // Validation
    if (!identifier || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide email/username and password'
      });
    }

    const user = await User.findOne({
      $or: [
        { email: identifier.toLowerCase() },
        { username: identifier.toLowerCase() }
      ]
    }).select('+password');

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      });
    }

    const isPasswordValid = await user.comparePassword(password);

    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      });
    }

    const token = generateToken(user._id);

    logger.info(`✅ User logged in: ${user.username}`);

    res.status(200).json({
      success: true,
      message: 'Login successful',
      data: {
        token,
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          username: user.username,
          role: user.role
        }
      }
    });
  } catch (error) {
    logger.error('❌ Login error:', error.message);
    console.error('FULL LOGIN ERROR:', error);
    res.status(500).json({
      success: false,
      message: 'Login failed',
      error: error.message,
      details: process.env.NODE_ENV === 'development' ? error.stack : undefined
    });
  }
};

export const getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.status(200).json({
      success: true,
      data: {
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          username: user.username,
          role: user.role,
          department: user.department,
          campus: user.campus,
          rooms: user.rooms
        }
      }
    });
  } catch (error) {
    logger.error('Get user error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get user',
      error: error.message
    });
  }
};

export const updateProfile = async (req, res) => {
  try {
    const { name, department, campus } = req.body;
    const user = await User.findByIdAndUpdate(
      req.user.id,
      { name, department, campus },
      { new: true, runValidators: true }
    );

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.status(200).json({
      success: true,
      message: 'Profile updated successfully',
      data: {
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          username: user.username,
          role: user.role,
          department: user.department,
          campus: user.campus,
          rooms: user.rooms
        }
      }
    });
  } catch (error) {
    logger.error('Update profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update profile',
      error: error.message
    });
  }
};

export const addRoom = async (req, res) => {
  try {
    const { roomNumber, capacity } = req.body;
    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    const roomExists = user.rooms.find(r => r.roomNumber === roomNumber);
    if (roomExists) {
      return res.status(400).json({
        success: false,
        message: 'Room already exists'
      });
    }

    user.rooms.push({ roomNumber, capacity, isAvailable: true });
    await user.save();

    res.status(201).json({
      success: true,
      message: 'Room added successfully',
      data: { rooms: user.rooms }
    });
  } catch (error) {
    logger.error('Add room error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to add room',
      error: error.message
    });
  }
};

export const updateRoom = async (req, res) => {
  try {
    const { roomNumber } = req.params;
    const { capacity, isAvailable } = req.body;
    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    const room = user.rooms.find(r => r.roomNumber === roomNumber);
    if (!room) {
      return res.status(404).json({
        success: false,
        message: 'Room not found'
      });
    }

    if (capacity !== undefined) room.capacity = capacity;
    if (isAvailable !== undefined) room.isAvailable = isAvailable;
    await user.save();

    res.status(200).json({
      success: true,
      message: 'Room updated successfully',
      data: { rooms: user.rooms }
    });
  } catch (error) {
    logger.error('Update room error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update room',
      error: error.message
    });
  }
};

export const deleteRoom = async (req, res) => {
  try {
    const { roomNumber } = req.params;
    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    user.rooms = user.rooms.filter(r => r.roomNumber !== roomNumber);
    await user.save();

    res.status(200).json({
      success: true,
      message: 'Room deleted successfully',
      data: { rooms: user.rooms }
    });
  } catch (error) {
    logger.error('Delete room error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete room',
      error: error.message
    });
  }
};

export default { register, login, getMe, updateProfile, addRoom, updateRoom, deleteRoom };
