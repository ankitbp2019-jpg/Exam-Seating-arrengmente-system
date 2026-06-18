import api from './axios';

export const getSchedules = async () => {
  try {
    const response = await api.get('/schedules');
    return response.data;
  } catch (error) {
    throw error.response?.data || error.message;
  }
};

export const createSchedule = async (scheduleData) => {
  try {
    const response = await api.post('/schedules', scheduleData);
    return response.data;
  } catch (error) {
    throw error.response?.data || error.message;
  }
};

export const generateScheduleBatch = async (params) => {
  try {
    const response = await api.post('/schedules/generate', params);
    return response.data;
  } catch (error) {
    throw error.response?.data || error.message;
  }
};

export const deleteSchedule = async (id) => {
  try {
    const response = await api.delete(`/schedules/${id}`);
    return response.data;
  } catch (error) {
    throw error.response?.data || error.message;
  }
};

export const getScheduleById = async (id) => {
  try {
    const response = await api.get(`/schedules/${id}`);
    return response.data;
  } catch (error) {
    throw error.response?.data || error.message;
  }
};

// Branch-based scheduling APIs
export const planBranchBasedSchedules = async (params) => {
  try {
    const response = await api.post('/schedules/plan', params);
    return response.data;
  } catch (error) {
    throw error.response?.data || error.message;
  }
};

export const checkScheduleCapacity = async (params) => {
  try {
    const response = await api.post('/schedules/check-capacity', params);
    return response.data;
  } catch (error) {
    throw error.response?.data || error.message;
  }
};

export const generateBranchBasedSchedules = async (params) => {
  try {
    const response = await api.post('/schedules/generate-branch-based', params);
    return response.data;
  } catch (error) {
    throw error.response?.data || error.message;
  }
};

export const getSchedulesByBranch = async (branchCode) => {
  try {
    const response = await api.get(`/schedules/by-branch/${branchCode}`);
    return response.data;
  } catch (error) {
    throw error.response?.data || error.message;
  }
};
