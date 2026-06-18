/**
 * Utility functions for RGPV subject lookups
 */

import { RGPV_SUBJECTS, BRANCH_NAMES } from '../data/rgpvSubjects';

/**
 * Get all subjects for a specific branch
 * @param {string} branchCode - Branch code (CS, EC, EX, ME, CE)
 * @returns {Object} - Object with subject codes as keys and names as values
 */
export const getSubjectsByBranch = (branchCode) => {
  if (!branchCode) return {};
  
  const branchSubjects = RGPV_SUBJECTS[branchCode] || {};
  // Merge with common subjects
  return {
    ...RGPV_SUBJECTS.COMMON,
    ...branchSubjects,
  };
};

/**
 * Get the subject name for a given subject code and branch
 * @param {string} subjectCode - Subject code (e.g., 'CS-302')
 * @param {string} branchCode - Branch code (CS, EC, EX, ME, CE)
 * @returns {string|null} - Subject name or null if not found
 */
export const getSubjectName = (subjectCode, branchCode) => {
  if (!subjectCode || !branchCode) return null;
  
  const subjects = getSubjectsByBranch(branchCode);
  return subjects[subjectCode.toUpperCase()] || null;
};

/**
 * Get all subject codes for a branch formatted as array for dropdown
 * @param {string} branchCode - Branch code (CS, EC, EX, ME, CE)
 * @returns {Array} - Array of objects with format { code: 'CS-302', name: 'Discrete Structure', display: 'CS-302 - Discrete Structure' }
 */
export const getSubjectCodesForDropdown = (branchCode) => {
  if (!branchCode) return [];
  
  const subjects = getSubjectsByBranch(branchCode);
  
  return Object.entries(subjects)
    .map(([code, name]) => ({
      code: code.toUpperCase(),
      name: name,
      display: `${code.toUpperCase()} - ${name}`,
    }))
    .sort((a, b) => a.code.localeCompare(b.code));
};

/**
 * Check if a subject code exists for a given branch
 * @param {string} subjectCode - Subject code (e.g., 'CS-302')
 * @param {string} branchCode - Branch code (CS, EC, EX, ME, CE)
 * @returns {boolean} - True if subject exists, false otherwise
 */
export const isValidSubjectCode = (subjectCode, branchCode) => {
  if (!subjectCode || !branchCode) return false;
  
  const subjects = getSubjectsByBranch(branchCode);
  return subjectCode.toUpperCase() in subjects;
};

/**
 * Get all available branches
 * @returns {Array} - Array of objects with format { code: 'CS', name: 'Computer Science Engineering' }
 */
export const getAllBranches = () => {
  return Object.entries(BRANCH_NAMES).map(([code, name]) => ({
    code,
    name,
  }));
};

/**
 * Get branch full name from branch code
 * @param {string} branchCode - Branch code (CS, EC, EX, ME, CE)
 * @returns {string|null} - Branch full name or null if not found
 */
export const getBranchName = (branchCode) => {
  return BRANCH_NAMES[branchCode] || null;
};

export default {
  getSubjectsByBranch,
  getSubjectName,
  getSubjectCodesForDropdown,
  isValidSubjectCode,
  getAllBranches,
  getBranchName,
};
