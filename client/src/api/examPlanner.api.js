import api from './axios';

// Subject API
export const getSubjects = async (params = {}) => {
  try {
    const response = await api.get('/subjects', { params });
    return response.data;
  } catch (error) {
    throw error.response?.data || error.message;
  }
};

export const createSubject = async (subjectData) => {
  try {
    const response = await api.post('/subjects', subjectData);
    return response.data;
  } catch (error) {
    throw error.response?.data || error.message;
  }
};

export const createSubjectsBatch = async (subjects) => {
  try {
    const response = await api.post('/subjects/batch', { subjects });
    return response.data;
  } catch (error) {
    throw error.response?.data || error.message;
  }
};

export const updateSubject = async (id, updates) => {
  try {
    const response = await api.put(`/subjects/${id}`, updates);
    return response.data;
  } catch (error) {
    throw error.response?.data || error.message;
  }
};

export const deleteSubject = async (id) => {
  try {
    const response = await api.delete(`/subjects/${id}`);
    return response.data;
  } catch (error) {
    throw error.response?.data || error.message;
  }
};

// Exam Plan API
export const getExamPlans = async (params = {}) => {
  try {
    const response = await api.get('/exam-plans', { params });
    return response.data;
  } catch (error) {
    throw error.response?.data || error.message;
  }
};

export const getExamPlan = async (id) => {
  try {
    const response = await api.get(`/exam-plans/${id}`);
    return response.data;
  } catch (error) {
    throw error.response?.data || error.message;
  }
};

export const createExamPlan = async (planData) => {
  try {
    const response = await api.post('/exam-plans', planData);
    return response.data;
  } catch (error) {
    throw error.response?.data || error.message;
  }
};

export const updateExamPlan = async (id, updates) => {
  try {
    const response = await api.put(`/exam-plans/${id}`, updates);
    return response.data;
  } catch (error) {
    throw error.response?.data || error.message;
  }
};

export const confirmExamPlan = async (id) => {
  try {
    const response = await api.post(`/exam-plans/${id}/confirm`);
    return response.data;
  } catch (error) {
    throw error.response?.data || error.message;
  }
};

export const generateSeatAssignments = async (id) => {
  try {
    const response = await api.post(`/exam-plans/${id}/generate-seats`);
    return response.data;
  } catch (error) {
    throw error.response?.data || error.message;
  }
};

export const getSeatAssignments = async (id, date) => {
  try {
    const response = await api.get(`/exam-plans/${id}/seats/${date}`);
    return response.data;
  } catch (error) {
    throw error.response?.data || error.message;
  }
};

export const deleteExamPlan = async (id) => {
  try {
    const response = await api.delete(`/exam-plans/${id}`);
    return response.data;
  } catch (error) {
    throw error.response?.data || error.message;
  }
};
