const bcrypt = require('bcryptjs');
const { getDb, queryAll, queryOne, runSql, persist, isPostgres } = require('./db');

const CATEGORIES = [
  { name: 'Engineering Entrance', slug: 'engineering-entrance', display_order: 1 },
  { name: 'Medical Entrance', slug: 'medical-entrance', display_order: 2 },
  { name: 'UPSC & Civil Services', slug: 'upsc-civil-services', display_order: 3 },
  { name: 'SSC', slug: 'ssc', display_order: 4 },
  { name: 'Railways / RRB', slug: 'railways-rrb', display_order: 5 },
  { name: 'Banking & Insurance', slug: 'banking-insurance', display_order: 6 },
  { name: 'State Government', slug: 'state-government', display_order: 7 },
  { name: 'Police & Defence', slug: 'police-defence', display_order: 8 },
  { name: 'Teaching & Education', slug: 'teaching-education', display_order: 9 },
  { name: 'Management & University', slug: 'management-university', display_order: 10 },
  { name: 'School Boards', slug: 'school-boards', display_order: 11 },
  { name: 'Other Govt & Professional', slug: 'other-govt-professional', display_order: 12 },
  { name: 'Private Assessments (not public exams)', slug: 'private-assessments', display_order: 13 }
];

function slugify(str) {
  return str.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

const DEFAULT_SYLLABI = {
  'Engineering Entrance': [
    { name: 'Physics', topics: ['Mechanics', 'Thermodynamics', 'Electrodynamics', 'Optics', 'Modern Physics'] },
    { name: 'Chemistry', topics: ['Physical Chemistry', 'Organic Chemistry', 'Inorganic Chemistry'] },
    { name: 'Mathematics', topics: ['Algebra', 'Calculus', 'Coordinate Geometry', 'Trigonometry', 'Probability'] }
  ],
  'Medical Entrance': [
    { name: 'Biology', topics: ['Human Physiology', 'Genetics & Evolution', 'Cell Biology', 'Plant Physiology', 'Ecology'] },
    { name: 'Physics', topics: ['Mechanics', 'Electrostatics', 'Optics', 'Modern Physics'] },
    { name: 'Chemistry', topics: ['Organic Chemistry', 'Inorganic Chemistry', 'Chemical Bonding', 'Thermodynamics'] }
  ],
  'UPSC & Civil Services': [
    { name: 'General Studies', topics: ['Indian Polity & Constitution', 'Modern Indian History', 'Indian Economy', 'Geography & Environment', 'Science & Technology'] },
    { name: 'CSAT & Aptitude', topics: ['Reading Comprehension', 'Logical Reasoning', 'Quantitative Numeracy'] },
    { name: 'Current Affairs & Essay', topics: ['National & International Events', 'Governance & Ethics', 'Essay Writing'] }
  ],
  'SSC': [
    { name: 'Quantitative Aptitude', topics: ['Percentages & Ratios', 'Time & Work', 'Algebra & Geometry', 'Trigonometry', 'Data Interpretation'] },
    { name: 'General Intelligence', topics: ['Analogy & Classification', 'Coding-Decoding', 'Syllogism', 'Non-Verbal Reasoning'] },
    { name: 'English & General Awareness', topics: ['Grammar & Vocabulary', 'Reading Comprehension', 'Static GK & Polity', 'Current Affairs'] }
  ],
  'Railways / RRB': [
    { name: 'Mathematics', topics: ['Number System', 'Profit & Loss', 'Time, Speed & Distance', 'Mensuration'] },
    { name: 'General Intelligence', topics: ['Number Series', 'Venn Diagrams', 'Data Sufficiency', 'Puzzles'] },
    { name: 'General Science & Awareness', topics: ['Physics & Chemistry Basics', 'Life Sciences', 'Indian Railways & Current Affairs'] }
  ],
  'Banking & Insurance': [
    { name: 'Quantitative Aptitude', topics: ['Data Interpretation', 'Simplification & Approximation', 'Quadratic Equations', 'Arithmetic Word Problems'] },
    { name: 'Reasoning Ability', topics: ['Seating Arrangement', 'Puzzles', 'Inequalities', 'Blood Relations'] },
    { name: 'English & Financial Awareness', topics: ['Cloze Test', 'Error Spotting', 'Banking & RBI Policies', 'Insurance & Current Affairs'] }
  ],
  'State Government': [
    { name: 'General Studies', topics: ['State History & Culture', 'Indian Polity', 'State Economy & Schemes', 'Geography'] },
    { name: 'Aptitude & Mental Ability', topics: ['Logical Reasoning', 'Data Interpretation', 'Basic Numeracy'] }
  ],
  'Police & Defence': [
    { name: 'Mathematics & Aptitude', topics: ['Arithmetic', 'Algebra', 'Trigonometry', 'Mensuration'] },
    { name: 'General Ability & English', topics: ['Grammar & Comprehension', 'Physics & General Science', 'History & Polity', 'Defence Current Affairs'] }
  ],
  'Teaching & Education': [
    { name: 'Child Development & Pedagogy', topics: ['Learning Theories', 'Inclusive Education', 'Assessment & Evaluation'] },
    { name: 'Language & Subject Knowledge', topics: ['Language I & II Comprehension', 'Pedagogical Issues', 'Core Subject Content'] }
  ],
  'Management & University': [
    { name: 'Quantitative Ability', topics: ['Arithmetic', 'Algebra', 'Geometry', 'Number Theory'] },
    { name: 'Verbal Ability & Reading', topics: ['Reading Comprehension', 'Para Jumbles', 'Critical Reasoning'] },
    { name: 'Data Interpretation & Logic', topics: ['Caselets & Charts', 'Logical Puzzles', 'Decision Making'] }
  ],
  'School Boards': [
    { name: 'Mathematics', topics: ['Algebra', 'Geometry', 'Trigonometry', 'Statistics & Probability'] },
    { name: 'Science', topics: ['Physics', 'Chemistry', 'Biology'] },
    { name: 'Languages & Social Science', topics: ['English Literature & Grammar', 'History & Civics', 'Geography & Economics'] }
  ],
  'Other Govt & Professional': [
    { name: 'Core Domain Knowledge', topics: ['Constitutional & Legal Framework', 'Domain Principles', 'Applied Ethics'] },
    { name: 'General Aptitude', topics: ['Analytical Reasoning', 'Quantitative Skills', 'Communication'] }
  ],
  'Private Assessments (not public exams)': [
    { name: 'Aptitude & Problem Solving', topics: ['Quantitative Aptitude', 'Logical Reasoning', 'Verbal Ability'] },
    { name: 'Technical & Coding', topics: ['Data Structures & Algorithms', 'SQL & Databases', 'Core CS Fundamentals'] }
  ]
};

// Exact 141 exams matching the 13 categories and counts
const EXAMS_RAW = [
  // 1. Engineering Entrance (16)
  { name: 'JEE Main', category: 'Engineering Entrance', org: 'NTA / State bodies', level: 'Intermediate', qual: 'Intermediate', region: 'All India', desc: 'National-level engineering entrance exam for NITs, IIITs, and CFTIs.', related: ['jee-advanced', 'eapcet-eamcet', 'ap-eapcet', 'ts-eapcet'] },
  { name: 'JEE Advanced', category: 'Engineering Entrance', org: 'IITs', level: 'Intermediate', qual: 'Intermediate', region: 'All India', desc: 'Premier engineering entrance examination for admission to Indian Institutes of Technology.', related: ['jee-main', 'bitsat'] },
  { name: 'EAPCET / EAMCET', category: 'Engineering Entrance', org: 'State CET Cells', level: 'Intermediate', qual: 'Intermediate', region: 'All India', desc: 'Combined state engineering, agriculture, and pharmacy common entrance test.', related: ['ap-eapcet', 'ts-eapcet', 'jee-main'] },
  { name: 'AP EAPCET', category: 'Engineering Entrance', org: 'APSCHE / JNTU', level: 'Intermediate', qual: 'Intermediate', region: 'Andhra Pradesh', desc: 'Andhra Pradesh Engineering, Agriculture and Pharmacy Common Entrance Test.', related: ['ts-eapcet', 'jee-main'] },
  { name: 'TS EAPCET', category: 'Engineering Entrance', org: 'TGCHE / JNTUH', level: 'Intermediate', qual: 'Intermediate', region: 'Telangana', desc: 'Telangana State Engineering, Agriculture and Medical Common Entrance Test.', related: ['ap-eapcet', 'jee-main'] },
  { name: 'BITSAT', category: 'Engineering Entrance', org: 'BITS Pilani', level: 'Intermediate', qual: 'Intermediate', region: 'All India', desc: 'Computer-based admission test for Birla Institute of Technology and Science campuses.' },
  { name: 'VITEEE', category: 'Engineering Entrance', org: 'VIT University', level: 'Intermediate', qual: 'Intermediate', region: 'All India', desc: 'Vellore Institute of Technology Engineering Entrance Examination.' },
  { name: 'SRMJEEE', category: 'Engineering Entrance', org: 'SRMIST', level: 'Intermediate', qual: 'Intermediate', region: 'All India', desc: 'SRM Joint Engineering Entrance Examination for B.Tech programmes.' },
  { name: 'COMEDK UGET', category: 'Engineering Entrance', org: 'COMEDK', level: 'Intermediate', qual: 'Intermediate', region: 'All India', desc: 'Consortium of Medical, Engineering and Dental Colleges of Karnataka Under Graduate Entrance Test.' },
  { name: 'MHT CET', category: 'Engineering Entrance', org: 'State CET Cell Maharashtra', level: 'Intermediate', qual: 'Intermediate', region: 'All India', desc: 'Maharashtra Common Entrance Test for engineering and pharmacy.' },
  { name: 'WBJEE', category: 'Engineering Entrance', org: 'WBJEEB', level: 'Intermediate', qual: 'Intermediate', region: 'All India', desc: 'West Bengal Joint Entrance Examination for engineering and technology.' },
  { name: 'KCET', category: 'Engineering Entrance', org: 'KEA', level: 'Intermediate', qual: 'Intermediate', region: 'All India', desc: 'Karnataka Common Entrance Test for professional undergraduate courses.' },
  { name: 'GATE', category: 'Engineering Entrance', org: 'IITs / IISc', level: 'Graduate', qual: 'B.E. / B.Tech', region: 'All India', desc: 'Graduate Aptitude Test in Engineering for M.Tech admissions and PSU recruitment.' },
  { name: 'MET (Manipal)', category: 'Engineering Entrance', org: 'MAHE', level: 'Intermediate', qual: 'Intermediate', region: 'All India', desc: 'Manipal Entrance Test for engineering and technology programmes.' },
  { name: 'KIITEE', category: 'Engineering Entrance', org: 'KIIT University', level: 'Intermediate', qual: 'Intermediate', region: 'All India', desc: 'Kalinga Institute of Industrial Technology Entrance Examination.' },
  { name: 'AP POLYCET', category: 'Engineering Entrance', org: 'SBTET AP', level: 'Secondary', qual: '10th Pass', region: 'Andhra Pradesh', desc: 'Andhra Pradesh Polytechnic Common Entrance Test for diploma courses.' },

  // 2. Medical Entrance (5)
  { name: 'NEET UG', category: 'Medical Entrance', org: 'NTA', level: 'Intermediate', qual: 'Intermediate (PCB)', region: 'All India', desc: 'National Eligibility cum Entrance Test for MBBS, BDS, and AYUSH courses.' },
  { name: 'NEET PG', category: 'Medical Entrance', org: 'NBEMS', level: 'Postgraduate', qual: 'MBBS', region: 'All India', desc: 'National Eligibility cum Entrance Test for postgraduate MD/MS medical seats.' },
  { name: 'INI-CET', category: 'Medical Entrance', org: 'AIIMS New Delhi', level: 'Postgraduate', qual: 'MBBS', region: 'All India', desc: 'Institute of National Importance Combined Entrance Test for AIIMS, JIPMER, PGIMER.' },
  { name: 'NEET MDS', category: 'Medical Entrance', org: 'NBEMS', level: 'Postgraduate', qual: 'BDS', region: 'All India', desc: 'National Eligibility cum Entrance Test for Master of Dental Surgery.' },
  { name: 'AIIMS B.Sc Nursing', category: 'Medical Entrance', org: 'AIIMS New Delhi', level: 'Intermediate', qual: 'Intermediate (PCB)', region: 'All India', desc: 'Entrance exam for B.Sc. (Hons.) Nursing and Paramedical programmes at AIIMS.' },

  // 3. UPSC & Civil Services (8)
  { name: 'UPSC Civil Services Exam', category: 'UPSC & Civil Services', org: 'UPSC', level: 'Graduate', qual: 'Graduate', region: 'All India', desc: 'Premier civil services examination for IAS, IPS, IFS, and allied central services.' },
  { name: 'CDS', category: 'UPSC & Civil Services', org: 'UPSC', level: 'Graduate', qual: 'Graduate', region: 'All India', desc: 'Combined Defence Services Examination for IMA, INA, AFA, and OTA.' },
  { name: 'NDA', category: 'UPSC & Civil Services', org: 'UPSC', level: 'Intermediate', qual: 'Intermediate', region: 'All India', desc: 'National Defence Academy & Naval Academy Examination for officer cadets.' },
  { name: 'CAPF AC', category: 'UPSC & Civil Services', org: 'UPSC', level: 'Graduate', qual: 'Graduate', region: 'All India', desc: 'Central Armed Police Forces Assistant Commandants Examination.' },
  { name: 'Engineering Services Exam', category: 'UPSC & Civil Services', org: 'UPSC', level: 'Graduate', qual: 'B.E. / B.Tech', region: 'All India', desc: 'UPSC ESE / IES for Group A engineering services in central government.' },
  { name: 'Combined Medical Services', category: 'UPSC & Civil Services', org: 'UPSC', level: 'Graduate', qual: 'MBBS', region: 'All India', desc: 'UPSC CMS recruitment for medical officers in central health services and railways.' },
  { name: 'EPFO Recruitment (UPSC)', category: 'UPSC & Civil Services', org: 'UPSC', level: 'Graduate', qual: 'Graduate', region: 'All India', desc: 'UPSC recruitment for Enforcement Officer / Accounts Officer and APFC in EPFO.' },
  { name: 'UPSC Geo-Scientist', category: 'UPSC & Civil Services', org: 'UPSC', level: 'Postgraduate', qual: 'M.Sc. Geology/Chemistry', region: 'All India', desc: 'Combined Geo-Scientist Examination for Geological Survey of India.' },

  // 4. SSC (9)
  { name: 'SSC CGL', category: 'SSC', org: 'SSC', level: 'Graduate', qual: 'Graduate', region: 'All India', desc: 'Combined Graduate Level Examination for Group B and C central ministries.' },
  { name: 'SSC CHSL', category: 'SSC', org: 'SSC', level: 'Intermediate', qual: '12th Pass', region: 'All India', desc: 'Combined Higher Secondary Level Examination for LDC, JSA, and DEO posts.' },
  { name: 'SSC MTS', category: 'SSC', org: 'SSC', level: 'Secondary', qual: '10th Pass', region: 'All India', desc: 'Multi-Tasking (Non-Technical) Staff and Havaldar Examination.' },
  { name: 'SSC GD Constable', category: 'SSC', org: 'SSC', level: 'Secondary', qual: '10th Pass', region: 'All India', desc: 'Constable (GD) in CAPFs, SSF, and Rifleman (GD) in Assam Rifles.' },
  { name: 'SSC CPO', category: 'SSC', org: 'SSC', level: 'Graduate', qual: 'Graduate', region: 'All India', desc: 'Sub-Inspector in Delhi Police and Central Armed Police Forces Examination.' },
  { name: 'SSC JE', category: 'SSC', org: 'SSC', level: 'Graduate', qual: 'Diploma / B.Tech', region: 'All India', desc: 'Junior Engineer (Civil, Mechanical, Electrical) Examination.' },
  { name: 'SSC Stenographer', category: 'SSC', org: 'SSC', level: 'Intermediate', qual: '12th Pass', region: 'All India', desc: 'Stenographer Grade C and Grade D Examination for central departments.' },
  { name: 'SSC Selection Post', category: 'SSC', org: 'SSC', level: 'Graduate', qual: '10th / 12th / Graduate', region: 'All India', desc: 'Phase-wise recruitment for specialized posts across central ministries.' },
  { name: 'SSC JHT', category: 'SSC', org: 'SSC', level: 'Postgraduate', qual: 'Master Degree', region: 'All India', desc: 'Junior Hindi Translator, Junior Translator, and Senior Hindi Translator Exam.' },

  // 5. Railways / RRB (7)
  { name: 'RRB NTPC', category: 'Railways / RRB', org: 'Railway Recruitment Board', level: 'Graduate', qual: '12th / Graduate', region: 'All India', desc: 'Non-Technical Popular Categories recruitment for Station Master, Clerk, Guard.' },
  { name: 'RRB Group D', category: 'Railways / RRB', org: 'Railway Recruitment Board', level: 'Secondary', qual: '10th Pass / ITI', region: 'All India', desc: 'Level-1 posts across Indian Railways zones.' },
  { name: 'RRB ALP', category: 'Railways / RRB', org: 'Railway Recruitment Board', level: 'Secondary', qual: '10th + ITI / Diploma', region: 'All India', desc: 'Assistant Loco Pilot recruitment across Indian Railways.' },
  { name: 'RRB JE', category: 'Railways / RRB', org: 'Railway Recruitment Board', level: 'Graduate', qual: 'Diploma / B.E.', region: 'All India', desc: 'Junior Engineer, DMS, and CMA recruitment in Indian Railways.' },
  { name: 'RRB Technician', category: 'Railways / RRB', org: 'Railway Recruitment Board', level: 'Secondary', qual: '10th + ITI / B.Sc', region: 'All India', desc: 'Technician Grade I Signal and Grade III recruitment.' },
  { name: 'RPF Constable', category: 'Railways / RRB', org: 'Railway Protection Force', level: 'Secondary', qual: '10th Pass', region: 'All India', desc: 'Constable recruitment in Railway Protection Force and RPSF.' },
  { name: 'RPF SI', category: 'Railways / RRB', org: 'Railway Protection Force', level: 'Graduate', qual: 'Graduate', region: 'All India', desc: 'Sub-Inspector recruitment in Railway Protection Force.' },

  // 6. Banking & Insurance (14)
  { name: 'IBPS PO', category: 'Banking & Insurance', org: 'IBPS', level: 'Graduate', qual: 'Graduate', region: 'All India', desc: 'Probationary Officer / Management Trainee recruitment for public sector banks.' },
  { name: 'IBPS Clerk', category: 'Banking & Insurance', org: 'IBPS', level: 'Graduate', qual: 'Graduate', region: 'All India', desc: 'Clerical cadre recruitment across participating public sector banks.' },
  { name: 'IBPS SO', category: 'Banking & Insurance', org: 'IBPS', level: 'Graduate', qual: 'Specialized Degree', region: 'All India', desc: 'Specialist Officer (IT, Law, Agriculture, HR, Marketing) recruitment.' },
  { name: 'IBPS RRB PO', category: 'Banking & Insurance', org: 'IBPS', level: 'Graduate', qual: 'Graduate', region: 'All India', desc: 'Officer Scale-I recruitment in Regional Rural Banks.' },
  { name: 'IBPS RRB Clerk', category: 'Banking & Insurance', org: 'IBPS', level: 'Graduate', qual: 'Graduate', region: 'All India', desc: 'Office Assistant (Multipurpose) recruitment in Regional Rural Banks.' },
  { name: 'SBI PO', category: 'Banking & Insurance', org: 'State Bank of India', level: 'Graduate', qual: 'Graduate', region: 'All India', desc: 'Probationary Officer recruitment in State Bank of India.' },
  { name: 'SBI Clerk', category: 'Banking & Insurance', org: 'State Bank of India', level: 'Graduate', qual: 'Graduate', region: 'All India', desc: 'Junior Associate (Customer Support & Sales) in State Bank of India.' },
  { name: 'SBI SO', category: 'Banking & Insurance', org: 'State Bank of India', level: 'Graduate', qual: 'Specialized Degree', region: 'All India', desc: 'Specialist Cadre Officer recruitment at State Bank of India.' },
  { name: 'RBI Grade B', category: 'Banking & Insurance', org: 'Reserve Bank of India', level: 'Graduate', qual: 'Graduate (60%)', region: 'All India', desc: 'Officer in Grade B (General, DEPR, DSIM) at Reserve Bank of India.' },
  { name: 'RBI Assistant', category: 'Banking & Insurance', org: 'Reserve Bank of India', level: 'Graduate', qual: 'Graduate', region: 'All India', desc: 'Assistant cadre recruitment across RBI regional offices.' },
  { name: 'NABARD Grade A', category: 'Banking & Insurance', org: 'NABARD', level: 'Graduate', qual: 'Graduate', region: 'All India', desc: 'Assistant Manager in Grade A (RDBS) at NABARD.' },
  { name: 'SEBI Grade A', category: 'Banking & Insurance', org: 'SEBI', level: 'Postgraduate', qual: 'Master / B.Tech / LLB', region: 'All India', desc: 'Officer Grade A (Assistant Manager) at Securities and Exchange Board of India.' },
  { name: 'LIC AAO', category: 'Banking & Insurance', org: 'LIC of India', level: 'Graduate', qual: 'Graduate', region: 'All India', desc: 'Assistant Administrative Officer recruitment at Life Insurance Corporation.' },
  { name: 'NIACL AO', category: 'Banking & Insurance', org: 'NIACL', level: 'Graduate', qual: 'Graduate', region: 'All India', desc: 'Administrative Officer (Generalist & Specialist) at New India Assurance.' },

  // 7. State Government (10)
  { name: 'APPSC Group 1', category: 'State Government', org: 'APPSC', level: 'Graduate', qual: 'Graduate', region: 'Andhra Pradesh', desc: 'Andhra Pradesh Public Service Commission Group-I Services for Deputy Collector, DSP.' },
  { name: 'APPSC Group 2', category: 'State Government', org: 'APPSC', level: 'Graduate', qual: 'Graduate', region: 'Andhra Pradesh', desc: 'APPSC Group-II Services for Municipal Commissioner, Sub-Registrar, ASO.' },
  { name: 'APPSC Group 4', category: 'State Government', org: 'APPSC', level: 'Graduate', qual: 'Graduate', region: 'Andhra Pradesh', desc: 'APPSC Group-IV Junior Assistant and Revenue department recruitment.' },
  { name: 'TGPSC Group 1', category: 'State Government', org: 'TGPSC', level: 'Graduate', qual: 'Graduate', region: 'Telangana', desc: 'Telangana Public Service Commission Group-I gazetted officer services.' },
  { name: 'TGPSC Group 2', category: 'State Government', org: 'TGPSC', level: 'Graduate', qual: 'Graduate', region: 'Telangana', desc: 'TGPSC Group-II executive and non-executive state posts.' },
  { name: 'TGPSC Group 4', category: 'State Government', org: 'TGPSC', level: 'Graduate', qual: 'Graduate', region: 'Telangana', desc: 'TGPSC Group-IV Junior Assistant and Junior Accountant recruitment.' },
  { name: 'UPPSC PCS', category: 'State Government', org: 'UPPSC', level: 'Graduate', qual: 'Graduate', region: 'All India', desc: 'Uttar Pradesh Combined State / Upper Subordinate Services.' },
  { name: 'BPSC CCE', category: 'State Government', org: 'BPSC', level: 'Graduate', qual: 'Graduate', region: 'All India', desc: 'Bihar Public Service Commission Combined Competitive Examination.' },
  { name: 'MPSC Rajyaseva', category: 'State Government', org: 'MPSC', level: 'Graduate', qual: 'Graduate', region: 'All India', desc: 'Maharashtra Public Service Commission State Services Examination.' },
  { name: 'TNPSC Group 1', category: 'State Government', org: 'TNPSC', level: 'Graduate', qual: 'Graduate', region: 'All India', desc: 'Tamil Nadu Public Service Commission Combined Civil Services-I.' },

  // 8. Police & Defence (13)
  { name: 'AFCAT', category: 'Police & Defence', org: 'Indian Air Force', level: 'Graduate', qual: 'Graduate', region: 'All India', desc: 'Air Force Common Admission Test for Flying and Ground Duty branches.' },
  { name: 'Agniveer Vayu', category: 'Police & Defence', org: 'Indian Air Force', level: 'Intermediate', qual: '12th Pass', region: 'All India', desc: 'Agnipath recruitment for Indian Air Force Agniveer Vayu.' },
  { name: 'Agniveer Army', category: 'Police & Defence', org: 'Indian Army', level: 'Secondary', qual: '10th / 12th Pass', region: 'All India', desc: 'Agnipath recruitment rally and CEE for Indian Army Agniveer.' },
  { name: 'Indian Navy SSR / MR', category: 'Police & Defence', org: 'Indian Navy', level: 'Intermediate', qual: '10th / 12th Pass', region: 'All India', desc: 'Agniveer SSR and MR recruitment in Indian Navy.' },
  { name: 'Indian Coast Guard Navik', category: 'Police & Defence', org: 'ICG', level: 'Intermediate', qual: '10th / 12th Pass', region: 'All India', desc: 'Navik (GD/DB) and Yantrik recruitment in Indian Coast Guard.' },
  { name: 'AP Police SI', category: 'Police & Defence', org: 'APSLPRB', level: 'Graduate', qual: 'Graduate', region: 'Andhra Pradesh', desc: 'Andhra Pradesh Sub-Inspector of Police (Civil & AR) recruitment.' },
  { name: 'AP Police Constable', category: 'Police & Defence', org: 'APSLPRB', level: 'Intermediate', qual: '12th Pass', region: 'Andhra Pradesh', desc: 'Andhra Pradesh Police Stipendiary Cadet Trainee Constable recruitment.' },
  { name: 'TS Police SI', category: 'Police & Defence', org: 'TGLPRB', level: 'Graduate', qual: 'Graduate', region: 'Telangana', desc: 'Telangana State Police Sub-Inspector recruitment.' },
  { name: 'TS Police Constable', category: 'Police & Defence', org: 'TGLPRB', level: 'Intermediate', qual: '12th Pass', region: 'Telangana', desc: 'Telangana State Police Constable recruitment.' },
  { name: 'Delhi Police Constable', category: 'Police & Defence', org: 'SSC / Delhi Police', level: 'Intermediate', qual: '12th Pass', region: 'All India', desc: 'Constable (Executive) Male and Female in Delhi Police.' },
  { name: 'UP Police Constable', category: 'Police & Defence', org: 'UPPRPB', level: 'Intermediate', qual: '12th Pass', region: 'All India', desc: 'Uttar Pradesh Police Reserve Civil Police Constable recruitment.' },
  { name: 'CISF Head Constable', category: 'Police & Defence', org: 'CISF', level: 'Intermediate', qual: '12th Pass', region: 'All India', desc: 'Head Constable (Ministerial) and ASI Stenographer in CISF.' },
  { name: 'BSF Tradesman', category: 'Police & Defence', org: 'BSF', level: 'Secondary', qual: '10th Pass', region: 'All India', desc: 'Border Security Force Constable Tradesman recruitment.' },

  // 9. Teaching & Education (9)
  { name: 'CTET', category: 'Teaching & Education', org: 'CBSE', level: 'Graduate', qual: 'D.El.Ed / B.Ed', region: 'All India', desc: 'Central Teacher Eligibility Test Paper I & II for central schools.' },
  { name: 'UGC NET', category: 'Teaching & Education', org: 'NTA', level: 'Postgraduate', qual: 'Master Degree', region: 'All India', desc: 'National Eligibility Test for Assistant Professor and Junior Research Fellowship.' },
  { name: 'CSIR NET', category: 'Teaching & Education', org: 'NTA / CSIR', level: 'Postgraduate', qual: 'M.Sc. / B.Tech', region: 'All India', desc: 'Joint CSIR-UGC NET for science JRF and Lectureship.' },
  { name: 'AP TET', category: 'Teaching & Education', org: 'Dept of School Education AP', level: 'Graduate', qual: 'D.El.Ed / B.Ed', region: 'Andhra Pradesh', desc: 'Andhra Pradesh Teacher Eligibility Test.' },
  { name: 'AP DSC', category: 'Teaching & Education', org: 'Dept of School Education AP', level: 'Graduate', qual: 'TET + B.Ed/D.Ed', region: 'Andhra Pradesh', desc: 'Andhra Pradesh District Selection Committee Teacher Recruitment.' },
  { name: 'TS TET', category: 'Teaching & Education', org: 'Dept of School Education TG', level: 'Graduate', qual: 'D.El.Ed / B.Ed', region: 'Telangana', desc: 'Telangana State Teacher Eligibility Test.' },
  { name: 'KVS PRT / TGT / PGT', category: 'Teaching & Education', org: 'Kendriya Vidyalaya Sangathan', level: 'Graduate', qual: 'B.Ed / CTET', region: 'All India', desc: 'Teaching staff recruitment across Kendriya Vidyalayas.' },
  { name: 'NVS Recruitment', category: 'Teaching & Education', org: 'Navodaya Vidyalaya Samiti', level: 'Graduate', qual: 'B.Ed / Master', region: 'All India', desc: 'TGT and PGT teacher recruitment in Jawahar Navodaya Vidyalayas.' },
  { name: 'DSSSB Teacher', category: 'Teaching & Education', org: 'DSSSB', level: 'Graduate', qual: 'B.Ed / CTET', region: 'All India', desc: 'Delhi Subordinate Services Selection Board PRT/TGT/PGT recruitment.' },

  // 10. Management & University (16)
  { name: 'CAT', category: 'Management & University', org: 'IIMs', level: 'Graduate', qual: 'Graduate', region: 'All India', desc: 'Common Admission Test for IIMs and top Indian B-schools.' },
  { name: 'XAT', category: 'Management & University', org: 'XLRI Jamshedpur', level: 'Graduate', qual: 'Graduate', region: 'All India', desc: 'Xavier Aptitude Test for XLRI and XAMI member institutes.' },
  { name: 'SNAP', category: 'Management & University', org: 'SIU Pune', level: 'Graduate', qual: 'Graduate', region: 'All India', desc: 'Symbiosis National Aptitude Test for MBA programmes.' },
  { name: 'NMAT', category: 'Management & University', org: 'GMAC', level: 'Graduate', qual: 'Graduate', region: 'All India', desc: 'NMAT by GMAC for NMIMS and participating management institutes.' },
  { name: 'CMAT', category: 'Management & University', org: 'NTA', level: 'Graduate', qual: 'Graduate', region: 'All India', desc: 'Common Management Admission Test for AICTE-approved MBA colleges.' },
  { name: 'MAT', category: 'Management & University', org: 'AIMA', level: 'Graduate', qual: 'Graduate', region: 'All India', desc: 'Management Aptitude Test conducted quarterly for MBA/PGDM admissions.' },
  { name: 'CUET UG', category: 'Management & University', org: 'NTA', level: 'Intermediate', qual: '12th Pass', region: 'All India', desc: 'Common University Entrance Test for central and participating universities.' },
  { name: 'CUET PG', category: 'Management & University', org: 'NTA', level: 'Graduate', qual: 'Graduate', region: 'All India', desc: 'Common University Entrance Test for postgraduate degree admissions.' },
  { name: 'CLAT', category: 'Management & University', org: 'Consortium of NLUs', level: 'Intermediate', qual: '12th / LLB', region: 'All India', desc: 'Common Law Admission Test for National Law Universities.' },
  { name: 'AILET', category: 'Management & University', org: 'NLU Delhi', level: 'Intermediate', qual: '12th Pass', region: 'All India', desc: 'All India Law Entrance Test for NLU Delhi.' },
  { name: 'IPMAT Indore', category: 'Management & University', org: 'IIM Indore', level: 'Intermediate', qual: '12th Pass', region: 'All India', desc: 'Integrated Programme in Management Aptitude Test for 5-year IPM.' },
  { name: 'NIMCET', category: 'Management & University', org: 'NITs', level: 'Graduate', qual: 'BCA / B.Sc', region: 'All India', desc: 'NIT MCA Common Entrance Test for Master of Computer Applications.' },
  { name: 'JAM (IIT JAM)', category: 'Management & University', org: 'IITs', level: 'Graduate', qual: 'Bachelor Degree', region: 'All India', desc: 'Joint Admission Test for Masters (M.Sc.) at IITs and IISc.' },
  { name: 'AP ICET', category: 'Management & University', org: 'APSCHE', level: 'Graduate', qual: 'Graduate', region: 'Andhra Pradesh', desc: 'Andhra Pradesh Integrated Common Entrance Test for MBA and MCA.' },
  { name: 'TS ICET', category: 'Management & University', org: 'TGCHE', level: 'Graduate', qual: 'Graduate', region: 'Telangana', desc: 'Telangana Integrated Common Entrance Test for MBA and MCA.' },
  { name: 'GMAT Focus', category: 'Management & University', org: 'GMAC', level: 'Graduate', qual: 'Graduate', region: 'All India', desc: 'Global management admission test for MBA and executive programmes.' },

  // 11. School Boards (9)
  { name: 'CBSE Class 10 Board', category: 'School Boards', org: 'CBSE', level: 'Secondary', qual: 'Class 10', region: 'All India', desc: 'All India Secondary School Examination conducted by CBSE.' },
  { name: 'CBSE Class 12 Board', category: 'School Boards', org: 'CBSE', level: 'Intermediate', qual: 'Class 12', region: 'All India', desc: 'All India Senior School Certificate Examination conducted by CBSE.' },
  { name: 'ICSE Class 10', category: 'School Boards', org: 'CISCE', level: 'Secondary', qual: 'Class 10', region: 'All India', desc: 'Indian Certificate of Secondary Education Examination.' },
  { name: 'ISC Class 12', category: 'School Boards', org: 'CISCE', level: 'Intermediate', qual: 'Class 12', region: 'All India', desc: 'Indian School Certificate Class XII Examination.' },
  { name: 'AP SSC (10th)', category: 'School Boards', org: 'BSEAP', level: 'Secondary', qual: 'Class 10', region: 'Andhra Pradesh', desc: 'Andhra Pradesh Board of Secondary Education Class 10 Public Exam.' },
  { name: 'AP Inter (1st & 2nd Year)', category: 'School Boards', org: 'BIEAP', level: 'Intermediate', qual: 'Class 11-12', region: 'Andhra Pradesh', desc: 'Andhra Pradesh Board of Intermediate Education Public Examinations.' },
  { name: 'TS SSC (10th)', category: 'School Boards', org: 'BSETG', level: 'Secondary', qual: 'Class 10', region: 'Telangana', desc: 'Telangana Board of Secondary Education Class 10 Exam.' },
  { name: 'TS Inter (1st & 2nd Year)', category: 'School Boards', org: 'TSBIE', level: 'Intermediate', qual: 'Class 11-12', region: 'Telangana', desc: 'Telangana State Board of Intermediate Education Examinations.' },
  { name: 'NIOS Senior Secondary', category: 'School Boards', org: 'NIOS', level: 'Intermediate', qual: 'Open Schooling', region: 'All India', desc: 'National Institute of Open Schooling Class 12 Public Examination.' },

  // 12. Other Govt & Professional (15)
  { name: 'CA Foundation', category: 'Other Govt & Professional', org: 'ICAI', level: 'Intermediate', qual: '12th Pass', region: 'All India', desc: 'Entry-level Chartered Accountancy examination by ICAI.' },
  { name: 'CA Intermediate', category: 'Other Govt & Professional', org: 'ICAI', level: 'Graduate', qual: 'CA Foundation / Grad', region: 'All India', desc: 'Second stage Chartered Accountancy examination.' },
  { name: 'CA Final', category: 'Other Govt & Professional', org: 'ICAI', level: 'Postgraduate', qual: 'CA Inter + Articleship', region: 'All India', desc: 'Final qualifying examination for Chartered Accountants.' },
  { name: 'CS Executive', category: 'Other Govt & Professional', org: 'ICSI', level: 'Graduate', qual: 'CSEET / Graduate', region: 'All India', desc: 'Company Secretary Executive Programme examination.' },
  { name: 'CMA Intermediate', category: 'Other Govt & Professional', org: 'ICMAI', level: 'Graduate', qual: 'CMA Foundation', region: 'All India', desc: 'Cost and Management Accountant Intermediate examination.' },
  { name: 'ISRO Scientist / Engineer', category: 'Other Govt & Professional', org: 'ISRO ICRB', level: 'Graduate', qual: 'B.E. / B.Tech', region: 'All India', desc: 'ISRO Centralised Recruitment Board exam for Scientist/Engineer SC.' },
  { name: 'DRDO CEPTAM', category: 'Other Govt & Professional', org: 'DRDO', level: 'Graduate', qual: 'Diploma / B.Sc / ITI', region: 'All India', desc: 'Senior Technical Assistant-B and Technician-A recruitment at DRDO.' },
  { name: 'BARC OCES / DGFS', category: 'Other Govt & Professional', org: 'BARC', level: 'Graduate', qual: 'B.E. / M.Sc', region: 'All India', desc: 'Bhabha Atomic Research Centre Scientific Officer training scheme.' },
  { name: 'FSSAI Technical Officer', category: 'Other Govt & Professional', org: 'FSSAI', level: 'Graduate', qual: 'Food Tech / Life Sci', region: 'All India', desc: 'Food Safety and Standards Authority of India Technical Officer exam.' },
  { name: 'FCI Manager / AG III', category: 'Other Govt & Professional', org: 'Food Corporation of India', level: 'Graduate', qual: 'Graduate', region: 'All India', desc: 'Assistant Grade III and Manager recruitment at FCI.' },
  { name: 'ESIC UDC / SSO', category: 'Other Govt & Professional', org: 'ESIC', level: 'Graduate', qual: 'Graduate', region: 'All India', desc: 'Upper Division Clerk and Social Security Officer at ESIC.' },
  { name: 'IB ACIO', category: 'Other Govt & Professional', org: 'Ministry of Home Affairs', level: 'Graduate', qual: 'Graduate', region: 'All India', desc: 'Intelligence Bureau Assistant Central Intelligence Officer Grade-II.' },
  { name: 'NATA', category: 'Other Govt & Professional', org: 'Council of Architecture', level: 'Intermediate', qual: '12th PCM', region: 'All India', desc: 'National Aptitude Test in Architecture for B.Arch admissions.' },
  { name: 'NID DAT', category: 'Other Govt & Professional', org: 'NID', level: 'Intermediate', qual: '12th / Graduate', region: 'All India', desc: 'National Institute of Design Aptitude Test for B.Des and M.Des.' },
  { name: 'AIBE (All India Bar Exam)', category: 'Other Govt & Professional', org: 'Bar Council of India', level: 'Graduate', qual: 'LLB', region: 'All India', desc: 'Qualifying examination for Certificate of Practice as an Advocate.' },

  // 13. Private Assessments (not public exams) (10)
  { name: 'TCS NQT', category: 'Private Assessments (not public exams)', org: 'TCS iON', level: 'Graduate', qual: 'Final Year / Grad', region: 'All India', desc: 'TCS National Qualifier Test for campus and off-campus IT hiring.' },
  { name: 'Infosys InfyTQ / SP', category: 'Private Assessments (not public exams)', org: 'Infosys', level: 'Graduate', qual: 'B.E. / B.Tech / MCA', region: 'All India', desc: 'Infosys certification and Specialist Programmer hiring assessment.' },
  { name: 'Wipro NLTH', category: 'Private Assessments (not public exams)', org: 'Wipro', level: 'Graduate', qual: 'B.E. / B.Tech', region: 'All India', desc: 'Wipro National Level Talent Hunt for engineering freshers.' },
  { name: 'AMCAT', category: 'Private Assessments (not public exams)', org: 'SHL / Aspiring Minds', level: 'Graduate', qual: 'Graduate', region: 'All India', desc: 'Computer adaptive employability assessment used by corporate recruiters.' },
  { name: 'CoCubes', category: 'Private Assessments (not public exams)', org: 'Aon', level: 'Graduate', qual: 'Graduate', region: 'All India', desc: 'Aon CoCubes pre-hiring employability and coding assessment.' },
  { name: 'eLitmus pH Test', category: 'Private Assessments (not public exams)', org: 'eLitmus', level: 'Graduate', qual: 'Graduate', region: 'All India', desc: 'Hiring assessment for entry-level software and product engineering roles.' },
  { name: 'Accenture Cognitive & Tech', category: 'Private Assessments (not public exams)', org: 'Accenture', level: 'Graduate', qual: 'Graduate', region: 'All India', desc: 'Accenture campus recruitment cognitive, technical, and coding test.' },
  { name: 'Cognizant GenC', category: 'Private Assessments (not public exams)', org: 'Cognizant', level: 'Graduate', qual: 'Graduate', region: 'All India', desc: 'Cognizant GenC and GenC Next technical hiring assessment.' },
  { name: 'Capgemini Exceller', category: 'Private Assessments (not public exams)', org: 'Capgemini', level: 'Graduate', qual: 'Graduate', region: 'All India', desc: 'Capgemini pseudo-code, communication, and game-based aptitude test.' },
  { name: 'HackerRank Certified Skill', category: 'Private Assessments (not public exams)', org: 'HackerRank', level: 'Graduate', qual: 'All Levels', region: 'All India', desc: 'Standardized coding and problem-solving skill certification.' }
];

const SAMPLE_QUESTIONS = [
  {
    examSlug: 'jee-main',
    subject: 'Physics',
    topic: 'Mechanics',
    question_text: 'A particle starts from rest with uniform acceleration a. What is the ratio of distance travelled in the 3rd second to the 5th second?',
    options: ['5 : 9', '3 : 5', '9 : 25', '1 : 2'],
    correct_index: 0,
    explanation: 'Distance in the nth second is s_n = u + (a/2)(2n - 1). With u = 0, s_3 : s_5 = (2*3 - 1) : (2*5 - 1) = 5 : 9.',
    difficulty: 'Medium'
  },
  {
    examSlug: 'jee-main',
    subject: 'Mathematics',
    topic: 'Calculus',
    question_text: 'What is the derivative of f(x) = x^2 * e^x at x = 1?',
    options: ['2e', '3e', 'e', '4e'],
    correct_index: 1,
    explanation: 'By product rule, f\'(x) = 2x*e^x + x^2*e^x = e^x(2x + x^2). At x = 1, f\'(1) = e(2 + 1) = 3e.',
    difficulty: 'Easy'
  },
  {
    examSlug: 'jee-main',
    subject: 'Chemistry',
    topic: 'Physical Chemistry',
    question_text: 'For a first-order reaction, if the half-life is 20 minutes, what is the approximate rate constant k?',
    options: ['0.0346 min^-1', '0.0693 min^-1', '0.0173 min^-1', '0.1386 min^-1'],
    correct_index: 0,
    explanation: 'For a first-order reaction, k = 0.693 / t_{1/2} = 0.693 / 20 = 0.03465 min^-1.',
    difficulty: 'Easy'
  },
  {
    examSlug: 'upsc-civil-services-exam',
    subject: 'General Studies',
    topic: 'Indian Polity & Constitution',
    question_text: 'Which Article of the Indian Constitution empowers the President to proclaim a National Emergency?',
    options: ['Article 352', 'Article 356', 'Article 360', 'Article 368'],
    correct_index: 0,
    explanation: 'Article 352 deals with National Emergency, Article 356 with President\'s Rule, Article 360 with Financial Emergency, and Article 368 with Constitutional Amendments.',
    difficulty: 'Easy'
  },
  {
    examSlug: 'upsc-civil-services-exam',
    subject: 'General Studies',
    topic: 'Indian Economy',
    question_text: 'Which institution is responsible for publishing the Consumer Price Index (CPI - Combined) in India?',
    options: ['Reserve Bank of India', 'National Statistical Office (NSO)', 'NITI Aayog', 'Ministry of Finance'],
    correct_index: 1,
    explanation: 'The National Statistical Office (NSO), under the Ministry of Statistics and Programme Implementation (MoSPI), compiles and releases CPI (Rural, Urban, Combined).',
    difficulty: 'Medium'
  },
  {
    examSlug: 'ssc-cgl',
    subject: 'Quantitative Aptitude',
    topic: 'Time & Work',
    question_text: 'A can complete a work in 12 days and B in 18 days. Working together, in how many days will they finish the work?',
    options: ['6.5 days', '7.2 days', '8.0 days', '9.0 days'],
    correct_index: 1,
    explanation: 'Combined 1-day work = 1/12 + 1/18 = 5/36. Total days = 36/5 = 7.2 days.',
    difficulty: 'Easy'
  },
  {
    examSlug: 'ibps-po',
    subject: 'Quantitative Aptitude',
    topic: 'Arithmetic Word Problems',
    question_text: 'A sum of Rs. 10,000 is invested at 10% p.a. compound interest for 2 years. What is the compound interest earned?',
    options: ['Rs. 2,000', 'Rs. 2,100', 'Rs. 2,200', 'Rs. 1,950'],
    correct_index: 1,
    explanation: 'Amount = 10000 * (1.1)^2 = 12,100. Compound Interest = 12,100 - 10,000 = Rs. 2,100.',
    difficulty: 'Easy'
  },
  {
    examSlug: 'neet-ug',
    subject: 'Biology',
    topic: 'Cell Biology',
    question_text: 'Which organelle is known as the powerhouse of the cell because it produces ATP via oxidative phosphorylation?',
    options: ['Golgi apparatus', 'Mitochondria', 'Lysosome', 'Endoplasmic reticulum'],
    correct_index: 1,
    explanation: 'Mitochondria generate most of the cell\'s supply of ATP through aerobic respiration and oxidative phosphorylation.',
    difficulty: 'Easy'
  }
];

async function seed() {
  const db = await getDb();

  // Fast-path: if already seeded, exit in a single check (<50ms on Vercel cold starts)
  const existingExams = await queryOne(db, `SELECT COUNT(*) as cnt FROM exams`);
  const existingUsers = await queryOne(db, `SELECT COUNT(*) as cnt FROM users`);
  if (existingExams && Number(existingExams.cnt) >= 141 && existingUsers && Number(existingUsers.cnt) >= 2) {
    return;
  }

  // 1. Bulk insert 13 categories
  if (CATEGORIES.length > 0) {
    const catPlaceholders = CATEGORIES.map(() => '(?, ?, ?)').join(', ');
    const catParams = CATEGORIES.flatMap((c) => [c.name, c.slug, c.display_order]);
    await runSql(
      db,
      `INSERT INTO categories (name, slug, display_order) VALUES ${catPlaceholders} ON CONFLICT DO NOTHING`,
      catParams
    );
  }

  // 2. Seed demo users (Main Admin #1 + Demo Student #2) & app_settings
  const studentHash = bcrypt.hashSync('student123', 10);
  const adminHash = bcrypt.hashSync('admin123', 10);
  await runSql(
    db,
    `INSERT INTO users (id, name, email, password_hash, role) VALUES (1, ?, ?, ?, ?), (2, ?, ?, ?, ?) ON CONFLICT DO NOTHING`,
    ['Main Admin', 'admin@govtpath.ai', adminHash, 'admin', 'Rahul Sharma', 'aspirant@gmail.com', studentHash, 'student']
  );
  await runSql(
    db,
    `INSERT INTO app_settings (key, value) VALUES ('allow_registration', 'true'), ('announcement_banner', '') ON CONFLICT DO NOTHING`
  );

  // 3. Bulk insert 141 exams in a single query
  if (!existingExams || Number(existingExams.cnt) === 0) {
    const examPlaceholders = EXAMS_RAW.map(() => '(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)').join(', ');
    const examParams = EXAMS_RAW.flatMap((e) => {
      const slug = slugify(e.name);
      const subjects = DEFAULT_SYLLABI[e.category] || DEFAULT_SYLLABI['Other Govt & Professional'];
      const related = e.related || [];
      return [
        slug,
        e.name,
        e.category,
        e.org,
        e.level,
        e.qual,
        e.region,
        e.desc,
        JSON.stringify(subjects),
        JSON.stringify(related)
      ];
    });
    await runSql(
      db,
      `INSERT INTO exams (slug, name, category, organization, level, qualification, region, description, subjects_json, related_slugs_json, is_custom)
       VALUES ${examPlaceholders} ON CONFLICT DO NOTHING`,
      examParams
    );
  }

  // 4. Bulk insert sample & per-subject questions
  const qCountRow = await queryOne(db, `SELECT COUNT(*) as cnt FROM questions`);
  if (!qCountRow || Number(qCountRow.cnt) === 0) {
    const allExams = await queryAll(db, `SELECT id, slug, name, subjects_json FROM exams`);
    const slugToId = {};
    for (const ex of allExams) slugToId[ex.slug] = ex.id;

    const qRows = [];
    const covered = new Set();
    for (const q of SAMPLE_QUESTIONS) {
      const eid = slugToId[q.examSlug];
      if (eid) {
        qRows.push([eid, q.subject, q.topic, q.question_text, JSON.stringify(q.options), q.correct_index, q.explanation, q.difficulty]);
        covered.add(`${eid}::${q.subject}`);
      }
    }
    for (const ex of allExams) {
      const subjects = JSON.parse(ex.subjects_json || '[]');
      for (const subj of subjects) {
        if (covered.has(`${ex.id}::${subj.name}`)) continue;
        const firstTopic = (subj.topics && subj.topics[0]) || 'Core Concepts';
        qRows.push([
          ex.id,
          subj.name,
          firstTopic,
          `[${ex.name}] Which study strategy is most effective for mastering ${subj.name} — ${firstTopic}?`,
          JSON.stringify([
            `Conceptual clarity & timed problem solving in ${firstTopic}`,
            'Skipping core syllabus units',
            'Memorizing without understanding',
            'None of the above'
          ]),
          0,
          `${firstTopic} under ${subj.name} is a high-weightage unit for ${ex.name}.`,
          'Medium'
        ]);
      }
    }

    for (let i = 0; i < qRows.length; i += 100) {
      const chunk = qRows.slice(i, i + 100);
      const ph = chunk.map(() => '(?, ?, ?, ?, ?, ?, ?, ?)').join(', ');
      await runSql(
        db,
        `INSERT INTO questions (exam_id, subject, topic, question_text, options_json, correct_index, explanation, difficulty) VALUES ${ph}`,
        chunk.flat()
      );
    }
  }

  // 5. Seed initial My Exam for demo student
  const jeeExam = await queryOne(db, `SELECT id FROM exams WHERE slug = 'jee-main'`);
  if (jeeExam) {
    await runSql(
      db,
      `INSERT INTO user_exams (user_id, exam_id, bookmarked) VALUES (2, ?, 1) ON CONFLICT DO NOTHING`,
      [jeeExam.id]
    );
  }

  if (isPostgres) {
    await db.query(`SELECT setval(pg_get_serial_sequence('users', 'id'), COALESCE((SELECT MAX(id) FROM users), 1))`);
  }
  persist();
  console.log('Seed complete: 13 categories, 141 exams, questions, and Main Admin ID #1 ready.');
}

  // Seed demo users: Default Main ID (#1) is Admin
  const studentHash = bcrypt.hashSync('student123', 10);
  const adminHash = bcrypt.hashSync('admin123', 10);

  await runSql(
    db,
    `INSERT OR IGNORE INTO users (id, name, email, password_hash, role) VALUES (1, ?, ?, ?, ?)`,
    ['Main Admin', 'admin@govtpath.ai', adminHash, 'admin']
  );
  await runSql(
    db,
    `INSERT OR IGNORE INTO users (id, name, email, password_hash, role) VALUES (2, ?, ?, ?, ?)`,
    ['Rahul Sharma', 'aspirant@gmail.com', studentHash, 'student']
  );
  await runSql(db, `INSERT OR IGNORE INTO app_settings (key, value) VALUES ('allow_registration', 'true')`);
  await runSql(db, `INSERT OR IGNORE INTO app_settings (key, value) VALUES ('announcement_banner', '')`);

  // Seed 141 exams
  for (const e of EXAMS_RAW) {
    const slug = slugify(e.name);
    const subjects = DEFAULT_SYLLABI[e.category] || DEFAULT_SYLLABI['Other Govt & Professional'];
    const related = e.related || [];
    await runSql(
      db,
      `INSERT OR IGNORE INTO exams (slug, name, category, organization, level, qualification, region, description, subjects_json, related_slugs_json, is_custom)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
      [
        slug,
        e.name,
        e.category,
        e.org,
        e.level,
        e.qual,
        e.region,
        e.desc,
        JSON.stringify(subjects),
        JSON.stringify(related)
      ]
    );
  }

  // Seed practice questions (if empty)
  const qCountRow = await queryOne(db, `SELECT COUNT(*) as cnt FROM questions`);
  if (!qCountRow || qCountRow.cnt === 0) {
    for (const q of SAMPLE_QUESTIONS) {
      const exam = await queryOne(db, `SELECT id FROM exams WHERE slug = ?`, [q.examSlug]);
      if (exam) {
        await runSql(
          db,
          `INSERT INTO questions (exam_id, subject, topic, question_text, options_json, correct_index, explanation, difficulty)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [exam.id, q.subject, q.topic, q.question_text, JSON.stringify(q.options), q.correct_index, q.explanation, q.difficulty]
        );
      }
    }

    // Ensure every exam has multi-subject questions for Diagnostic & Timed Mock Tests
    const allExams = await queryAll(db, `SELECT id, name, category, subjects_json FROM exams`);
    for (const ex of allExams) {
      const subjects = JSON.parse(ex.subjects_json || '[]');
      for (const subj of subjects) {
        const existingSubj = await queryOne(db, `SELECT COUNT(*) as cnt FROM questions WHERE exam_id = ? AND subject = ?`, [ex.id, subj.name]);
        if (existingSubj && existingSubj.cnt > 0) continue;
        const firstTopic = (subj.topics && subj.topics[0]) || 'Core Concepts';
        await runSql(
          db,
          `INSERT INTO questions (exam_id, subject, topic, question_text, options_json, correct_index, explanation, difficulty)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            ex.id,
            subj.name,
            firstTopic,
            `[${ex.name}] Which study strategy is most effective for mastering ${subj.name} — ${firstTopic}?`,
            JSON.stringify([
              `Conceptual clarity & timed problem solving in ${firstTopic}`,
              'Skipping core syllabus units',
              'Memorizing without understanding',
              'None of the above'
            ]),
            0,
            `${firstTopic} under ${subj.name} is a high-weightage unit for ${ex.name}.`,
            'Medium'
          ]
        );
      }
    }
  }

  // Seed initial My Exam for demo student if empty
  const demoStudent = await queryOne(db, `SELECT id FROM users WHERE email = ?`, ['aspirant@gmail.com']);
  const jeeExam = await queryOne(db, `SELECT id FROM exams WHERE slug = 'jee-main'`);
  if (demoStudent && jeeExam) {
    await runSql(
      db,
      `INSERT OR IGNORE INTO user_exams (user_id, exam_id, bookmarked) VALUES (?, ?, 1)`,
      [demoStudent.id, jeeExam.id]
    );
  }

  if (isPostgres) {
    await db.query(`SELECT setval(pg_get_serial_sequence('users', 'id'), COALESCE((SELECT MAX(id) FROM users), 1))`);
  }
  persist();
  console.log('Seed complete: 13 categories, 141 exams, questions, and demo users ready.');
}

if (require.main === module) {
  seed().catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  });
}

module.exports = { seed, CATEGORIES, EXAMS_RAW };
