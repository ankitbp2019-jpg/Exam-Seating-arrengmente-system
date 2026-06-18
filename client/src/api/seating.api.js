import api from './axios';

export const generateSeating = async (seatingData) => {
  try {
    const response = await api.post('/seating/generate', seatingData);
    return response.data;
  } catch (error) {
    throw error.response?.data || error.message;
  }
};

export const getSeatingArrangements = async () => {
  try {
    const response = await api.get('/seating');
    return response.data;
  } catch (error) {
    throw error.response?.data || error.message;
  }
};

export const saveSeatingArrangement = async (arrangement) => {
  try {
    const response = await api.post('/seating/save', arrangement);
    return response.data;
  } catch (error) {
    throw error.response?.data || error.message;
  }
};
