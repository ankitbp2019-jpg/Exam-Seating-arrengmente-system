import { createContext, useContext, useState, useEffect } from 'react';

const AuthContext = createContext(null);

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('token');
    const savedUser = localStorage.getItem('user');
    if (token && savedUser) {
      setUser(JSON.parse(savedUser));
    }
    setLoading(false);
  }, []);

  const login = async (identifier, password) => {
    console.log('Attempting login to:', `${API_URL}/auth/login`);
    try {
      const response = await fetch(`${API_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, password })
      });

      console.log('Login response status:', response.status);
      const data = await response.json();
      console.log('Login response data:', data);

      if (!data.success) {
        throw new Error(data.message || 'Login failed');
      }

      localStorage.setItem('token', data.data.token);
      localStorage.setItem('user', JSON.stringify(data.data.user));
      setUser(data.data.user);
      console.log('Login successful, user saved');
      return data.data;
    } catch (error) {
      console.error('Login error:', error);
      throw error;
    }
  };

  const register = async (name, email, username, password, role = 'admin') => {
    console.log('Attempting register to:', `${API_URL}/auth/register`);
    try {
      const response = await fetch(`${API_URL}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, username, password, role })
      });

      console.log('Register response status:', response.status);
      const data = await response.json();
      console.log('Register response data:', data);

      if (!data.success) {
        throw new Error(data.message || 'Registration failed');
      }

      localStorage.setItem('token', data.data.token);
      localStorage.setItem('user', JSON.stringify(data.data.user));
      setUser(data.data.user);
      console.log('Registration successful, user saved');
      return data.data;
    } catch (error) {
      console.error('Register error:', error);
      throw error;
    }
  };

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setUser(null);
  };

  const getAuthHeaders = () => {
    const token = localStorage.getItem('token');
    return token ? { Authorization: `Bearer ${token}` } : {};
  };

  const updateProfile = async (profileData) => {
    const response = await fetch(`${API_URL}/auth/profile`, {
      method: 'PUT',
      headers: { 
        'Content-Type': 'application/json',
        ...getAuthHeaders()
      },
      body: JSON.stringify(profileData)
    });

    const data = await response.json();
    if (!data.success) {
      throw new Error(data.message || 'Failed to update profile');
    }

    localStorage.setItem('user', JSON.stringify(data.data.user));
    setUser(data.data.user);
    return data.data;
  };

  const addRoom = async (roomData) => {
    const response = await fetch(`${API_URL}/auth/rooms`, {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
        ...getAuthHeaders()
      },
      body: JSON.stringify(roomData)
    });

    const data = await response.json();
    if (!data.success) {
      throw new Error(data.message || 'Failed to add room');
    }

    const updatedUser = { ...user, rooms: data.data.rooms };
    localStorage.setItem('user', JSON.stringify(updatedUser));
    setUser(updatedUser);
    return data.data;
  };

  const updateRoom = async (roomNumber, roomData) => {
    const response = await fetch(`${API_URL}/auth/rooms/${roomNumber}`, {
      method: 'PUT',
      headers: { 
        'Content-Type': 'application/json',
        ...getAuthHeaders()
      },
      body: JSON.stringify(roomData)
    });

    const data = await response.json();
    if (!data.success) {
      throw new Error(data.message || 'Failed to update room');
    }

    const updatedUser = { ...user, rooms: data.data.rooms };
    localStorage.setItem('user', JSON.stringify(updatedUser));
    setUser(updatedUser);
    return data.data;
  };

  const deleteRoom = async (roomNumber) => {
    const response = await fetch(`${API_URL}/auth/rooms/${roomNumber}`, {
      method: 'DELETE',
      headers: getAuthHeaders()
    });

    const data = await response.json();
    if (!data.success) {
      throw new Error(data.message || 'Failed to delete room');
    }

    const updatedUser = { ...user, rooms: data.data.rooms };
    localStorage.setItem('user', JSON.stringify(updatedUser));
    setUser(updatedUser);
    return data.data;
  };

  const value = {
    user,
    login,
    register,
    logout,
    getAuthHeaders,
    updateProfile,
    addRoom,
    updateRoom,
    deleteRoom,
    isAuthenticated: !!user,
    loading
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export default AuthContext;
