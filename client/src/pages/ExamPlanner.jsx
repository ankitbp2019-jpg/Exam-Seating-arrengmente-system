import { useState, useEffect } from 'react';
import { useToast } from '../components/Toast';
import StudentEntry from './StudentEntry';
import SubjectEntry from './SubjectEntry';
import ExamScheduler from './ExamScheduler';
import SeatingPreview from '../components/SeatingPreview';
import RoomAllocation from './RoomAllocation';
import TimetableUploader from './TimetableUploader';

const ExamPlanner = () => {
  const { addToast } = useToast();
  const [currentStep, setCurrentStep] = useState(1);
  const [planId, setPlanId] = useState(null);
  const [useTimetableMode, setUseTimetableMode] = useState(false);
  
  // Data storage
  const [branches, setBranches] = useState([]);
  const [subjects, setSubjects] = useState({});
  const [scheduleData, setScheduleData] = useState(null);
  const [examMeta, setExamMeta] = useState({ examCenter: '', examType: 'Regular' });
  const [timetableData, setTimetableData] = useState(null);
  const [timetableScheduleRows, setTimetableScheduleRows] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [roomAllocation, setRoomAllocation] = useState(null);

  const handlePlanIdChange = (newPlanId) => {
    setPlanId(newPlanId);
  };

  const handleStep1Complete = (step1Data) => {
    const groupedBranches = step1Data.grouped || step1Data;
    const center = step1Data.examCenter || '';
    const type = step1Data.examType || 'Regular';
    
    setBranches(groupedBranches);
    setExamMeta({ examCenter: center, examType: type });
    setCurrentStep(2);
    addToast('Students saved. Now add subjects.', 'success');
  };

  const buildTimetableDateAnalysis = (timetable, branchesData = []) => {
    const scheduleRows = timetable?.matchedSchedule?.length > 0
      ? timetable.matchedSchedule
      : timetable?.entries || [];

    const dates = {};
    scheduleRows.forEach(entry => {
      const dateKey = entry.date || 'Unknown Date';
      if (!dates[dateKey]) {
        dates[dateKey] = {
          date: dateKey,
          branches: [],
          subjects: [],
          totalStudents: 0,
          seatsAvailable: 0
        };
      }

      const dateEntry = dates[dateKey];
      let existingBranch = dateEntry.branches.find(b => b.branchCode === entry.branchCode);
      
      if (!existingBranch) {
        // Look up the actual branch data to get correct rollRanges
        const fullBranchData = branchesData.find(b => b.branchCode === entry.branchCode);
        const rollRanges = fullBranchData?.rollRanges || entry.rollRanges || [];
        
        dateEntry.branches.push({
          branchCode: entry.branchCode,
          rollRanges: rollRanges
        });
      }

      if (entry.subjectCode && !dateEntry.subjects.some(s => s.subjectCode === entry.subjectCode)) {
        dateEntry.subjects.push({
          subjectCode: entry.subjectCode,
          subjectName: entry.subjectName || ''
        });
      }

      dateEntry.totalStudents += entry.totalStudents || 0;
    });

    return Object.values(dates);
  };

  const handleTimetableParsed = (timetable) => {
    setTimetableData(timetable);
    const scheduleRows = timetable.matchedSchedule && timetable.matchedSchedule.length > 0
      ? timetable.matchedSchedule
      : timetable.entries || [];
    
    // Store schedule rows with students arrays for later use in SeatingPreview
    setTimetableScheduleRows(scheduleRows);
    
    // Convert timetable entries to branches
    const branchMap = {};
    scheduleRows.forEach(entry => {
      if (!branchMap[entry.branchCode]) {
        branchMap[entry.branchCode] = {
          branchCode: entry.branchCode,
          totalStudents: entry.totalStudents || 0,
          rollRanges: Array.isArray(entry.rollRanges) ? [...entry.rollRanges] : [],
          entries: [entry]
        };
      } else {
        branchMap[entry.branchCode].totalStudents += entry.totalStudents || 0;
        if (Array.isArray(entry.rollRanges)) {
          branchMap[entry.branchCode].rollRanges = [
            ...branchMap[entry.branchCode].rollRanges,
            ...entry.rollRanges
          ];
        }
        branchMap[entry.branchCode].entries.push(entry);
      }
    });
    
    const groupedBranches = Object.values(branchMap).map(branch => ({
      ...branch,
      rollRanges: branch.rollRanges || []
    }));
    setBranches(groupedBranches);
    
    // Convert to subjects format
    const subjectsByBranch = {};
    scheduleRows.forEach(entry => {
      if (!subjectsByBranch[entry.branchCode]) {
        subjectsByBranch[entry.branchCode] = [];
      }
      const subjectId = entry.subjectCode || `${entry.branchCode}${Math.floor(Math.random() * 900) + 100}`;
      if (!subjectsByBranch[entry.branchCode].some(s => s.code === subjectId)) {
        subjectsByBranch[entry.branchCode].push({
          id: Date.now() + Math.random(),
          code: subjectId,
          name: entry.subjectName || 'Unknown Subject'
        });
      }
    });
    
    setSubjects(subjectsByBranch);
    setCurrentStep(5); // Go to Room Allocation
    addToast('Timetable parsed! Proceed to room allocation.', 'success');
  };

  const handleRoomAllocationComplete = (allocation) => {
    const dateAnalysis = buildTimetableDateAnalysis(timetableData || {}, branches);
    const previewData = {
      ...allocation,
      rooms: allocation.rooms,
      branches,
      subjects,
      dateAnalysis,
      timetableScheduleRows,
      examCenter: examMeta.examCenter,
      examType: examMeta.examType
    };

    setRoomAllocation(previewData);
    setRooms(allocation.rooms);
    setCurrentStep(4); // Go to Preview
    addToast('Room allocation complete!', 'success');
  };

  const handleStep2Complete = (subjectsData) => {
    setSubjects(subjectsData);
    setCurrentStep(3);
    addToast('Subjects saved. Now schedule dates.', 'success');
  };

  const handleStep3Complete = (data) => {
    setScheduleData({
      branches: data.branches,
      subjects: data.subjects,
      schedule: data.schedule,
      rooms: data.rooms,
      dateAnalysis: data.dateAnalysis,
      examCenter: examMeta.examCenter,
      examType: examMeta.examType
    });
    setCurrentStep(4);
    addToast('Schedule complete! Preview seating arrangement.', 'success');
  };

  const handleReset = () => {
    if (confirm('Clear all data and start over?')) {
      setPlanId(null);
      setBranches([]);
      setSubjects({});
      setScheduleData(null);
      setExamMeta({ examCenter: '', examType: 'Regular' });
      setCurrentStep(1);
      
      addToast('All data cleared', 'info');
    }
  };

  const handleSaveComplete = async (savedPlan) => {
    addToast('Plan saved successfully!', 'success');
  };

  const handleResetTimetable = () => {
    setUseTimetableMode(false);
    setTimetableData(null);
    setCurrentStep(1);
  };

  const goToStep = (step) => {
    if (step === 1) setCurrentStep(1);
    else if (step === 2 && branches.length > 0) setCurrentStep(2);
    else if (step === 3 && Object.keys(subjects).length > 0) setCurrentStep(3);
    else if (step === 4 && (scheduleData || roomAllocation)) setCurrentStep(4);
    else if (step === 5 && branches.length > 0) setCurrentStep(5);
  };

  return (
    <div className="exam-planner">
      {/* Mode Selector */}
      <div className="mode-selector">
        <label>Exam Planning Mode:</label>
        <div className="mode-buttons">
          <button 
            className={!useTimetableMode ? 'active' : ''}
            onClick={() => { setUseTimetableMode(false); setCurrentStep(1); }}
          >
            Manual Entry
          </button>
          <button 
            className={useTimetableMode ? 'active' : ''}
            onClick={() => { setUseTimetableMode(true); setCurrentStep(1); }}
          >
            Upload Timetable
          </button>
        </div>
      </div>

      {/* Progress Steps */}
      <div className="progress-steps">
        {useTimetableMode ? (
          <>
            <div className={`step ${currentStep === 1 ? 'active' : ''} ${timetableData ? 'completed' : ''}`}
                 onClick={() => goToStep(1)}>
              <span className="step-number">1</span>
              <span className="step-label">Upload Timetable</span>
            </div>
            <div className="step-connector"></div>
            <div className={`step ${currentStep === 5 ? 'active' : ''} ${roomAllocation ? 'completed' : ''}`}
                 onClick={() => goToStep(5)}>
              <span className="step-number">2</span>
              <span className="step-label">Room Allocation</span>
            </div>
            <div className="step-connector"></div>
            <div className={`step ${currentStep === 4 ? 'active' : ''}`}>
              <span className="step-number">3</span>
              <span className="step-label">Preview</span>
            </div>
          </>
        ) : (
          <>
            <div className={`step ${currentStep === 1 ? 'active' : ''} ${branches.length > 0 ? 'completed' : ''}`}
                 onClick={() => goToStep(1)}>
              <span className="step-number">1</span>
              <span className="step-label">Students</span>
            </div>
            <div className="step-connector"></div>
            <div className={`step ${currentStep === 2 ? 'active' : ''} ${Object.keys(subjects).length > 0 ? 'completed' : ''}`}
                 onClick={() => goToStep(2)}>
              <span className="step-number">2</span>
              <span className="step-label">Subjects</span>
            </div>
            <div className="step-connector"></div>
            <div className={`step ${currentStep === 3 ? 'active' : ''} ${scheduleData ? 'completed' : ''}`}
                 onClick={() => goToStep(3)}>
              <span className="step-number">3</span>
              <span className="step-label">Schedule</span>
            </div>
            <div className="step-connector"></div>
            <div className={`step ${currentStep === 4 ? 'active' : ''}`}>
              <span className="step-number">4</span>
              <span className="step-label">Preview</span>
            </div>
          </>
        )}
      </div>

      {/* Step Content */}
      <div className="step-content">
        {useTimetableMode ? (
          <>
            {currentStep === 1 && (
              <TimetableUploader 
                onTimetableParsed={handleTimetableParsed}
                branches={branches}
              />
            )}

            {currentStep === 5 && (
              <RoomAllocation 
                branches={branches}
                onAllocationComplete={handleRoomAllocationComplete}
                onBack={() => setCurrentStep(1)}
              />
            )}

            {currentStep === 4 && roomAllocation && (
              <SeatingPreview 
                data={roomAllocation}
                allocations={roomAllocation?.allocations || []}
                onBack={() => setCurrentStep(5)}
                onReset={handleResetTimetable}
                onSave={handleSaveComplete}
                planId={planId}
              />
            )}
          </>
        ) : (
          <>
            {currentStep === 1 && (
              <StudentEntry 
                onNext={handleStep1Complete}
                onPlanIdChange={handlePlanIdChange}
                planId={planId}
              />
            )}

            {currentStep === 2 && (
              <SubjectEntry 
                branches={branches}
                onNext={handleStep2Complete}
                onBack={() => setCurrentStep(1)}
                planId={planId}
              />
            )}

            {currentStep === 3 && (
              <ExamScheduler 
                branches={branches}
                subjects={subjects}
                onNext={handleStep3Complete}
                onBack={() => setCurrentStep(2)}
                planId={planId}
              />
            )}

            {currentStep === 4 && scheduleData && (
              <SeatingPreview 
                data={scheduleData}
                allocations={scheduleData?.allocations || []}
                onBack={() => setCurrentStep(3)}
                onReset={handleReset}
                onSave={handleSaveComplete}
                planId={planId}
              />
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default ExamPlanner;
