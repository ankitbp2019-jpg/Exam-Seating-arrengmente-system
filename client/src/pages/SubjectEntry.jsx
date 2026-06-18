import { useState, useEffect } from 'react';
import { useToast } from '../components/Toast';
import { getExamPlan, updateExamPlan } from '../api/examPlanner.api';
import { getSubjectCodesForDropdown, getSubjectName } from '../utils/subjectUtils';

const SubjectEntry = ({ branches, onNext, onBack, planId }) => {
  const { addToast } = useToast();
  
  // Subjects per branch
  const [subjects, setSubjects] = useState({});
  
  // New subject form
  const [newSubject, setNewSubject] = useState({
    branchCode: '',
    subjectCode: '',
    subjectName: ''
  });

  // Load subjects from database on mount
  useEffect(() => {
    const loadData = async () => {
      if (planId) {
        try {
          const response = await getExamPlan(planId);
          if (response.success && response.data?.plan?.subjects) {
            const dbSubjects = response.data.plan.subjects;
            // Convert to our format
            const loadedSubjects = {};
            dbSubjects.forEach(subj => {
              if (!loadedSubjects[subj.branchCode]) {
                loadedSubjects[subj.branchCode] = [];
              }
              loadedSubjects[subj.branchCode].push({
                id: Date.now() + Math.random(),
                code: subj.subjectCode,
                name: subj.subjectName || subj.subjectCode
              });
            });
            setSubjects(loadedSubjects);
            addToast('Subjects loaded from database', 'success');
          }
        } catch (error) {
          console.error('Failed to load subjects from database:', error);
        }
      }
    };
    
    loadData();
  }, [planId]);

  // Auto-save to database when subjects change
  useEffect(() => {
    if (planId && Object.keys(subjects).length > 0) {
      const timeoutId = setTimeout(async () => {
        try {
          // Convert subjects to plan format
          const planSubjects = [];
          Object.entries(subjects).forEach(([branchCode, branchSubjects]) => {
            branchSubjects.forEach(subj => {
              planSubjects.push({
                branchCode,
                subjectCode: subj.code,
                subjectName: subj.name
              });
            });
          });
          
          await updateExamPlan(planId, { subjects: planSubjects });
          console.log('Subjects auto-saved to database');
        } catch (error) {
          console.error('Failed to auto-save subjects:', error);
        }
      }, 2000);
      
      return () => clearTimeout(timeoutId);
    }
  }, [subjects, planId]);

  // Initialize subjects for new branches
  useEffect(() => {
    if (branches && branches.length > 0) {
      setSubjects(prev => {
        const updated = { ...prev };
        branches.forEach(branch => {
          if (!updated[branch.branchCode]) {
            updated[branch.branchCode] = [];
          }
        });
        return updated;
      });
    }
  }, [branches]);

  const handleAddSubject = () => {
    const { branchCode, subjectCode, subjectName } = newSubject;
    
    if (!branchCode || !subjectCode) {
      addToast('Please select branch and subject code', 'error');
      return;
    }

    const subject = {
      id: Date.now(),
      code: subjectCode.toUpperCase(),
      name: subjectName || subjectCode.toUpperCase()
    };

    setSubjects(prev => ({
      ...prev,
      [branchCode]: [...(prev[branchCode] || []), subject]
    }));

    addToast(`Added ${subject.code} to ${branchCode}`, 'success');
    
    setNewSubject({
      branchCode: '',
      subjectCode: '',
      subjectName: ''
    });
  };

  const handleRemoveSubject = (branchCode, subjectId) => {
    setSubjects(prev => ({
      ...prev,
      [branchCode]: prev[branchCode].filter(s => s.id !== subjectId)
    }));
    addToast('Subject removed', 'info');
  };

  const handleAutoGenerate = (branchCode, count) => {
    const newSubjects = Array.from({ length: count }, (_, i) => ({
      id: Date.now() + i,
      code: `SUB${(i + 1).toString().padStart(2, '0')}`,
      name: `Subject ${i + 1}`
    }));

    setSubjects(prev => ({
      ...prev,
      [branchCode]: [...(prev[branchCode] || []), ...newSubjects]
    }));

    addToast(`Generated ${count} subjects for ${branchCode}`, 'success');
  };

  const handleNext = () => {
    // Check all branches have at least one subject
    const emptyBranches = branches.filter(b => !subjects[b.branchCode] || subjects[b.branchCode].length === 0);
    
    if (emptyBranches.length > 0) {
      addToast(`Please add subjects for: ${emptyBranches.map(b => b.branchCode).join(', ')}`, 'error');
      return;
    }
    
    if (onNext) {
      onNext(subjects);
    }
  };

  const totalSubjects = Object.values(subjects).reduce((sum, list) => sum + list.length, 0);

  return (
    <div className="student-entry-page">
      <div className="page-header">
        <h1>Step 2: Add Subjects</h1>
        <p>Add exam subjects for each branch</p>
      </div>

      <div className="entry-container">
        {/* Add Subject Form */}
        <div className="entry-form-card">
          <h3>Add Subject</h3>
          
          <div className="form-grid">
            <div className="form-group">
              <label>Branch</label>
              <select
                value={newSubject.branchCode}
                onChange={(e) => setNewSubject({...newSubject, branchCode: e.target.value, subjectCode: '', subjectName: ''})}
              >
                <option value="">Select Branch</option>
                {branches.map(b => (
                  <option key={b.branchCode} value={b.branchCode}>
                    {b.branchCode} ({b.totalStudents} students)
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label>Subject Code <span style={{ color: '#4CAF50', fontSize: '12px' }}>RGPV Database</span></label>
              <select
                value={newSubject.subjectCode}
                onChange={(e) => {
                  const selectedCode = e.target.value;
                  const autoFilledName = getSubjectName(selectedCode, newSubject.branchCode);
                  setNewSubject({
                    ...newSubject, 
                    subjectCode: selectedCode,
                    subjectName: autoFilledName || ''
                  });
                }}
                disabled={!newSubject.branchCode}
              >
                <option value="">
                  {!newSubject.branchCode ? 'Select branch first' : 'Select Subject Code'}
                </option>
                {newSubject.branchCode && getSubjectCodesForDropdown(newSubject.branchCode).map(subject => (
                  <option key={subject.code} value={subject.code}>
                    {subject.display}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label>Subject Name <span style={{ color: '#999', fontSize: '12px' }}>Auto-filled (optional)</span></label>
              <input
                type="text"
                value={newSubject.subjectName}
                onChange={(e) => setNewSubject({...newSubject, subjectName: e.target.value})}
                placeholder="Auto-filled from Subject Code"
              />
            </div>
          </div>

          <button 
            className="add-btn"
            onClick={handleAddSubject}
          >
            + Add Subject
          </button>
        </div>

        {/* Subjects List per Branch */}
        <div className="entries-card">
          <h3>Subjects by Branch</h3>
          
          {branches.length === 0 ? (
            <p className="empty-text">No branches available</p>
          ) : (
            branches.map(branch => (
              <div key={branch.branchCode} className="branch-subjects">
                <div className="branch-header">
                  <span className="branch-name">{branch.branchCode}</span>
                  <span className="subject-count">
                    {subjects[branch.branchCode]?.length || 0} subjects
                  </span>
                </div>
                
                {subjects[branch.branchCode]?.length > 0 ? (
                  <div className="subject-list">
                    {subjects[branch.branchCode].map((subject, idx) => (
                      <div key={subject.id} className="subject-item">
                        <span className="subject-num">{idx + 1}.</span>
                        <span className="subject-code">{subject.code}</span>
                        <span className="subject-name">{subject.name}</span>
                        <button
                          className="remove-btn small"
                          onClick={() => handleRemoveSubject(branch.branchCode, subject.id)}
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="no-subjects">No subjects added yet</p>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      {/* Footer */}
      <div className="page-footer">
        <div className="total-summary">
          <span>Total Branches: <strong>{branches.length}</strong></span>
          <span>Total Subjects: <strong>{totalSubjects}</strong></span>
        </div>
        <div className="footer-actions">
          <button className="back-btn" onClick={onBack}>
            ← Back
          </button>
          <button 
            className="next-btn"
            onClick={handleNext}
            disabled={totalSubjects === 0}
          >
            Next: Schedule Dates →
          </button>
        </div>
      </div>
    </div>
  );
};

export default SubjectEntry;
