import { logger } from '../utils/logger.js';
import pdfParse from 'pdf-parse';
import Tesseract from 'tesseract.js';
import * as XLSX from 'xlsx';
import { promisify } from 'util';
import fs from 'fs';
import Branch from '../models/Branch.js';

const readFile = promisify(fs.readFile);
const unlink = promisify(fs.unlink);

// Parse PDF file
const parsePDF = async (filePath) => {
  try {
    const dataBuffer = await readFile(filePath);
    const data = await pdfParse(dataBuffer);
    return data.text;
  } catch (error) {
    throw new Error('Failed to parse PDF: ' + error.message);
  }
};

// Parse Image using OCR
const parseImage = async (filePath) => {
  try {
    const { data: { text } } = await Tesseract.recognize(filePath, 'eng', {
      logger: m => console.log(m)
    });
    return text;
  } catch (error) {
    throw new Error('Failed to parse image: ' + error.message);
  }
};

// Parse Excel/CSV
const parseExcel = async (filePath, mimetype) => {
  try {
    const dataBuffer = await readFile(filePath);
    const workbook = XLSX.read(dataBuffer, { type: 'buffer' });
    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];
    const data = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });
    return data;
  } catch (error) {
    throw new Error('Failed to parse Excel: ' + error.message);
  }
};

const excelSerialToDateString = (value) => {
  if (value == null || value === '') return '';
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10);
  }

  const serial = Number(value);
  if (!Number.isNaN(serial)) {
    const excelEpoch = Date.UTC(1899, 11, 30);
    const utcTime = excelEpoch + Math.round(serial) * 24 * 60 * 60 * 1000;
    return new Date(utcTime).toISOString().slice(0, 10);
  }

  const trimmed = String(value).trim();
  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }

  const dateParts = trimmed.match(/(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})/);
  if (dateParts) {
    const [, p1, p2, p3] = dateParts;
    const year = p3.length === 2 ? `20${p3}` : p3;
    const month = p2.padStart(2, '0');
    const day = p1.padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  return trimmed;
};

const normalizeCellValue = (value) => String(value ?? '').trim();
const normalizeHeader = (header) => String(header ?? '')
  .toUpperCase()
  .replace(/\s+/g, ' ')
  .replace(/[^A-Z0-9 ]/g, '')
  .trim();

const findHeaderIndex = (headers, candidates) => {
  return headers.findIndex(header =>
    candidates.some(candidate => header.includes(candidate))
  );
};

const isBlankRow = (row) => {
  return !Array.isArray(row) || row.every(cell => String(cell ?? '').trim() === '');
};

// Normalize OCR text token for matching
const normalizeTextToken = (value) => String(value || '')
  .toUpperCase()
  .replace(/[^A-Z0-9]/g, '')
  .trim();

const normalizeBranchCode = (value) => {
  const token = normalizeTextToken(value);
  if (!token) return '';

  const synonymMap = {
    CSE: 'CS',
    ECE: 'EC',
    AI: 'AI',
    AIML: 'AI',
    'AIML': 'AI',
    'CSAI': 'CS',
    'CSEAI': 'CS',
    'CSEML': 'CS',
    'ECEIOT': 'EC',
    CIVIL: 'CE',
    'ETC': 'EC',
    'EE': 'EE',
    'ME': 'ME',
    'IT': 'IT',
    'CH': 'CH'
  };

  if (synonymMap[token]) return synonymMap[token];
  if (token.length === 2) return token;
  if (token.length > 2) {
    const prefix = token.substring(0, 2);
    if (Object.values(synonymMap).includes(prefix) || Object.keys(synonymMap).includes(prefix) || /^[A-Z]{2}$/.test(prefix)) {
      return prefix;
    }
  }

  return token;
};

