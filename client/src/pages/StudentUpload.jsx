import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../components/Toast';
import './StudentUpload.css';

const StudentUpload = () => {
  const { getAuthHeaders } = useAuth();
  const { showToast } = useToast();
  const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [selectedBranches, setSelectedBranches] = useState([]);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadResult, setUploadResult] = useState(null);
  const [uploadedStudents, setUploadedStudents] = useState([]);
  const [showUploaded, setShowUploaded] = useState(false);
  const [autoExtractedBranches, setAutoExtractedBranches] = useState([]);

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile) {
      const allowedTypes = [
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'application/vnd.ms-excel',
        'text/csv'
      ];
      if (!allowedTypes.includes(selectedFile.type)) {
        showToast('Please upload only Excel (.xlsx, .xls) or CSV files', 'error');
        return;
      }
      setFile(selectedFile);
      setPreview(null);
      setUploadResult(null);
    }
  };

  const parseExcel = async () => {
    if (!file) {
      showToast('Please select a file first', 'error');
      return;
    }

    setIsUploading(true);
    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await fetch(`${API_URL}/students/upload/parse`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: formData
      });

      const data = await response.json();
      if (!data.success) {
        throw new Error(data.message || 'Failed to parse Excel');
      }

      setPreview(data.data);
      setSelectedBranches(data.data.branches);
      
      // Auto-extract branch-wise roll numbers
      const branchWiseData = data.data.branches.map(branch => ({
        branchCode: branch,
        count: data.data.students.filter(s => s.branch === branch).length,
        rollNumbers: data.data.students
          .filter(s => s.branch === branch)
          .map(s => s.rollNumber)
          .sort()
      }));
      setAutoExtractedBranches(branchWiseData);
      
      showToast(`📊 Parsed ${data.data.validCount} valid students - Auto-extracted ${data.data.branches.length} branches`, 'success');
    } catch (error) {
      showToast(error.message, 'error');
    } finally {
      setIsUploading(false);
    }
  };

  const handleBranchToggle = (branch) => {
    setSelectedBranches(prev => 
      prev.includes(branch) 
        ? prev.filter(b => b !== branch)
        : [...prev, branch]
    );
  };

  const uploadStudents = async () => {
    if (!preview || preview.students.length === 0) {
      showToast('No students to upload', 'error');
      return;
    }

    setIsUploading(true);
    try {
      const response = await fetch(`${API_URL}/students/upload/save`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeaders()
        },
        body: JSON.stringify({
          students: preview.students,
          selectedBranches
        })
      });

      const data = await response.json();
      if (!data.success) {
        throw new Error(data.message || 'Upload failed');
      }

      setUploadResult(data.data);
      showToast(`Uploaded ${data.data.totalProcessed} students`, 'success');
      // Keep preview and file visible - don't clear them
      fetchUploadedStudents();
    } catch (error) {
      showToast(error.message, 'error');
    } finally {
      setIsUploading(false);
    }
  };

  const fetchUploadedStudents = async () => {
    try {
      const response = await fetch(`${API_URL}/students`, {
        headers: getAuthHeaders()
      });
      const data = await response.json();
      if (data.success) {
        setUploadedStudents(data.data.students || []);
      }
    } catch (error) {
      console.error('Error fetching students:', error);
    }
  };

  const clearAllStudents = async () => {
    if (!confirm('Are you sure you want to delete ALL uploaded students?')) return;
    
    try {
      const response = await fetch(`${API_URL}/students`, {
        method: 'DELETE',
        headers: getAuthHeaders()
      });

      const data = await response.json();
      if (!data.success) {
        throw new Error(data.message);
      }

      setUploadedStudents([]);
      setPreview(null);
      setFile(null);
      setUploadResult(null);
      showToast('All students cleared', 'success');
    } catch (error) {
      showToast(error.message, 'error');
    }
  };

  const clearPreviewOnly = () => {
    setPreview(null);
    setFile(null);
    setUploadResult(null);
  };

  useEffect(() => {
    fetchUploadedStudents();
  }, []);

  // Calculate branch-wise counts from uploaded students
  const branchCounts = uploadedStudents.reduce((acc, student) => {
    acc[student.branch] = (acc[student.branch] || 0) + 1;
    return acc;
  }, {});

  const totalStudents = uploadedStudents.length;
  const uniqueBranches = Object.keys(branchCounts);

  return (
    <div className="student-upload-page">
      <div className="upload-container">
        <h1 className="page-title">Step 1: Exam Planner - Upload Students</h1>
        
        {/* Workflow Steps */}
        <div className="workflow-steps">
          <div className="workflow-step active">
            <span className="step-num">1</span>
            <span>Upload Excel</span>
          </div>
          <div className="workflow-step">
            <span className="step-num">2</span>
            <span>Students by Branch</span>
          </div>
          <div className="workflow-step">
            <span className="step-num">3</span>
            <span>Subjects</span>
          </div>
          <div className="workflow-step">
            <span className="step-num">4</span>
            <span>Schedule</span>
          </div>
          <div className="workflow-step">
            <span className="step-num">5</span>
            <span>Preview</span>
          </div>
        </div>
        
        {/* Upload Section */}
        <div className="upload-card">
          <h2 className="section-title">Excel Upload</h2>
          <p className="help-text">
            Upload Excel file with columns: Name, RollNumber, Branch, Year, Semester, Email (optional), Phone (optional)
          </p>
          
          <div className="file-input-wrapper">
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleFileChange}
              id="excel-file"
              className="file-input"
            />
            <label htmlFor="excel-file" className="file-label">
              {file ? file.name : 'Choose Excel file'}
            </label>
          </div>

          {file && (
            <button 
              onClick={parseExcel} 
              className="btn-primary"
              disabled={isUploading}
            >
              {isUploading ? 'Parsing...' : 'Preview Data'}
            </button>
          )}
        </div>

        {/* Preview Section */}
        {preview && (
          <div className="preview-card">
            <h2 className="section-title">Data Preview</h2>
            
            <div className="stats-grid">
              <div className="stat-item">
                <span className="stat-value">{preview.totalRows}</span>
                <span className="stat-label">Total Rows</span>
              </div>
              <div className="stat-item valid">
                <span className="stat-value">{preview.validCount}</span>
                <span className="stat-label">Valid</span>
              </div>
              <div className="stat-item invalid">
                <span className="stat-value">{preview.invalidCount}</span>
                <span className="stat-label">Invalid</span>
              </div>
            </div>

            {/* Branch Selection */}
            <div className="branch-selection">
              <h3>Select Branches to Upload</h3>
              <div className="branch-checkboxes">
                {preview.branches.map(branch => (
                  <label key={branch} className="branch-checkbox">
                    <input
                      type="checkbox"
                      checked={selectedBranches.includes(branch)}
                      onChange={() => handleBranchToggle(branch)}
                    />
                    <span>{branch}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Preview Table */}
            <div className="preview-table-container">
              <h3>Preview (First 5 rows)</h3>
              <table className="preview-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Roll Number</th>
                    <th>Branch</th>
                    <th>Year</th>
                    <th>Semester</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.preview.map((student, idx) => (
                    <tr key={idx}>
                      <td>{student.name}</td>
                      <td>{student.rollNumber}</td>
                      <td>{student.branch}</td>
                      <td>{student.year}</td>
                      <td>{student.semester}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* NEW: Auto-Extracted Branches Section */}
            {autoExtractedBranches && autoExtractedBranches.length > 0 && (
              <div className="auto-extracted-section">
                <h3>✅ Auto-Extracted Branch Information</h3>
                <p className="section-subtitle">Roll numbers automatically grouped by branch from uploaded file</p>
                
                <div className="branches-grid">
                  {autoExtractedBranches.map(branch => (
                    <div key={branch.branchCode} className="branch-card">
                      <div className="branch-header">
                        <h4 className="branch-name">{branch.branchCode}</h4>
                        <span className="student-count-badge">{branch.count}</span>
                      </div>
                      
                      <div className="rollnumbers-section">
                        <strong>Roll Numbers ({branch.rollNumbers.length}):</strong>
                        <div className="rollnumbers-display">
                          {branch.rollNumbers.slice(0, 8).join(', ')}
                          {branch.rollNumbers.length > 8 && ` ... +${branch.rollNumbers.length - 8} more`}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <button 
              onClick={uploadStudents}
              className="btn-primary btn-large"
              disabled={isUploading || selectedBranches.length === 0}
            >
              {isUploading ? 'Uploading...' : `Upload ${selectedBranches.length} Branch(es)`}
            </button>
          </div>
        )}

        {/* Result Section */}
        {uploadResult && (
          <div className="result-card success">
            <h2>Upload Complete!</h2>
            <div className="result-stats">
              <p>Total Processed: {uploadResult.totalProcessed}</p>
              <p>New Students: {uploadResult.inserted}</p>
              <p>Updated: {uploadResult.updated}</p>
              <p>Branches: {uploadResult.branches.join(', ')}</p>
            </div>
            <div className="result-actions">
              <button onClick={clearPreviewOnly} className="btn-secondary">
                Clear Preview (Keep Uploaded Data)
              </button>
            </div>
          </div>
        )}

        {/* Step 2: Branch-wise Student Counts */}
        {uploadedStudents.length > 0 && (
          <div className="uploaded-students-card">
            <div className="section-header">
              <h2 className="section-title">Step 2: Students by Branch</h2>
              <button onClick={clearAllStudents} className="btn-delete">
                Delete All Students
              </button>
            </div>
            
            <p className="section-description">
              Total <strong>{totalStudents}</strong> students uploaded across <strong>{uniqueBranches.length}</strong> branches. 
              These branches will be available for scheduling exams.
            </p>
            
            <div className="branch-counts-grid">
              {Object.entries(branchCounts).map(([branch, count]) => (
                <div key={branch} className="branch-count-card">
                  <div className="branch-code">{branch}</div>
                  <div className="student-count">{count} students</div>
                </div>
              ))}
            </div>

            <div className="actions-row">
              <button 
                onClick={() => setShowUploaded(!showUploaded)}
                className="btn-secondary"
              >
                {showUploaded ? 'Hide Student List' : 'View All Students'}
              </button>
              <a href="/subjects" className="btn-primary">
                Next: Add Subjects →
              </a>
            </div>

            {showUploaded && (
              <div className="students-table-container">
                <table className="students-table">
                  <thead>
                    <tr>
                      <th>Roll Number</th>
                      <th>Name</th>
                      <th>Branch</th>
                      <th>Year</th>
                      <th>Semester</th>
                    </tr>
                  </thead>
                  <tbody>
                    {uploadedStudents.map((student) => (
                      <tr key={student._id}>
                        <td>{student.rollNumber}</td>
                        <td>{student.name}</td>
                        <td>{student.branch}</td>
                        <td>{student.year}</td>
                        <td>{student.semester}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default StudentUpload;
