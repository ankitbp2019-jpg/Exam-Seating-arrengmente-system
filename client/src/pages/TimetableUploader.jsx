import { useState, useEffect } from 'react';
import { useToast } from '../components/Toast';
import './TimetableUploader.css';

const TimetableUploader = ({ onTimetableParsed, students, branches }) => {
  const { addToast } = useToast();
  const [file, setFile] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const [parsedTimetable, setParsedTimetable] = useState(null);
  const [examType, setExamType] = useState('MID_SEMESTER');
  const [autoDetectedColumns, setAutoDetectedColumns] = useState(null);
  const [branchMatchStatus, setBranchMatchStatus] = useState(null);

  const validBranchCodes = ['CS', 'EC', 'ME', 'CE', 'AI', 'EE', 'IT', 'CH'];
  const validTimeSlots = ['09:00 AM', '10:00 AM', '11:00 AM', '12:00 PM', '01:00 PM', '02:00 PM', '03:00 PM', '04:00 PM'];

  const normalizeBranchCode = (raw) => {
    if (!raw) return '';
    const token = String(raw).toUpperCase().replace(/[^A-Z]/g, '');
    if (!token) return '';

    const synonyms = {
      CSE: 'CS',
      ECE: 'EC',
      CS: 'CS',
      EC: 'EC',
      ME: 'ME',
      CE: 'CE',
      AI: 'AI',
      AIML: 'AI',
      EE: 'EE',
      IT: 'IT',
      CH: 'CH',
      ETC: 'EC',
      CIVIL: 'CE'
    };

    if (synonyms[token]) return synonyms[token];
    if (validBranchCodes.includes(token)) return token;
    if (token.length > 2) {
      const prefix = token.substring(0, 2);
      if (validBranchCodes.includes(prefix)) return prefix;
    }
    return '';
  };

  const normalizeTimeSlot = (rawTime) => {
    if (!rawTime) return '';
    let value = String(rawTime).toUpperCase().trim();
    value = value.replace(/[  ]/g, ' ').replace(/[^0-9APM:\s]/g, ' ').replace(/\s+/g, ' ').trim();
    value = value.replace(/\b0+\s*AM\b/g, '10 AM').replace(/\b0+\s*PM\b/g, '02 PM');

    const rangeMatch = value.match(/(\d{1,2})(?::(\d{2}))?\s*(AM|PM)?\s*(?:TO|-|–|—)\s*(\d{1,2})(?::(\d{2}))?\s*(AM|PM)?/i);
    if (rangeMatch) {
      const hour = parseInt(rangeMatch[1], 10);
      const minute = rangeMatch[2] || '00';
      const period = rangeMatch[3] || 'AM';
      return `${hour}:${minute.padStart(2, '0')} ${period}`;
    }

    const match = value.match(/^(\d{1,2})(?::(\d{2}))?\s*(AM|PM)?$/i);
    if (match) {
      let hour = parseInt(match[1], 10);
      const minute = match[2] || '00';
      let period = match[3] || '';

      if (!period) {
        period = hour >= 12 ? 'PM' : 'AM';
      }
      if (hour === 0) hour = 10;
      if (hour > 12) hour -= 12;
      return `${hour}:${minute.padStart(2, '0')} ${period}`;
    }

    return rawTime;
  };

  const getScheduleEntries = () => parsedTimetable?.matchedSchedule || parsedTimetable?.entries || [];

  const normalizeStudentRecord = (student) => {
    const branchCode = normalizeBranchCode(student.branch || student.branchCode || '');
    const rawCount = student.studentCount || student.totalStudents || 0;
    const rollRangeCount = Array.isArray(student.rollRanges)
      ? student.rollRanges.reduce((sum, range) => sum + (parseInt(range.count, 10) || 0), 0)
      : 0;
    return {
      branch: branchCode,
      studentCount: Math.max(0, parseInt(rawCount, 10) || rollRangeCount)
    };
  };

  const getBranchStudentSource = () => {
    const source = students && students.length > 0 ? students : uploadedStudents;
    if (source && source.length > 0) {
      return source.map(normalizeStudentRecord);
    }
    if (branches && branches.length > 0) {
      return branches.map(branch => normalizeStudentRecord({
        branch: branch.branchCode || branch.branch || '',
        totalStudents: branch.totalStudents ||
          (Array.isArray(branch.rollRanges)
            ? branch.rollRanges.reduce((sum, range) => sum + (parseInt(range.count, 10) || 0), 0)
            : 0),
        rollRanges: branch.rollRanges
      }));
    }
    return [];
  };

  const getMatchedBranchCount = () => {
    const schedule = getScheduleEntries();
    const mappedBranches = new Set();
    schedule.forEach(entry => {
      if (entry.scheduled) {
        const branch = normalizeBranchCode(entry.branchCode);
        if (branch) mappedBranches.add(branch);
      }
    });
    return mappedBranches.size;
  };

  const getTotalStudents = () => {
    const schedule = getScheduleEntries();
    return schedule.reduce((sum, entry) => sum + (parseInt(entry.totalStudents, 10) || 0), 0);
  };

  const getBranchStudentCount = (branchCode) => {
    const normalized = normalizeBranchCode(branchCode);
    const sourceStudents = getBranchStudentSource();
    if (!normalized || !sourceStudents || sourceStudents.length === 0) return 0;
    return sourceStudents.reduce((sum, student) => {
      const studentBranch = normalizeBranchCode(student.branch || student.branchCode || '');
      return studentBranch === normalized ? sum + (parseInt(student.studentCount, 10) || 0) : sum;
    }, 0);
  };

  const updateScheduleRow = (index, updates) => {
    const getStudentsForBranch = (branchCode) => {
      const normalized = normalizeBranchCode(branchCode);
      if (!normalized) return [];
      const source = getBranchStudentSource();
      return (source || []).filter(s => normalizeBranchCode(s.branch || s.branchCode || '') === normalized);
    };

    const recomputeSummary = (scheduleArray) => {
      const matchedEntries = (scheduleArray || []).filter(e => e.scheduled).length;
      const matchedBranches = new Set(
        (scheduleArray || [])
          .filter(e => e.scheduled)
          .map(e => normalizeBranchCode(e.branchCode))
          .filter(Boolean)
      ).size;
      const totalStudents = (scheduleArray || []).reduce((sum, row) => sum + (parseInt(row.totalStudents, 10) || 0), 0);
      return { matchedEntries, matchedBranches, totalStudents };
    };

    const schedule = getScheduleEntries();
    const nextSchedule = schedule.map((entry, idx) => {
      if (idx !== index) return entry;
      const updated = { ...entry, ...updates };

      if (updates.branchCode !== undefined) {
        updated.branchCode = normalizeBranchCode(updates.branchCode);
        // update students & totalStudents based on branch lookup
        const branchStudents = getStudentsForBranch(updated.branchCode);
        updated.students = branchStudents;
        updated.totalStudents = branchStudents.length || parseInt(updated.totalStudents, 10) || 0;
      }

      if (updates.time !== undefined) {
        updated.time = normalizeTimeSlot(updates.time);
      }

      // Re-evaluate scheduled flag for this row
      updated.scheduled = Boolean(
        (updated.branchCode && getBranchStudentCount(updated.branchCode) > 0) ||
        (parseInt(updated.totalStudents, 10) > 0)
      );

      // Clear warning if scheduled now
      if (updated.scheduled) {
        delete updated.warning;
      } else {
        updated.warning = updated.warning || `No students found for branch ${updated.branchCode || ''}`;
      }

      return updated;
    });

    // Recompute summary counts and store them
    const summary = recomputeSummary(nextSchedule);

    setParsedTimetable(prev => ({
      ...prev,
      matchedSchedule: nextSchedule,
      summary: {
        ...(prev && prev.summary ? prev.summary : {}),
        totalEntries: (nextSchedule || []).length,
        matchedEntries: summary.matchedEntries,
        matchedBranches: summary.matchedBranches,
        totalStudents: summary.totalStudents
      }
    }));
  };

  const shouldDisableConfirm = () => {
    const matchedBranches = getMatchedBranchCount();
    const totalStudents = getTotalStudents();
    return matchedBranches === 0 || totalStudents === 0;
  };

  const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';
  const [uploadedStudents, setUploadedStudents] = useState([]);

  const fetchUploadedStudents = async () => {
    try {
      const response = await fetch(`${API_URL}/students`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });
      const data = await response.json();
      if (data.success) {
        setUploadedStudents(data.data.students || []);
      }
    } catch (error) {
      console.error('Failed to load uploaded students:', error);
    }
  };

  useEffect(() => {
    fetchUploadedStudents();
  }, []);

  const allowedTypes = [
    'application/pdf',
    'image/jpeg',
    'image/png',
    'image/jpg',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-excel',
    'text/csv'
  ];

  const examTypeOptions = [
    { value: 'MID_SEMESTER', label: 'Mid Semester Exam' },
    { value: 'END_SEMESTER', label: 'End Semester Exam' },
    { value: 'RGPV', label: 'RGPV Exam' },
    { value: 'DAVV', label: 'DAVV Exam' },
    { value: 'MCU', label: 'MCU Exam' }
  ];

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    if (!selectedFile) return;

    if (!allowedTypes.includes(selectedFile.type)) {
      addToast('Please upload PDF, Image (JPG/PNG), or Excel files only', 'error');
      return;
    }

    if (selectedFile.size > 10 * 1024 * 1024) {
      addToast('File size must be less than 10MB', 'error');
      return;
    }

    setFile(selectedFile);
    addToast(`Selected: ${selectedFile.name}`, 'success');
  };

  const handleUpload = async () => {
    if (!file) {
      addToast('Please select a timetable file first', 'error');
      return;
    }

    setIsUploading(true);

    const formData = new FormData();
    formData.append('file', file);
    formData.append('examType', examType);

    try {
      const response = await fetch(`${API_URL}/timetables/upload`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: formData
      });

      const data = await response.json();

      if (!data.success) {
        throw new Error(data.message || 'Failed to parse timetable');
      }

      setParsedTimetable(data.data);
      addToast('Timetable parsed successfully!', 'success');

      const effectiveStudents = (students && students.length) ? students : uploadedStudents;
      if (effectiveStudents && effectiveStudents.length > 0) {
        matchStudentsToTimetable(data.data, effectiveStudents);
      }

    } catch (error) {
      addToast(error.message, 'error');
    } finally {
      setIsUploading(false);
    }
  };

  const matchStudentsToTimetable = (timetable, studentList) => {
    const studentsByBranch = {};
    (studentList || []).forEach(student => {
      const branch = normalizeBranchCode(student.branch || student.branchCode || '');
      if (!branch) return;
      studentsByBranch[branch] = studentsByBranch[branch] || [];
      studentsByBranch[branch].push(student);
    });

    const matchedSchedule = timetable.entries.map(entry => {
      const normalizedBranch = normalizeBranchCode(entry.branchCode || entry.rawBranch || '');
      const scheduled = Boolean(studentsByBranch[normalizedBranch] && studentsByBranch[normalizedBranch].length);
      const branchStudents = scheduled ? studentsByBranch[normalizedBranch] : [];

      return {
        ...entry,
        branchCode: normalizedBranch || entry.branchCode,
        time: normalizeTimeSlot(entry.time),
        totalStudents: scheduled ? branchStudents.length : (entry.totalStudents || 0),
        students: branchStudents,
        scheduled,
        warning: scheduled ? undefined : `No students found for branch ${normalizedBranch || entry.branchCode}`
      };
    });

    const matchedEntries = matchedSchedule.filter(s => s.scheduled).length;
    const totalStudents = matchedSchedule.reduce((sum, row) => sum + (parseInt(row.totalStudents, 10) || 0), 0);
    const matchedBranches = new Set(
      matchedSchedule
        .filter(s => s.scheduled)
        .map(s => normalizeBranchCode(s.branchCode))
        .filter(Boolean)
    ).size;

    // Auto-detect columns from first entry
    const firstEntry = matchedSchedule[0];
    const detectedColumns = firstEntry ? {
      dateColumn: firstEntry.date ? 'Detected' : 'Not Found',
      timeColumn: firstEntry.time ? 'Detected' : 'Not Found',
      branchColumn: firstEntry.branchCode ? 'Detected' : 'Not Found',
      subjectColumn: firstEntry.subjectName ? 'Detected' : 'Not Found',
      subjectCodeColumn: firstEntry.subjectCode ? 'Detected' : 'Not Found'
    } : null;

    setAutoDetectedColumns(detectedColumns);

    // Calculate branch match status
    const uploadedBranches = new Set();
    (studentList || []).forEach(student => {
      const branch = normalizeBranchCode(student.branch || student.branchCode || '');
      if (branch) uploadedBranches.add(branch);
    });

    const timetableBranches = new Set(
      matchedSchedule
        .map(s => normalizeBranchCode(s.branchCode))
        .filter(Boolean)
    );

    const matchedBranchCodes = [...uploadedBranches].filter(b => timetableBranches.has(b));
    const unmatchedUploaded = [...uploadedBranches].filter(b => !timetableBranches.has(b));
    const unmatchedTimetable = [...timetableBranches].filter(b => !uploadedBranches.has(b));

    setBranchMatchStatus({
      uploadedBranches: Array.from(uploadedBranches).sort(),
      timetableBranches: Array.from(timetableBranches).sort(),
      matchedBranches: matchedBranchCodes.sort(),
      unmatchedUploaded: unmatchedUploaded.sort(),
      unmatchedTimetable: unmatchedTimetable.sort()
    });

    setParsedTimetable(prev => ({
      ...prev,
      matchedSchedule,
      summary: {
        totalEntries: timetable.entries.length,
        matchedEntries,
        matchedBranches,
        totalStudents
      }
    }));

    addToast(`Matched ${matchedEntries} branches with students`, 'success');
  };

  const handleConfirmSchedule = () => {
    const scheduleEntries = parsedTimetable?.matchedSchedule || parsedTimetable?.entries;
    if (!scheduleEntries || scheduleEntries.length === 0) {
      addToast('No schedule to confirm', 'error');
      return;
    }

    const confirmedTimetable = {
      ...parsedTimetable,
      matchedSchedule: parsedTimetable.matchedSchedule || scheduleEntries.map(entry => ({
        ...entry,
        students: entry.students || [],
        totalStudents: entry.totalStudents || 0,
        scheduled: typeof entry.scheduled === 'boolean' ? entry.scheduled : false
      }))
    };

    onTimetableParsed && onTimetableParsed(confirmedTimetable);
    addToast('Schedule confirmed and applied!', 'success');
  };

  const handleReset = () => {
    setFile(null);
    setParsedTimetable(null);
    addToast('Reset complete', 'info');
  };

  const scheduleEntries = getScheduleEntries();
  const totalEntries = scheduleEntries.length;
  const matchedEntries = scheduleEntries.filter(entry => entry.scheduled).length;
  const matchedBranches = getMatchedBranchCount();
  const totalStudents = getTotalStudents();
  const hasMappingError = matchedBranches === 0 || totalStudents === 0;

  return (
    <div className="timetable-uploader">
      <div className="page-header">
        <h1>Timetable Uploader</h1>
        <p>Upload exam timetable (PDF, Image, or Excel) to auto-schedule students</p>
      </div>

      <div className="upload-section">
        {/* Exam Type Selection */}
        <div className="exam-type-selector">
          <label>Exam Type:</label>
          <select 
            value={examType} 
            onChange={(e) => setExamType(e.target.value)}
            className="exam-type-dropdown"
          >
            {examTypeOptions.map(opt => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
        </div>

        {/* File Upload Area */}
        <div className="upload-area">
          <input
            type="file"
            id="timetable-file"
            accept=".pdf,.jpg,.jpeg,.png,.xlsx,.xls,.csv"
            onChange={handleFileChange}
            className="file-input"
          />
          <label htmlFor="timetable-file" className="upload-label">
            <div className="upload-icon">📄</div>
            <div className="upload-text">
              {file ? file.name : 'Click to upload timetable'}
            </div>
            <div className="upload-hint">
              Supports: PDF, JPG, PNG, Excel, CSV (Max 10MB)
            </div>
          </label>
        </div>

        {/* Action Buttons */}
        <div className="upload-actions">
          <button 
            onClick={handleUpload} 
            disabled={!file || isUploading}
            className="upload-btn"
          >
            {isUploading ? 'Parsing...' : 'Parse Timetable'}
          </button>
          
          {parsedTimetable && (
            <>
              <button 
                onClick={handleConfirmSchedule}
                className="confirm-btn"
                disabled={shouldDisableConfirm()}
              >
                ✓ Confirm Schedule
              </button>
              <button 
                onClick={handleReset}
                className="reset-btn"
              >
                Reset
              </button>
            </>
          )}
        </div>
      </div>

      {/* Auto-Detected Information */}
      {autoDetectedColumns && branchMatchStatus && (
        <div className="auto-detection-section">
          <h3>✅ Auto-Detected Information</h3>
          
          {/* Detected Columns */}
          <div className="detected-columns">
            <h4>Column Detection</h4>
            <div className="columns-grid">
              <div className="column-item">
                <span className="column-label">Date Column:</span>
                <span className="column-status">{autoDetectedColumns.dateColumn}</span>
              </div>
              <div className="column-item">
                <span className="column-label">Time Column:</span>
                <span className="column-status">{autoDetectedColumns.timeColumn}</span>
              </div>
              <div className="column-item">
                <span className="column-label">Branch Column:</span>
                <span className="column-status">{autoDetectedColumns.branchColumn}</span>
              </div>
              <div className="column-item">
                <span className="column-label">Subject Column:</span>
                <span className="column-status">{autoDetectedColumns.subjectColumn}</span>
              </div>
              <div className="column-item">
                <span className="column-label">Subject Code Column:</span>
                <span className="column-status">{autoDetectedColumns.subjectCodeColumn}</span>
              </div>
            </div>
          </div>

          {/* Branch Matching Status */}
          <div className="branch-matching-status">
            <h4>Branch Matching Status</h4>
            
            <div className="branch-summary">
              <div className="branch-info">
                <strong>Uploaded Branches:</strong>
                <span>{branchMatchStatus.uploadedBranches.join(', ') || 'None'}</span>
              </div>
              <div className="branch-info">
                <strong>Timetable Branches:</strong>
                <span>{branchMatchStatus.timetableBranches.join(', ') || 'None'}</span>
              </div>
              <div className="branch-info matched">
                <strong>✓ Matched Branches:</strong>
                <span>{branchMatchStatus.matchedBranches.length > 0 ? branchMatchStatus.matchedBranches.join(', ') : 'None'}</span>
              </div>
            </div>

            {branchMatchStatus.unmatchedUploaded.length > 0 && (
              <div className="branch-warning">
                <strong>⚠ Uploaded but not in timetable:</strong>
                <span>{branchMatchStatus.unmatchedUploaded.join(', ')}</span>
              </div>
            )}

            {branchMatchStatus.unmatchedTimetable.length > 0 && (
              <div className="branch-warning">
                <strong>⚠ In timetable but not uploaded:</strong>
                <span>{branchMatchStatus.unmatchedTimetable.join(', ')}</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Parsed Timetable Preview */}
      {parsedTimetable && (
        <div className="timetable-preview">
          <h3>Parsed Timetable</h3>
          
          <div className="timetable-summary">
            <div className="summary-item">
              <span className="label">Total Entries:</span>
              <span className="value">{totalEntries}</span>
            </div>
            <div className="summary-item">
              <span className="label">Matched Branches:</span>
              <span className="value highlight">{matchedBranches}</span>
            </div>
            <div className="summary-item">
              <span className="label">Total Students:</span>
              <span className="value highlight">{totalStudents}</span>
            </div>
          </div>
          {hasMappingError && (
            <div className="error-box" role="alert">
              <strong>Error:</strong> No matching student data found for the parsed branches. Please check your data or map branches manually before proceeding.
            </div>
          )}

          <div className="timetable-table">
            <div className="table-header">
              <span>Date</span>
              <span>Time</span>
              <span>Branch</span>
              <span>Subject</span>
              <span>Subject Code</span>
              <span>Students</span>
              <span>Status</span>
            </div>
            
            {scheduleEntries.map((entry, idx) => {
              const isUnmapped = !entry.scheduled;
              return (
                <div key={idx} className={`table-row ${isUnmapped ? 'warning' : ''}`}>
                  <span>{entry.date}</span>
                  <span>
                    {isUnmapped ? (
                      <select
                        value={entry.time || ''}
                        onChange={(e) => updateScheduleRow(idx, { time: e.target.value })}
                        disabled={false}
                        style={{ pointerEvents: 'auto' }}
                      >
                        <option value="">Select time</option>
                        {validTimeSlots.map(slot => (
                          <option key={slot} value={slot}>{slot}</option>
                        ))}
                      </select>
                    ) : (
                      entry.time
                    )}
                  </span>

                  <span className="branch-tag">
                    {isUnmapped ? (
                      <select
                        value={entry.branchCode || ''}
                        onChange={(e) => updateScheduleRow(idx, { branchCode: e.target.value })}
                        disabled={false}
                        style={{ pointerEvents: 'auto' }}
                      >
                        <option value="">Select branch</option>
                        {validBranchCodes.map(code => (
                          <option key={code} value={code}>{code}</option>
                        ))}
                      </select>
                    ) : (
                      entry.branchCode
                    )}
                  </span>

                  <span>{entry.subjectName}</span>
                  <span className="code">{entry.subjectCode}</span>
                  <span>{entry.totalStudents || 0}</span>
                  <span className={`status ${entry.scheduled ? 'scheduled' : 'pending'}`}>
                    {entry.scheduled ? '✓' : '!' }
                  </span>
                </div>
              );
            })}
          </div>

          {parsedTimetable.matchedSchedule?.some(e => !e.scheduled) && (
            <div className="warning-box">
              <strong>Warning:</strong> Some branches in the timetable don't have matching students in your database.
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default TimetableUploader;