const normalizeTimeSlot = (rawTime) => {
  if (!rawTime) return '';

  let time = String(rawTime)
    .replace(/[\u2013\u2014]/g, ' ')
    .replace(/\bMONDAY|TUESDAY|WEDNESDAY|THURSDAY|FRIDAY|SATURDAY|SUNDAY\b/gi, '')
    .replace(/[^0-9AaPpMm:\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();

  time = time.replace(/\b0+\s*AM\b/g, '10 AM');
  time = time.replace(/\b0+\s*PM\b/g, '02 PM');

  const rangeMatch = time.match(/(\d{1,2})(?::?(\d{2}))?\s*(AM|PM)?\s*(?:TO|-|–|—)\s*(\d{1,2})(?::?(\d{2}))?\s*(AM|PM)?/);
  if (rangeMatch) {
    const hours = rangeMatch[1].padStart(2, '0');
    const minutes = rangeMatch[2] || '00';
    const period = rangeMatch[3] || 'AM';
    return `${parseInt(hours, 10)}:${minutes} ${period}`;
  }

  const timeMatch = time.match(/^(\d{1,2})(?::(\d{2}))?\s*(AM|PM)?$/);
  if (timeMatch) {
    let hour = parseInt(timeMatch[1], 10);
    let minute = timeMatch[2] || '00';
    let period = timeMatch[3];

    if (!period) {
      if (hour === 0) {
        hour = 10;
        period = 'AM';
      } else if (hour >= 13) {
        period = 'PM';
        hour = hour - 12;
      } else {
        period = hour >= 6 ? 'PM' : 'AM';
      }
    }

    if (hour === 0) hour = 10;
    if (hour > 12) hour = hour - 12;

    return `${hour}:${minute.padStart(2, '0')} ${period}`;
  }

  return rawTime.trim();
};

const buildBranchLookup = async () => {
  const branches = await Branch.find().lean().catch(() => []);
  const lookup = new Map();

  const addBranch = (token, code) => {
    const normalized = normalizeTextToken(token);
    if (normalized) lookup.set(normalized, code);
  };

  branches.forEach(branch => {
    addBranch(branch.code, branch.code);
    addBranch(branch.name, branch.code);
    addBranch(branch.code + branch.name, branch.code);
  });

  const synonymTokens = {
    CSE: 'CS',
    ECE: 'EC',
    AIML: 'AI',
    AI: 'AI',
    CIVIL: 'CE',
    ETC: 'EC'
  };
  Object.entries(synonymTokens).forEach(([token, code]) => addBranch(token, code));

  return lookup;
};

const findBranchCodeInLine = (line, lookup) => {
  const normalizedLine = String(line || '').toUpperCase().replace(/[^A-Z0-9\s]/g, ' ');
  const tokens = normalizedLine.split(/\s+/).filter(Boolean);

  for (const token of tokens) {
    const candidate = normalizeTextToken(token);
    if (!candidate) continue;
    if (lookup.has(candidate)) return lookup.get(candidate);
    if (candidate.length >= 3 && lookup.has(candidate.substring(0, 2))) {
      return lookup.get(candidate.substring(0, 2));
    }
  }

  const subjectCodeMatch = normalizedLine.match(/([A-Z]{2,3})\s*\d{3}/);
  if (subjectCodeMatch) {
    const prefix = normalizeTextToken(subjectCodeMatch[1]);
    if (lookup.has(prefix)) return lookup.get(prefix);
  }

  return '';
};

// Extract exam schedule from text content
const extractScheduleFromText = async (text, examType) => {
  const entries = [];
  const lines = text.split('\n').filter(line => line.trim());

  const datePatterns = [
    /(\d{1,2})[.-](\d{1,2})[.-](\d{2,4})/gi,
    /(\d{1,2})\s+(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{4})/gi,
    /(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)/gi
  ];

  const timePatterns = [
    /(\d{1,2}):(\d{2})\s*(AM|PM)?/gi,
    /(\d{1,2})\s*(AM|PM)/gi,
    /(\d{1,2})(?::(\d{2}))?\s*(AM|PM)?\s*(?:to|-|–|—)\s*(\d{1,2})(?::(\d{2}))?\s*(AM|PM)?/gi
  ];

  const branchLookup = await buildBranchLookup();
  let currentDate = '';
  let currentTime = '';

  lines.forEach((line) => {
    const cleaned = line.trim();
    if (!cleaned) return;

    datePatterns.forEach(pattern => {
      const matches = cleaned.match(pattern);
      if (matches && matches.length) {
        currentDate = matches[0].trim();
      }
    });

    timePatterns.forEach(pattern => {
      const matches = cleaned.match(pattern);
      if (matches && matches.length) {
        const normalized = normalizeTimeSlot(matches[0]);
        if (normalized) currentTime = normalized;
      }
    });

    const branchCode = findBranchCodeInLine(cleaned, branchLookup);
    const subjectCodeMatch = cleaned.match(/([A-Z]{2,3})\s*\d{3}/i);
    const subjectCode = subjectCodeMatch ? subjectCodeMatch[0].replace(/\s+/g, '') : '';
    const subjectName = cleaned
      .replace(subjectCodeMatch ? subjectCodeMatch[0] : '', '')
      .replace(new RegExp(branchCode, 'gi'), '')
      .replace(/\b(AM|PM|MONDAY|TUESDAY|WEDNESDAY|THURSDAY|FRIDAY|SATURDAY|SUNDAY)\b/gi, '')
      .replace(/\s+/g, ' ')
      .trim();

    if (branchCode && currentDate && currentTime) {
      entries.push({
        date: currentDate,
        time: normalizeTimeSlot(currentTime),
        branchCode,
        subjectCode,
        subjectName: subjectName.substring(0, 100),
        rawLine: line
      });
    }
  });

  return entries;
};

// Extract schedule from Excel data
const extractScheduleFromExcel = (data, examType) => {
  const entries = [];
  if (!Array.isArray(data) || data.length === 0) return entries;

  const headerRowIndex = data.findIndex(row =>
    Array.isArray(row) && row.some(cell => /DATE|TIME|BRANCH|SUBJECT/i.test(String(cell)))
  );
  if (headerRowIndex < 0) return entries;

  const headers = (data[headerRowIndex] || []).map(normalizeHeader);
  const dateCol = findHeaderIndex(headers, ['DATE', 'DAY', 'EXAM DATE', 'EXAMDATE']);
  const timeCol = findHeaderIndex(headers, ['TIME', 'SESSION', 'SLOT', 'SHIFT']);
  const branchCol = findHeaderIndex(headers, ['BRANCH', 'DEPARTMENT', 'DEPT', 'COURSE']);
  const subjectCol = findHeaderIndex(headers, ['SUBJECT NAME', 'SUBJECT', 'PAPER', 'EXAM']);
  const subjectCodeCol = findHeaderIndex(headers, ['SUBJECT CODE', 'CODE', 'SUBJECTCODE', 'SUB CODE']);

  let pending = null;
  let carry = { date: '', time: '', branch: '' };

  const flushPending = () => {
    if (pending && pending.date && pending.time && pending.branch && pending.subject) {
      entries.push({
        date: pending.date,
        time: pending.time,
        branch: pending.branch,
        subject: pending.subject.trim(),
        subjectCode: pending.subjectCode.trim()
      });
    }
    pending = null;
  };

  for (let rowIndex = headerRowIndex + 1; rowIndex < data.length; rowIndex += 1) {
    const row = data[rowIndex];
    if (isBlankRow(row)) continue;

    const rawDate = dateCol >= 0 ? row[dateCol] : '';
    const rawTime = timeCol >= 0 ? row[timeCol] : '';
    const rawBranch = branchCol >= 0 ? row[branchCol] : '';
    const rawSubject = subjectCol >= 0 ? row[subjectCol] : '';
    const rawSubjectCode = subjectCodeCol >= 0 ? row[subjectCodeCol] : '';

    const dateValue = excelSerialToDateString(rawDate) || normalizeCellValue(rawDate);
    const timeValue = normalizeCellValue(rawTime);
    const branchValue = normalizeCellValue(rawBranch);
    const subjectValue = normalizeCellValue(rawSubject);
    const subjectCodeValue = normalizeCellValue(rawSubjectCode);

    const hasRowHeader = Boolean(dateValue || timeValue || branchValue || subjectCodeValue);
    const hasSubjectOnly = !dateValue && !timeValue && !branchValue && subjectValue;

    if (dateValue) carry.date = dateValue;
    if (timeValue) carry.time = timeValue;
    if (branchValue) carry.branch = branchValue;

    if (!pending && (hasRowHeader || hasSubjectOnly)) {
      pending = {
        date: carry.date,
        time: carry.time,
        branch: carry.branch,
        subject: subjectValue || '',
        subjectCode: subjectCodeValue || ''
      };
      continue;
    }

    if (hasRowHeader && (subjectValue || subjectCodeValue)) {
      if (pending) {
        flushPending();
      }
      pending = {
        date: carry.date,
        time: carry.time,
        branch: carry.branch,
        subject: subjectValue || '',
        subjectCode: subjectCodeValue || ''
      };
      continue;
    }

    if (hasSubjectOnly && pending) {
      if (subjectValue) {
        pending.subject = pending.subject
          ? `${pending.subject} ${subjectValue}`
          : subjectValue;
      }
      if (subjectCodeValue) {
        pending.subjectCode = pending.subjectCode
          ? `${pending.subjectCode} ${subjectCodeValue}`
          : subjectCodeValue;
      }
      continue;
    }

    if (!hasSubjectOnly && pending) {
      flushPending();
      pending = {
        date: carry.date,
        time: carry.time,
        branch: carry.branch,
        subject: subjectValue || '',
        subjectCode: subjectCodeValue || ''
      };
      continue;
    }
  }

  flushPending();

  return entries.map(entry => ({
    date: entry.date,
    time: entry.time,
    branch: entry.branch,
    subject: entry.subject,
    subjectCode: entry.subjectCode
  }));
};

// Main upload handler
export const uploadTimetable = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No file uploaded'
      });
    }

    const { examType } = req.body;
    const filePath = req.file.path;
    const mimetype = req.file.mimetype;

    let parsedContent;
    let entries = [];

    // Parse based on file type
    if (mimetype === 'application/pdf') {
      parsedContent = await parsePDF(filePath);
      entries = await extractScheduleFromText(parsedContent, examType);
    } else if (mimetype.startsWith('image/')) {
      parsedContent = await parseImage(filePath);
      entries = await extractScheduleFromText(parsedContent, examType);
    } else if (mimetype.includes('excel') || mimetype.includes('sheet') || mimetype === 'text/csv') {
      const excelData = await parseExcel(filePath, mimetype);
      entries = extractScheduleFromExcel(excelData, examType);
      parsedContent = JSON.stringify(excelData);
    } else {
      await unlink(filePath);
      return res.status(400).json({
        success: false,
        message: 'Unsupported file type'
      });
    }

    // Clean up uploaded file
    await unlink(filePath);

    // Remove duplicates and validate
    const uniqueEntries = entries.filter((entry, index, self) =>
      index === self.findIndex(e => 
        e.date === entry.date && 
        e.branchCode === entry.branchCode &&
        e.subjectName === entry.subjectName
      )
    );

    logger.info(`Timetable parsed: ${uniqueEntries.length} entries from ${req.file.originalname}`);

    res.status(200).json({
      success: true,
      message: `Timetable parsed successfully. Found ${uniqueEntries.length} exam entries.`,
      data: {
        filename: req.file.originalname,
        examType,
        entries: uniqueEntries,
        totalEntries: uniqueEntries.length,
        parsedAt: new Date()
      }
    });

  } catch (error) {
    logger.error('Timetable upload error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to parse timetable',
      error: error.message
    });
  }
};

// Save timetable to database
export const saveTimetable = async (req, res) => {
  try {
    const { name, examType, entries, academicYear } = req.body;
    const userId = req.user.id;

    // Here you would typically save to a Timetable model
    // For now, we'll return the data structure
    const timetableData = {
      name,
      examType,
      academicYear,
      entries,
      userId,
      createdAt: new Date(),
      status: 'active'
    };

    logger.info(`Timetable saved: ${name} for user ${userId}`);

    res.status(201).json({
      success: true,
      message: 'Timetable saved successfully',
      data: timetableData
    });

  } catch (error) {
    logger.error('Save timetable error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to save timetable',
      error: error.message
    });
  }
};

// Get all timetables for user
export const getTimetables = async (req, res) => {
  try {
    const userId = req.user.id;
    
    // Return mock data for now - in production, query from database
    res.status(200).json({
      success: true,
      data: {
        timetables: []
      }
    });

  } catch (error) {
    logger.error('Get timetables error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get timetables'
    });
  }
};

export default {
  uploadTimetable,
  saveTimetable,
  getTimetables
};
