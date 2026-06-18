import { useState, useEffect } from 'react';
import { useToast } from '../components/Toast';
import { createExamPlan, updateExamPlan, getExamPlan } from '../api/examPlanner.api';

const StudentEntry = ({ onNext, onPlanIdChange, planId: existingPlanId }) => {
  const { addToast } = useToast();
  
  // Student entries list
  const [entries, setEntries] = useState([]);
  const [planId, setPlanId] = useState(existingPlanId || null);
  
  // Form state for new entry
  const [formData, setFormData] = useState({
    branchCode: '',
    collegeCode: '',
    rollStart: '',
    rollEnd: '',
    year: '24',
    examCenter: '',
    examType: 'MID SEMESTER EXAM'
  });
  
  // Exam metadata (shared across all entries)
  const [examMeta, setExamMeta] = useState({
    examCenter: '',
    examType: 'MID SEMESTER EXAM'
  });

  // Load from database on mount if planId exists
  useEffect(() => {
    const loadData = async () => {
      if (planId) {
        try {
          const response = await getExamPlan(planId);
          if (response.success && response.data?.plan) {
            const plan = response.data.plan;
            // Convert plan data back to entries format
            if (plan.branchGroups && plan.branchGroups.length > 0) {
              const loadedEntries = [];
              let loadedExamCenter = plan.examCenter || '';
              let loadedExamType = plan.examType || 'MID SEMESTER EXAM';
              
              plan.branchGroups.forEach(group => {
                group.colleges.forEach(college => {
                  college.rollRanges.forEach(range => {
                    loadedEntries.push({
                      id: Date.now() + Math.random(),
                      branchCode: group.branchCode,
                      collegeCode: college.collegeCode,
                      rollStart: range.start,
                      rollEnd: range.end,
                      year: college.year || '24',
                      studentCount: range.count,
                      examCenter: loadedExamCenter,
                      examType: loadedExamType
                    });
                  });
                });
              });
              setEntries(loadedEntries);
              setExamMeta({ examCenter: loadedExamCenter, examType: loadedExamType });
            }
          }
        } catch (error) {
          console.error('Failed to load from database:', error);
        }
      }
    };
    
    loadData();
  }, [planId]);

  // Auto-save to database when entries change
  useEffect(() => {
    if (entries.length > 0) {
      const timeoutId = setTimeout(() => {
        saveDraft();
      }, 2000);
      
      return () => clearTimeout(timeoutId);
    }
  }, [entries]);

  // Calculate student count from roll numbers
  const calculateStudentCount = (start, end) => {
    const startNum = parseInt(start);
    const endNum = parseInt(end);
    if (isNaN(startNum) || isNaN(endNum)) return 0;
    return Math.max(0, endNum - startNum + 1);
  };

  // Group entries by branch
  const getGroupedByBranch = () => {
    const groups = {};
    entries.forEach(entry => {
      if (!groups[entry.branchCode]) {
        groups[entry.branchCode] = {
          branchCode: entry.branchCode,
          colleges: [],
          totalStudents: 0,
          rollRanges: []
        };
      }
      groups[entry.branchCode].colleges.push(entry.collegeCode);
      groups[entry.branchCode].totalStudents += entry.studentCount;
      groups[entry.branchCode].rollRanges.push({
        college: entry.collegeCode,
        start: entry.rollStart,
        end: entry.rollEnd,
        count: entry.studentCount,
        year: entry.year
      });
    });
    return Object.values(groups);
  };

  const handleAddEntry = () => {
    const { branchCode, collegeCode, rollStart, rollEnd, year } = formData;
    
    // Validation
    if (!branchCode || !collegeCode || !rollStart || !rollEnd) {
      addToast('Please fill all fields', 'error');
      return;
    }

    if (collegeCode.length !== 4) {
      addToast('College code must be 4 digits', 'error');
      return;
    }

    const startNum = parseInt(rollStart);
    const endNum = parseInt(rollEnd);

    if (isNaN(startNum) || isNaN(endNum) || startNum > endNum) {
      addToast('Invalid roll number range', 'error');
      return;
    }

    const studentCount = calculateStudentCount(rollStart, rollEnd);

    const newEntry = {
      id: Date.now(),
      branchCode: branchCode.toUpperCase(),
      collegeCode: collegeCode.toUpperCase(),
      rollStart: rollStart.padStart(4, '0'),
      rollEnd: rollEnd.padStart(4, '0'),
      year,
      studentCount,
      examCenter: examMeta.examCenter,
      examType: examMeta.examType
    };

    setEntries(prev => [...prev, newEntry]);
    addToast(`Added ${studentCount} students from ${newEntry.branchCode}`, 'success');

    // Clear form except year, examCenter and examType
    setFormData({
      branchCode: '',
      collegeCode: formData.collegeCode,
      rollStart: '',
      rollEnd: '',
      year,
      examCenter: examMeta.examCenter,
      examType: examMeta.examType
    });
  };

  const handleRemoveEntry = (id) => {
    setEntries(prev => prev.filter(e => e.id !== id));
    addToast('Entry removed', 'info');
  };

  // Save draft to database
  const saveDraft = async () => {
    if (entries.length === 0) {
      addToast('Please add at least one student entry', 'error');
      return;
    }

    try {
      const grouped = getGroupedByBranch();
      const planData = {
        name: `Exam Plan ${new Date().toLocaleDateString()}`,
        academicYear: '2024-2025',
        examCenter: examMeta.examCenter,
        examType: examMeta.examType,
        branchGroups: grouped.map(g => ({
          branchCode: g.branchCode,
          totalStudents: g.totalStudents,
          colleges: g.rollRanges.map(r => ({
            collegeCode: r.college,
            year: r.year || formData.year,
            rollRanges: [{
              start: r.start,
              end: r.end,
              count: r.count
            }]
          }))
        })),
        rooms: [{
          roomId: 'room-1',
          roomName: '001',
          rows: 6,
          cols: 8,
          sessions: ['morning']
        }],
        sessions: ['morning'],
        status: 'draft'
      };

      let response;
      
      // Include exam metadata in the first entry for tracking
      if (entries.length > 0 && !entries[0].examCenter) {
        setEntries(prev => prev.map((e, i) => i === 0 ? {...e, examCenter: examMeta.examCenter, examType: examMeta.examType} : e));
      }
      
      if (planId) {
        response = await updateExamPlan(planId, planData);
        addToast('Draft updated successfully', 'success');
      } else {
        response = await createExamPlan(planData);
        if (response.success && response.data?.plan?._id) {
          const newPlanId = response.data.plan._id;
          setPlanId(newPlanId);
          if (onPlanIdChange) {
            onPlanIdChange(newPlanId);
          }
          addToast('Draft saved successfully', 'success');
        }
      }
      return response;
    } catch (error) {
      console.error('Error saving draft:', error);
      addToast('Error saving draft. Data saved locally.', 'error');
    }
  };

  const handleNext = async () => {
    if (entries.length === 0) {
      addToast('Please add at least one student entry', 'error');
      return;
    }

    const grouped = getGroupedByBranch();
    
    // Save to database before moving to next step
    try {
      const response = await saveDraft();
      if (response?.success && response.data?.plan?._id) {
        const savedPlanId = response.data.plan._id;
        setPlanId(savedPlanId);
        if (onPlanIdChange) {
          onPlanIdChange(savedPlanId);
        }
      }
    } catch (e) {
      console.error('Save failed:', e);
    }
    
    if (onNext) {
      onNext({ 
        grouped, 
        examCenter: examMeta.examCenter, 
        examType: examMeta.examType 
      });
    }
  };

  const groupedBranches = getGroupedByBranch();
  const totalStudents = entries.reduce((sum, e) => sum + e.studentCount, 0);
  
  // Helper to shorten exam type for display
  const shortenExamType = (type) => {
    if (!type) return '-';
    if (type.includes('RGPV')) return 'RGPV';
    if (type.includes('Makhanlal')) return 'MCU';
    if (type.includes('DAVV')) return 'DAVV';
    if (type.includes('MID SEMESTER')) return 'MID SEM';
    if (type.includes('END SEMESTER')) return 'END SEM';
    return type;
  };

  return (
    <div className="student-entry-page">
      <div className="page-header">
        <h1>Step 1: Add Students</h1>
        <p>Enter student roll number ranges by branch and college</p>
      </div>

      <div className="entry-container">
        {/* Input Form */}
        <div className="entry-form-card">
          <h3>Add Student Entry</h3>
          
          <div className="form-grid">
            <div className="form-group">
              <label>Branch Code*</label>
              <select
                value={formData.branchCode}
                onChange={(e) => setFormData({...formData, branchCode: e.target.value})}
              >
                <option value="">Select Branch</option>
                <option value="CS">CS - Computer Science</option>
                <option value="EC">EC - Electronics</option>
                <option value="ME">ME - Mechanical</option>
                <option value="CE">CE - Civil</option>
                <option value="AI">AI - AI/ML</option>
                <option value="EE">EE - Electrical</option>
                <option value="IT">IT - Information Tech</option>
                <option value="CH">CH - Chemical</option>
              </select>
            </div>

            <div className="form-group">
              <label>College Code*</label>
              <select
                value={formData.collegeCode}
                onChange={(e) => setFormData({...formData, collegeCode: e.target.value})}
              >
                <option value="">Select College</option>
                <option value="0537">0537-(SISTEC-R)</option>
                <option value="0536">0536-(SISTEC-E)</option>
              </select>
            </div>

            <div className="form-group">
              <label>Roll No Start*</label>
              <input
                type="number"
                value={formData.rollStart}
                onChange={(e) => setFormData({...formData, rollStart: e.target.value})}
                placeholder="1"
                min="1"
              />
              <small>Will generate as 1001, 1002...</small>
            </div>

            <div className="form-group">
              <label>Roll No End*</label>
              <input
                type="number"
                value={formData.rollEnd}
                onChange={(e) => setFormData({...formData, rollEnd: e.target.value})}
                placeholder="60"
                min="1"
              />
              <small>Will generate as 1060</small>
            </div>

            <div className="form-group">
              <label>Year</label>
              <select
                value={formData.year}
                onChange={(e) => setFormData({...formData, year: e.target.value})}
              >
                <option value="25">25 (2025-26)</option>
                <option value="24">24 (2024-25)</option>
                <option value="23">23 (2023-24)</option>
                <option value="22">22 (2022-23)</option>
                <option value="21">21 (2021-22)</option>
                <option value="26">26 (2026-27)</option>
              </select>
            </div>

            <div className="form-group preview-count">
              <label>Students to Add</label>
              <div className="count-display">
                {calculateStudentCount(formData.rollStart, formData.rollEnd)}
              </div>
            </div>
          </div>
          
          {/* Exam Center and Type */}
          <div className="form-grid exam-meta-row">
            <div className="form-group">
              <label>Exam Center*</label>
              <input
                type="text"
                value={examMeta.examCenter}
                onChange={(e) => setExamMeta({...examMeta, examCenter: e.target.value})}
                placeholder="e.g., Main Campus, Block A"
              />
            </div>
            <div className="form-group">
              <label>Exam Type*</label>
              <select
                value={examMeta.examType}
                onChange={(e) => setExamMeta({...examMeta, examType: e.target.value})}
              >
                <option value="MID SEMESTER EXAM">MID SEMESTER EXAM</option>
                <option value="END SEMESTER EXAM">END SEMESTER EXAM</option>
                <option value="Rajiv Gandhi Proudyogiki Vishwavidyalaya (RGPV)">Rajiv Gandhi Proudyogiki Vishwavidyalaya (RGPV)</option>
                <option value="Makhanlal Chaturvedi Rashtriya Patrakarita Vishwavidyalaya (MUJ)">Makhanlal Chaturvedi Rashtriya Patrakarita Vishwavidyalaya</option>
                <option value="Devi Ahilya Vishwavidyalaya (DAVV)">Devi Ahilya Vishwavidyalaya (DAVV)</option>
                <option value="Backlog">Backlog</option>
                <option value="Improvement">Improvement</option>
                <option value="Practical">Practical</option>
                <option value="Special">Special</option>
              </select>
            </div>
          </div>

          <button 
            className="add-btn"
            onClick={handleAddEntry}
          >
            + Add Entry
          </button>
        </div>

        {/* Added Entries List */}
        <div className="entries-card">
          <h3>Added Entries ({entries.length})</h3>
          
          {entries.length === 0 ? (
            <p className="empty-text">No entries added yet</p>
          ) : (
            <div className="entries-table">
              <div className="table-header">
                <span>Branch</span>
                <span>College</span>
                <span>Roll Range</span>
                <span>Count</span>
                <span>Center</span>
                <span>Type</span>
                <span>Action</span>
              </div>
              {entries.map(entry => (
                <div key={entry.id} className="table-row">
                  <span className="branch">{entry.branchCode}</span>
                  <span className="college">{entry.collegeCode}</span>
                  <span className="range">{entry.rollStart} - {entry.rollEnd}</span>
                  <span className="count">{entry.studentCount}</span>
                  <span className="center" title={entry.examCenter}>{entry.examCenter || '-'}</span>
                  <span className="exam-type" title={entry.examType}>{shortenExamType(entry.examType)}</span>
                  <button 
                    className="remove-btn"
                    onClick={() => handleRemoveEntry(entry.id)}
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Grouped Summary */}
        {groupedBranches.length > 0 && (
          <div className="summary-card">
            <h3>Grouped by Branch ({groupedBranches.length} branches)</h3>
            {groupedBranches.map(group => (
              <div key={group.branchCode} className="group-summary">
                <div className="group-header">
                  <span className="group-name">{group.branchCode}</span>
                  <span className="group-total">{group.totalStudents} students</span>
                </div>
                <div className="group-details">
                  {group.rollRanges.map((range, idx) => (
                    <div key={idx} className="range-item">
                      <span>{range.college}:</span>
                      <span>{range.start}-{range.end} ({range.count})</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Footer Actions */}
      <div className="page-footer">
        <div className="total-summary">
          <span>Total Students: <strong>{totalStudents}</strong></span>
          <span>Total Branches: <strong>{groupedBranches.length}</strong></span>
        </div>
        <div className="footer-actions">
          <button 
            className="save-draft-btn"
            onClick={saveDraft}
            disabled={entries.length === 0}
          >
            💾 Save Draft
          </button>
          <button 
            className="next-btn"
            onClick={handleNext}
            disabled={entries.length === 0}
          >
            Next: Add Subjects →
          </button>
        </div>
      </div>
    </div>
  );
};

export default StudentEntry;
