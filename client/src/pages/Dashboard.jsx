import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../components/Toast';
import { deleteExamPlan } from '../api/examPlanner.api';

const Dashboard = () => {
  const { getAuthHeaders, user } = useAuth();
  const { showToast } = useToast();
  const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

  const [stats, setStats] = useState({
    totalStudents: 0,
    totalBranches: 0,
    totalSubjects: 0,
    totalSchedules: 0,
    totalRooms: 0,
    totalPlans: 0
  });
  const [branchData, setBranchData] = useState([]);
  const [recentSchedules, setRecentSchedules] = useState([]);
  const [savedPlans, setSavedPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [deletingPlanId, setDeletingPlanId] = useState(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  useEffect(() => {
    loadDashboardData();
  }, []);

  const handleDeletePlan = async (planId, planName) => {
    setDeletingPlanId(planId);
    setShowDeleteConfirm(true);
  };

  const confirmDeletePlan = async () => {
    try {
      const response = await deleteExamPlan(deletingPlanId);
      if (response.success) {
        showToast(`Plan "${response.data?.plan?.name || 'Exam Plan'}" deleted successfully!`, 'success');
        // Refresh the plans list
        setSavedPlans(prev => prev.filter(p => p._id !== deletingPlanId));
        // Update stats
        setStats(prev => ({
          ...prev,
          totalPlans: Math.max(0, prev.totalPlans - 1)
        }));
      } else {
        showToast(response.message || 'Failed to delete plan', 'error');
      }
    } catch (error) {
      console.error('Error deleting plan:', error);
      showToast('Error deleting plan: ' + (error.message || 'Unknown error'), 'error');
    } finally {
      setShowDeleteConfirm(false);
      setDeletingPlanId(null);
    }
  };

  const cancelDeletePlan = () => {
    setShowDeleteConfirm(false);
    setDeletingPlanId(null);
  };

  const loadDashboardData = async () => {
    setLoading(true);
    try {
      // Fetch students
      const studentsRes = await fetch(`${API_URL}/students`, {
        headers: getAuthHeaders()
      });
      const studentsData = await studentsRes.json();
      const students = studentsData.data?.students || [];

      // Calculate branch-wise counts
      const branchCounts = {};
      students.forEach(s => {
        branchCounts[s.branch] = (branchCounts[s.branch] || 0) + 1;
      });
      const branches = Object.entries(branchCounts).map(([code, count]) => ({
        code,
        count
      }));

      // Fetch subjects
      const subjectsRes = await fetch(`${API_URL}/subjects`, {
        headers: getAuthHeaders()
      });
      const subjectsData = await subjectsRes.json();
      const subjects = subjectsData.data?.subjects || [];

      // Fetch schedules
      const schedulesRes = await fetch(`${API_URL}/schedules`, {
        headers: getAuthHeaders()
      });
      const schedulesData = await schedulesRes.json();
      const schedules = schedulesData.data?.schedules || [];

      // Fetch exam plans
      const plansRes = await fetch(`${API_URL}/exam-plans`, {
        headers: getAuthHeaders()
      });
      const plansData = await plansRes.json();
      const plans = plansData.data?.plans || [];

      // Get recent schedules (last 5)
      const recent = schedules.slice(0, 5);
      const recentPlans = plans.slice(0, 5);

      setStats({
        totalStudents: students.length,
        totalBranches: branches.length,
        totalSubjects: subjects.length,
        totalSchedules: schedules.length,
        totalRooms: user?.rooms?.length || 0,
        totalPlans: plans.length
      });
      setBranchData(branches);
      setRecentSchedules(recent);
      setSavedPlans(recentPlans);
    } catch (error) {
      console.error('Error loading dashboard:', error);
      showToast('Error loading dashboard data', 'error');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="dashboard-page">
        <div className="dashboard-loading">Loading dashboard...</div>
      </div>
    );
  }

  return (
    <div className="dashboard-page">
      <div className="dashboard-container">
        <h1 className="page-title">Dashboard</h1>

        {/* Stats Overview */}
        <div className="stats-grid">
          <div className="stat-card students">
            <div className="stat-icon">👨‍🎓</div>
            <div className="stat-info">
              <span className="stat-value">{stats.totalStudents}</span>
              <span className="stat-label">Total Students</span>
            </div>
          </div>
          <div className="stat-card branches">
            <div className="stat-icon">🏛️</div>
            <div className="stat-info">
              <span className="stat-value">{stats.totalBranches}</span>
              <span className="stat-label">Branches</span>
            </div>
          </div>
          <div className="stat-card subjects">
            <div className="stat-icon">📚</div>
            <div className="stat-info">
              <span className="stat-value">{stats.totalSubjects}</span>
              <span className="stat-label">Subjects</span>
            </div>
          </div>
          <div className="stat-card schedules">
            <div className="stat-icon">📅</div>
            <div className="stat-info">
              <span className="stat-value">{stats.totalSchedules}</span>
              <span className="stat-label">Schedules</span>
            </div>
          </div>
          <div className="stat-card rooms">
            <div className="stat-icon">🏫</div>
            <div className="stat-info">
              <span className="stat-value">{stats.totalRooms}</span>
              <span className="stat-label">Exam Rooms</span>
            </div>
          </div>
          <div className="stat-card plans">
            <div className="stat-icon">📋</div>
            <div className="stat-info">
              <span className="stat-value">{stats.totalPlans}</span>
              <span className="stat-label">Saved Plans</span>
            </div>
          </div>
        </div>

        <div className="dashboard-grid">
          {/* Quick Actions */}
          <div className="dashboard-card">
            <h2 className="card-title">Quick Actions</h2>
            <div className="quick-actions">
              <a href="/exam-planner" className="action-btn">
                <span className="action-icon">📤</span>
                <div>
                  <strong>Upload Students</strong>
                  <span>Import Excel file</span>
                </div>
              </a>
              <a href="/subjects" className="action-btn">
                <span className="action-icon">📖</span>
                <div>
                  <strong>Add Subjects</strong>
                  <span>Create exam subjects</span>
                </div>
              </a>
            </div>
          </div>

          {/* Branch Distribution */}
          <div className="dashboard-card">
            <h2 className="card-title">Students by Branch</h2>
            {branchData.length === 0 ? (
              <p className="empty-text">No students uploaded yet</p>
            ) : (
              <div className="branch-list">
                {branchData.map((branch) => (
                  <div key={branch.code} className="branch-row">
                    <div className="branch-info">
                      <span className="branch-code">{branch.code}</span>
                      <div className="progress-bar">
                        <div 
                          className="progress-fill" 
                          style={{ width: `${(branch.count / stats.totalStudents) * 100}%` }}
                        />
                      </div>
                    </div>
                    <span className="branch-count">{branch.count} students</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Recent Schedules */}
          <div className="dashboard-card">
            <h2 className="card-title">Recent Schedules</h2>
            {recentSchedules.length === 0 ? (
              <p className="empty-text">No schedules created yet</p>
            ) : (
              <div className="schedule-list">
                {recentSchedules.map((schedule) => (
                  <div key={schedule._id} className="schedule-row">
                    <div className="schedule-info">
                      <strong>{schedule.description || 'Exam Schedule'}</strong>
                      <span>{new Date(schedule.date).toLocaleDateString()} • {schedule.session}</span>
                    </div>
                    <span className="schedule-branches">
                      {schedule.branches?.map(b => b.branchCode).join(', ')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Saved Plans */}
          <div className="dashboard-card full-width">
            <h2 className="card-title">📋 Saved Seating Plans</h2>
            {savedPlans.length === 0 ? (
              <p className="empty-text">No seating plans saved yet</p>
            ) : (
              <div className="plans-grid">
                {savedPlans.map((plan) => (
                  <div key={plan._id} className="plan-card">
                    <div className="plan-header">
                      <h4>{plan.name || 'Exam Plan'}</h4>
                      <span className={`plan-status ${plan.status || 'draft'}`}>
                        {plan.status === 'completed' ? '✅ Completed' : plan.status === 'confirmed' ? '✔️ Confirmed' : '📝 Draft'}
                      </span>
                    </div>
                    <div className="plan-details">
                      <p><strong>Academic Year:</strong> {plan.academicYear || 'N/A'}</p>
                      <p><strong>Exam Center:</strong> {plan.examCenter || 'N/A'}</p>
                      <p><strong>Branches:</strong> {plan.branchGroups?.map(b => b.branchCode).join(', ') || 'N/A'}</p>
                      <p><strong>Total Dates:</strong> {plan.scheduledDates?.length || 0}</p>
                    </div>
                    <div className="plan-actions">
                      <a href={`/exam-planner?plan=${plan._id}`} className="btn-secondary">View</a>
                      <a href={`/qr-code?plan=${plan._id}`} className="btn-secondary">QR Code</a>
                      <button 
                        onClick={() => handleDeletePlan(plan._id, plan.name)}
                        className="btn-danger"
                        title="Delete this plan"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Room Status */}
          <div className="dashboard-card">
            <h2 className="card-title">Exam Rooms Status</h2>
            {stats.totalRooms === 0 ? (
              <div className="empty-with-action">
                <p>No rooms configured</p>
                <p className="description">Room configuration is no longer available.</p>
              </div>
            ) : (
              <div className="room-status">
                <p className="status-text">
                  ✅ <strong>{stats.totalRooms}</strong> rooms configured and ready
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Delete Confirmation Dialog */}
      {showDeleteConfirm && (
        <div className="confirmation-modal-overlay">
          <div className="confirmation-modal">
            <div className="modal-header">
              <h3>🗑️ Delete Seating Plan</h3>
              <button className="close-btn" onClick={cancelDeletePlan}>×</button>
            </div>
            <div className="modal-body">
              <p>Are you sure you want to delete this seating plan?</p>
              <p className="warning-text">⚠️ This action cannot be undone.</p>
            </div>
            <div className="modal-footer">
              <button className="btn-secondary" onClick={cancelDeletePlan}>Cancel</button>
              <button className="btn-danger-confirm" onClick={confirmDeletePlan}>Delete Plan</button>
            </div>
          </div>
        </div>
      )}

      <style>{`
        .confirmation-modal-overlay {
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background: rgba(0, 0, 0, 0.5);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 1000;
          backdrop-filter: blur(4px);
        }

        .confirmation-modal {
          background: white;
          border-radius: 12px;
          box-shadow: 0 10px 40px rgba(0, 0, 0, 0.3);
          max-width: 400px;
          width: 90%;
          overflow: hidden;
          animation: slideUp 0.3s ease;
        }

        @keyframes slideUp {
          from {
            transform: translateY(20px);
            opacity: 0;
          }
          to {
            transform: translateY(0);
            opacity: 1;
          }
        }

        .modal-header {
          background: linear-gradient(135deg, #ff6b6b 0%, #ee5a6f 100%);
          color: white;
          padding: 20px;
          display: flex;
          justify-content: space-between;
          align-items: center;
        }

        .modal-header h3 {
          margin: 0;
          font-size: 20px;
        }

        .close-btn {
          background: none;
          border: none;
          color: white;
          font-size: 28px;
          cursor: pointer;
          padding: 0;
          width: 30px;
          height: 30px;
          display: flex;
          align-items: center;
          justify-content: center;
          transition: transform 0.2s;
        }

        .close-btn:hover {
          transform: scale(1.2);
        }

        .modal-body {
          padding: 25px;
          color: #333;
        }

        .modal-body p {
          margin: 10px 0;
          font-size: 15px;
          line-height: 1.5;
        }

        .warning-text {
          color: #ff6b6b;
          font-weight: 600;
          margin-top: 15px;
        }

        .modal-footer {
          display: flex;
          gap: 10px;
          padding: 20px;
          background: #f8f9fa;
          border-top: 1px solid #e9ecef;
          justify-content: flex-end;
        }

        .btn-danger {
          background: #ff6b6b;
          color: white;
          border: none;
          padding: 8px 16px;
          border-radius: 6px;
          cursor: pointer;
          font-weight: 600;
          font-size: 14px;
          transition: all 0.3s;
        }

        .btn-danger:hover {
          background: #ff5252;
          transform: translateY(-2px);
          box-shadow: 0 4px 12px rgba(255, 107, 107, 0.3);
        }

        .btn-danger-confirm {
          background: #ff6b6b;
          color: white;
          border: none;
          padding: 10px 20px;
          border-radius: 6px;
          cursor: pointer;
          font-weight: 600;
          font-size: 15px;
          transition: all 0.3s;
        }

        .btn-danger-confirm:hover {
          background: #ff5252;
          box-shadow: 0 4px 12px rgba(255, 107, 107, 0.3);
        }

        .btn-secondary {
          background: #6c757d;
          color: white;
          border: none;
          padding: 10px 16px;
          border-radius: 6px;
          cursor: pointer;
          font-weight: 600;
          font-size: 14px;
          transition: all 0.3s;
        }

        .btn-secondary:hover {
          background: #5a6268;
        }
      `}</style>
    </div>
  );
};

export default Dashboard;
