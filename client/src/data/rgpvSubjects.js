/**
 * RGPV B.Tech Subject Codes & Names
 * Organized by branch and semester
 * Format: { subjectCode: subjectName }
 */

export const RGPV_SUBJECTS = {
  // Common subjects for all branches
  COMMON: {
    'BT-101': 'Engineering Chemistry',
    'BT-102': 'Mathematics-I',
    'BT-103': 'English for Communication',
    'BT-104': 'Basic Electrical & Electronics Engineering',
    'BT-105': 'Engineering Graphics',
    'BT-106': 'Manufacturing Practices',
    'BT-107': 'Evaluation of Internship-I',
    'BT-108': 'Rural Outreach',
    'BT-201': 'Engineering Physics',
    'BT-202': 'Mathematics-II',
    'BT-203': 'Basic Mechanical Engineering',
    'BT-204': 'Basic Civil Engineering & Mechanics',
    'BT-205': 'Basic Computer Engineering',
    'BT-206': 'Language Lab & Seminars',
    'BT-301': 'Mathematics-III',
    'BT-401': 'Mathematics-III',
    'BT-407': 'Internship-II / Evaluation',
    'BT-408': 'Cyber Security (Audit Course)',
    'BT-409I': 'Indian Knowledge System (Audit)',
    'ES-301': 'Energy & Environmental Engineering',
    'ES-401': 'Energy & Environmental Engineering',
    'NC-301': 'NSS/NCC',
    'NC-001': 'NSS/NCC',
  },

  // Computer Science Engineering (CSE)
  CS: {
    // 3rd Semester
    'CS-302': 'Discrete Structure',
    'CS-303': 'Data Structure',
    'CS-304': 'Digital Systems',
    'CS-305': 'Object Oriented Programming & Methodology',
    'CS-306': 'Computer Workshop',
    // 4th Semester
    'CS-402': 'Analysis & Design of Algorithms',
    'CS-403': 'Software Engineering',
    'CS-404': 'Computer Organization & Architecture',
    'CS-405': 'Operating Systems',
    'CS-406': 'Programming Practices',
    // 5th Semester
    'CS-501': 'Theory of Computation',
    'CS-502': 'Database Management Systems',
    'CS-503': 'Departmental Elective (Data Analytics/Pattern Recognition/Cyber Security)',
    'CS-504': 'Open Elective (Web Technology/OOP/DBMS)',
    'CS-505': 'Lab (Linux)',
    'CS-506': 'Lab (Python)',
    'CS-508': 'Minor Project-1',
    // 6th Semester
    'CS-601': 'Machine Learning',
    'CS-602': 'Computer Networks',
    'CS-603': 'Departmental Elective (Advanced CA/Compiler Design/Graphics)',
    'CS-604': 'Open Elective (Knowledge Management/Project Management)',
    'CS-605': 'Data Analytics Lab',
    'CS-608': 'Minor Project-2',
    // 7th Semester
    'CS-701': 'Software Architectures',
    'CS-702': 'Departmental Elective (AI/Deep Learning/Big Data)',
    'CS-703': 'Open Elective (Cryptography/Data Mining/Agile)',
    'CS-706': 'Major Project-I',
    // 8th Semester
    'CS-802': 'Major Project-II',
    'CS-805': 'Major Project-II',
  },

  // Electronics & Communication Engineering (EC)
  EC: {
    // 3rd Semester
    'EC-302': 'Electronic Measurement & Instrumentation',
    'EC-303': 'Digital System Design',
    'EC-304': 'Electronic Devices',
    'EC-305': 'Network Analysis',
    'EC-306': 'EMI Lab',
    // 4th Semester
    'EC-402': 'Signals & Systems',
    'EC-403': 'Analog Communication',
    'EC-404': 'Control System',
    'EC-405': 'Analog Circuits',
    'EC-406': 'Simulation Lab',
    // 5th Semester
    'EC-501': 'Microprocessor & its Application',
    'EC-502': 'Digital Communication',
    'EC-503': 'Departmental Elective (CNTI/Mobile Communication/Control System)',
    'EC-505': 'CNTL Lab',
    'EC-506': 'Matlab Programming',
    'EC-508': 'Minor Project-1',
    // 6th Semester
    'EC-601': 'Digital Signal Processing',
    'EC-602': 'Antennas and Wave Propagation',
    'EC-603': 'Departmental Elective (Data Communication/CMOS/Satellite)',
    'EC-604': 'Open Elective (Microcontroller/Biomedical/Power Electronics)',
    'EC-605': 'Data Communication Lab',
    'EC-606': 'Microcontroller & Embedded System',
    'EC-608': 'Minor Project-2',
    // 7th Semester
    'EC-701': 'VLSI Design',
    'EC-702': 'Departmental Elective (Microwave/Information Theory/Nano Electronics)',
    'EC-704': 'Microwave Lab',
    'EC-705': 'I.O.T. Lab',
    'EC-706': 'Major Project-I',
    // 8th Semester
    'EC-801': 'Optical Fibre Communication',
    'EC-802': 'Departmental Elective (AI & Signal Processing/5G)',
    'EC-803': 'Open Elective (Wireless Network/DIP/Speech Processing)',
    'EC-805': 'Major Project-II',
  },

  // Electrical & Electronics Engineering (EX)
  EX: {
    // 3rd Semester
    'EX-302': 'Signals & Systems',
    'EX-303': 'Electrical Measurement & Measuring Instruments',
    'EX-304': 'Network Analysis',
    'EX-305': 'Analog Electronics',
    'EX-306': 'Computer Programming – I (Java)',
    // 4th Semester
    'EX-402': 'Electrical Machine-I',
    'EX-403': 'Digital Electronics & Logic Design',
    'EX-404': 'Power System-I',
    'EX-405': 'Control System',
    'EX-406': 'Computer Programming-II (Python)',
    // 5th Semester
    'EX-501': 'Electrical Machine-II',
    'EX-502': 'Power Electronics',
    'EX-503': 'Departmental Elective (Power Generation/Wind Solar/Renewable)',
    'EX-504': 'Open Elective (Industrial Electronics/EMT/Electrical Materials)',
    'EX-508': 'Minor Project-1',
    // 6th Semester
    'EX-601': 'Power System-II',
    'EX-602': 'Microprocessor & Microcontroller',
    'EX-605': 'Electronic Instrumentation Lab',
    'EX-606': 'Simulation Lab',
    'EX-608': 'Minor Project-II',
    // 7th Semester
    'EX-701': 'VLSI Design',
    'EX-702': 'Departmental Elective (Microwave/Information Theory/Nano Electronics)',
  },

  // Mechanical Engineering (ME)
  ME: {
    // 3rd Semester
    'ME-302': 'Thermodynamics',
    'ME-303': 'Materials Technology',
    'ME-304': 'Strength of Material',
    'ME-305': 'Manufacturing Process',
    'ME-306': 'Thermal Engg Lab',
    // 4th Semester
    'ME-402': 'Instrumentation & Control',
    'ME-403': 'Theory Of Machines',
    'ME-404': 'Fluid Mechanics',
    'ME-405': 'Manufacturing Technology',
    'ME-406': 'Software Lab',
    // 5th Semester
    'ME-501': 'I C Engines',
    'ME-502': 'Mechanical Vibration',
    'ME-503': 'Departmental Elective (Mechatronics/Dynamics of Machine/Alternate Fuels)',
    'ME-504': 'Open Elective (Industrial Engineering/TQM/FEA)',
    'ME-505': 'FEM/CFD Lab',
    'ME-506': 'Python',
    'ME-508': 'Minor Project-1',
    // 6th Semester
    'ME-601': 'Thermal Engineering and Gas Dynamics',
    'ME-602': 'Machine Component Design',
    'ME-603': 'Departmental Elective (Turbo Machinery/CAE/Product Design)',
    'ME-604': 'Open Elective (Robotics/Optimization/Renewable Energy)',
    'ME-605': 'CAD Lab',
    'ME-606': 'RDBMS',
    'ME-608': 'Minor Project-2',
    // 7th Semester
    'ME-701': 'Heat and Mass Transfer',
    'ME-702': 'Departmental Elective (Advance Machining/IoT/Power Plant/Advance Design)',
    'ME-704': 'CAD/CAM/CIM',
    'ME-705': 'MATLAB and R Programming',
    'ME-706': 'Major Project-I',
    // 8th Semester
    'ME-801': 'Refrigeration & Air Conditioning',
    'ME-802': 'Departmental Elective (Automobile/Tribology/Machine Tool/PPC)',
    'ME-803': 'Open Elective (Data Analytics/Energy Conservation/Entrepreneurship/MIS)',
    'ME-805': 'Major Project-II',
  },

  // Civil Engineering (CE)
  CE: {
    // 3rd Semester
    'CE-302': 'Construction Materials',
    'CE-303': 'Surveying',
    'CE-304': 'Building Planning & Architecture',
    'CE-305': 'Strength of Materials',
    'CE-306': 'Study of Historical Civil Engineering Practices',
    // 4th Semester
    'CE-402': 'Construction Technology',
    'CE-403': 'Structural Analysis-I',
    'CE-404': 'Transportation Engineering-I',
    'CE-405': 'Engineering Geology & Remote Sensing',
    'CE-406': 'Software Lab',
    // 5th Semester
    'CE-501': 'Fluid Mechanics I',
    'CE-502': 'Transportation Engg II',
    'CE-503': 'Departmental Elective (Structural Analysis-II/Construction Mgmt/Quantity Surveying)',
    'CE-504': 'Open Elective (Urban Planning/Remote Sensing/Renewable Energy)',
    'CE-505': 'Quantity Surveying & Costing',
    'CE-506': 'Material Testing Lab',
    'CE-508': 'Field Visit, Case Study and Seminar',
    // 6th Semester
    'CE-601': 'Structural Design and Drawing (RCC-I)',
    'CE-602': 'Environmental Engineering I',
    'CE-603': 'Departmental Elective (Water Resources/Precast/Advance Pavement)',
    'CE-604': 'Open Elective (Fluid Mechanics II/IPR/Environmental Impact)',
    'CE-605': 'Advance Surveying Lab',
    'CE-606': 'Non Destructive Testing Lab',
    'CE-608': 'Minor Project II',
    // 7th Semester
    'CE-701': 'Geotechnical Engineering',
    'CE-702': 'Departmental Elective (Prestressed Concrete/Environmental Engg-II/Structural Dynamics)',
    'CE-704': 'Prestressed Concrete Structures Lab',
    'CE-705': 'IoT Lab',
    'CE-706': 'Major Project-I',
    // 8th Semester
    'CE-801': 'Design of Steel Structures',
    'CE-802': 'Departmental Elective (Engineering Hydrology/Foundation/Bridge/Earthquake Design)',
    'CE-803': 'Open Elective (AI/Data Analytics/Retrofitting/Water Management)',
    'CE-805': 'Major Project-II',
  },
};

/**
 * Map branch codes to their full names for display
 */
export const BRANCH_NAMES = {
  CS: 'Computer Science Engineering',
  EC: 'Electronics & Communication Engineering',
  EX: 'Electrical & Electronics Engineering',
  ME: 'Mechanical Engineering',
  CE: 'Civil Engineering',
};

export default RGPV_SUBJECTS;
