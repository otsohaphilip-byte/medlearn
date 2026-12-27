export const NURSING_DRIVE_URL =
  "https://drive.google.com/drive/folders/11BYT-Tu6fUyQ9-jTAYt1dwIVDBT0lIF-";

export const CLINICAL_DRIVE_URL =
  "https://drive.google.com/drive/folders/1hyaEFfNXgQApSG4PKtE-1DUFVCX667f0?usp=sharing";

export const NURSING_ROOT_ID = "11BYT-Tu6fUyQ9-jTAYt1dwIVDBT0lIF-";
export const CLINICAL_ROOT_ID = "1hyaEFfNXgQApSG4PKtE-1DUFVCX667f0";

export const DAILY_QUESTION_LIMIT = 200;

export type CourseId = "nursing" | "clinical";

export type SubjectIconKey =
  | "bone"
  | "activity"
  | "pill"
  | "stethoscope"
  | "baby"
  | "users"
  | "brain"
  | "scissors"
  | "clipboard"
  | "heart"
  | "file";

export interface StudySubject {
  id: string;
  course: CourseId;
  index: string;
  name: string;
  shortName: string;
  summary: string;
  systems: string[];
  icon: SubjectIconKey;
  driveFolderIds: string[];
  driveUrl: string;
  starterQuestions: string[];
}

export const COURSE_META: Record<
  CourseId,
  { id: CourseId; label: string; shortLabel: string; driveUrl: string; rootId: string; description: string }
> = {
  nursing: {
    id: "nursing",
    label: "Nursing",
    shortLabel: "Nursing",
    driveUrl: NURSING_DRIVE_URL,
    rootId: NURSING_ROOT_ID,
    description: "Diploma & KRCHN nursing notes organized by subject and body system.",
  },
  clinical: {
    id: "clinical",
    label: "Clinical Medicine",
    shortLabel: "Clinical Med",
    driveUrl: CLINICAL_DRIVE_URL,
    rootId: CLINICAL_ROOT_ID,
    description: "Clinical Medicine & Surgery notes, protocols, paediatrics, and revision papers.",
  },
};

export const NURSING_SUBJECTS: StudySubject[] = [
  {
    id: "nursing-anatomy",
    course: "nursing",
    index: "01",
    name: "Anatomy",
    shortName: "Anatomy",
    summary: "Body structures arranged automatically by system—musculoskeletal, cardiovascular, GIT, respiratory, and more.",
    systems: ["Musculoskeletal", "Cardiovascular", "GIT & Digestive", "Respiratory"],
    icon: "bone",
    driveFolderIds: ["1sxTDkiyDzn0o0hE2UTgx51zTSYYl4BSD"],
    driveUrl: "https://drive.google.com/drive/folders/1sxTDkiyDzn0o0hE2UTgx51zTSYYl4BSD",
    starterQuestions: [
      "Draw a simple labelled diagram of the human heart and explain blood flow.",
      "Explain the axial and appendicular skeleton simply with examples.",
      "Draw a labelled diagram of the respiratory tract from trachea to alveoli.",
    ],
  },
  {
    id: "nursing-physiology",
    course: "nursing",
    index: "02",
    name: "Physiology",
    shortName: "Physiology",
    summary: "How body systems maintain homeostasis, circulation, gas exchange, and renal filtration.",
    systems: ["Homeostasis", "Cardiovascular", "Respiratory", "Blood & Lymphatic"],
    icon: "activity",
    driveFolderIds: ["1sxTDkiyDzn0o0hE2UTgx51zTSYYl4BSD"],
    driveUrl: "https://drive.google.com/drive/folders/1sxTDkiyDzn0o0hE2UTgx51zTSYYl4BSD",
    starterQuestions: [
      "Draw a labelled nephron diagram and explain how kidneys regulate blood pressure.",
      "Explain gas exchange in the alveoli with a simple labelled diagram.",
      "Explain negative feedback in homeostasis with a blood sugar example.",
    ],
  },
  {
    id: "nursing-pharmacology",
    course: "nursing",
    index: "03",
    name: "Pharmacology",
    shortName: "Pharmacology",
    summary: "Drug classes, mechanisms of action, safe dosage calculations, and bedside nursing checks.",
    systems: ["Pharmacology & Drugs", "Dosage Math", "Cardiovascular", "Infectious & HIV"],
    icon: "pill",
    driveFolderIds: ["1byCbqxo_8oEYQuSL6g02Lf1QC_70bJ93"],
    driveUrl: "https://drive.google.com/drive/folders/1byCbqxo_8oEYQuSL6g02Lf1QC_70bJ93",
    starterQuestions: [
      "Teach me IV drip rate calculation step by step with an example.",
      "What are the 10 rights of medication administration?",
      "Explain how beta-blockers lower blood pressure with a simple diagram.",
    ],
  },
  {
    id: "nursing-med-surg",
    course: "nursing",
    index: "04",
    name: "Medical-Surgical Nursing",
    shortName: "Med-Surg",
    summary: "Adult acute and chronic disorders organized by system, BLS, trauma, and nursing procedures.",
    systems: ["Cardiovascular", "Respiratory", "GIT & Digestive", "Renal & Urinary"],
    icon: "stethoscope",
    driveFolderIds: [
      "1KnsKnzpFeUnw8bF3Ia44SAucp82sXMUX",
      "1TcaJZkclQ48k0v_0WXq7EZmwbxqsCqWs",
      "1yefz4jwiYm8fORixhIuvgJTM_sC0j-y8",
      "1PEzmdeSZgMCM75u1GX6oEy_SZcvzNuXj",
      "1Zi0tctEehegqW3yR8j9ogNKQ904O2lfP",
      "1LUd3kodfzjh_C4ky2EuHQhC6BVS4uZM7",
      "1X25q77Srjznvsj3xXy2tn2YyWLvmBixQ",
      "1hZZOx3r8Co_saKzuOtLnE5OO7gBj_wV1",
    ],
    driveUrl: NURSING_DRIVE_URL,
    starterQuestions: [
      "Explain hypertension simply with a labelled blood vessel diagram and ward example.",
      "Explain the difference between left and right heart failure with a diagram.",
      "How do you recognize and manage hypoglycemia on a medical ward?",
    ],
  },
  {
    id: "nursing-midwifery",
    course: "nursing",
    index: "05",
    name: "Midwifery",
    shortName: "Midwifery",
    summary: "Obstetrics, gynaecology, MNH, antenatal care, labor stages, and reproductive health.",
    systems: ["Reproductive & MNH", "Antenatal Care", "Labor & Delivery", "Family Planning"],
    icon: "baby",
    driveFolderIds: [
      "1Jf3KRXmwXJNhNvukc3Eyr6PlVuufLshk",
      "1RQN22hOv1wqBTRwoEa_w-w5lZae6y1jn",
      "1nam7GFIPV8tafyaFxHPp3-hv6o4RcY_F",
      "1o6erpqcm0bfRRyX0WLu8fLQJbXWku8K0",
      "1jZMXAJUq_MCefJ7FyqXFhPsUBLVW4bc8",
    ],
    driveUrl: "https://drive.google.com/drive/folders/1Jf3KRXmwXJNhNvukc3Eyr6PlVuufLshk",
    starterQuestions: [
      "Explain the 4 stages of normal labor with a simple labelled timeline diagram.",
      "Why do we monitor a mother with a partograph during active labor?",
      "What are the danger signs in pregnancy every KMTC student should know?",
    ],
  },
  {
    id: "nursing-community",
    course: "nursing",
    index: "06",
    name: "Community Health",
    shortName: "Community Health",
    summary: "Public health, immunization, HIV/STIs, demography, nutrition, microbiology, and research.",
    systems: ["Community & Public Health", "Infectious & HIV", "Immunization", "Nutrition"],
    icon: "users",
    driveFolderIds: [
      "1SNzbAHFJFiDzbINtLHUu8DWqnsTL_7lR",
      "1rYiqePnT64pSaESDekfS9hmRSKIH_o6r",
      "1UyFzQTrETWa8acJ25Ee4OpOw0Ru3ORcO",
      "1Pg2Vm4r0NKIK1m2rE8Z7qXN87-XL0xOO",
      "1YTi3H9tA_L4CvHzFXIuGlshW-xBrbJy4",
      "1edg1ahClB4RTDTBpR8ETtsbWuhJzLuAH",
    ],
    driveUrl: "https://drive.google.com/drive/folders/1SNzbAHFJFiDzbINtLHUu8DWqnsTL_7lR",
    starterQuestions: [
      "Explain primary, secondary, and tertiary prevention with a simple diagram.",
      "How does the vaccine cold chain work in a Kenyan rural clinic?",
      "What is the role of a community health promoter during a cholera outbreak?",
    ],
  },
  {
    id: "nursing-mental-health",
    course: "nursing",
    index: "07",
    name: "Mental Health & Fundamentals",
    shortName: "Mental Health",
    summary: "Therapeutic communication, nursing process, fundamentals, procedures, and social anthropology.",
    systems: ["Mental Health", "Fundamentals & Procedures", "Nursing Process", "Paediatrics"],
    icon: "brain",
    driveFolderIds: [
      "1_b5_za-gs6oeZV_yefp4vwhYZuzlMbF2",
      "1W4KytcLsNK8kZ0Q0JbCb3LeOEDt2jqLf",
      "18gEzaigqTYHZArNLeNQpRJCgM549v6yx",
      "15YrEDXMgDQ6YVrttf34nT0p9rOF3mZJR",
      "1AIsWaMLJktuS5sh-Z5TgF-hhFBiFateB",
      "18XArMOGLA4OZIeudBLAYJzrk-4TvByYR",
      "19xdQfIutZKV5BzIu5-hrxXzOfNfse8_T",
    ],
    driveUrl: NURSING_DRIVE_URL,
    starterQuestions: [
      "Explain therapeutic vs non-therapeutic communication with two examples.",
      "Explain the 5 steps of the nursing process with a simple cycle diagram.",
      "How can a nurse calm a patient having an acute panic attack?",
    ],
  },
];

export const CLINICAL_SUBJECTS: StudySubject[] = [
  {
    id: "clinical-medicine",
    course: "clinical",
    index: "01",
    name: "Internal Medicine",
    shortName: "Medicine",
    summary: "Adult clinical medicine notes organized automatically by system—cardiac, respiratory, GIT, endocrine, and CNS.",
    systems: ["Cardiovascular", "Respiratory", "GIT & Digestive", "Endocrine & Metabolic"],
    icon: "stethoscope",
    driveFolderIds: [
      "1vv2XqHjka7dXDz-DK_m4wAF2N1bADImD",
      "1KGtRv-7YdhfWNlUIivynaVyQiE5ls2GM",
    ],
    driveUrl: "https://drive.google.com/drive/folders/1vv2XqHjka7dXDz-DK_m4wAF2N1bADImD",
    starterQuestions: [
      "Explain diabetic ketoacidosis (DKA) simply with a labelled pathway diagram.",
      "Explain the clinical features of pneumonia with a lung diagram.",
      "How do you differentiate ischemic and hemorrhagic stroke at the bedside?",
    ],
  },
  {
    id: "clinical-surgery",
    course: "clinical",
    index: "02",
    name: "Surgery",
    shortName: "Surgery",
    summary: "General surgery, trauma, acute abdomen, orthopaedics, fractures, and perioperative management.",
    systems: ["Musculoskeletal", "GIT & Digestive", "Skin & Dermatology", "Fundamentals & Procedures"],
    icon: "scissors",
    driveFolderIds: ["1QCNnh93XM13GoU2VhZwKTZ8nu10TID7H"],
    driveUrl: "https://drive.google.com/drive/folders/1QCNnh93XM13GoU2VhZwKTZ8nu10TID7H",
    starterQuestions: [
      "Explain acute appendicitis assessment with a labelled abdominal quadrants diagram.",
      "What are the types of bone fractures? Show a simple labelled diagram.",
      "Explain the ABCDE trauma survey step by step with a ward example.",
    ],
  },
  {
    id: "clinical-paediatrics",
    course: "clinical",
    index: "03",
    name: "Paediatrics",
    shortName: "Paediatrics",
    summary: "Child health, neonatal emergencies, IMCI, acute malnutrition, and childhood infectious diseases.",
    systems: ["Paediatrics", "Infectious & HIV", "Respiratory", "GIT & Digestive"],
    icon: "baby",
    driveFolderIds: ["1m-102mxJpAWpMD58cLKa7oyjJrcdVTUE"],
    driveUrl: "https://drive.google.com/drive/folders/1m-102mxJpAWpMD58cLKa7oyjJrcdVTUE",
    starterQuestions: [
      "Compare kwashiorkor and marasmus clearly with clinical examples.",
      "Explain APGAR scoring with a simple summary diagram.",
      "How do you classify dehydration in a child with diarrhea (Plan A, B, C)?",
    ],
  },
  {
    id: "clinical-reproductive",
    course: "clinical",
    index: "04",
    name: "Reproductive Health",
    shortName: "Reproductive",
    summary: "Obstetrics, gynaecology, antenatal care, obstetric emergencies, and family planning.",
    systems: ["Reproductive & MNH", "Antenatal Care", "Labor & Delivery", "Postnatal Care"],
    icon: "heart",
    driveFolderIds: ["1x-lMMJqL8WEWgex9xXCYyBQCBqubQs7B"],
    driveUrl: "https://drive.google.com/drive/folders/1x-lMMJqL8WEWgex9xXCYyBQCBqubQs7B",
    starterQuestions: [
      "Explain preeclampsia and eclampsia management with a simple diagram.",
      "What causes postpartum hemorrhage (the 4 Ts)?",
      "Draw a simple labelled diagram of the normal menstrual cycle.",
    ],
  },
  {
    id: "clinical-community",
    course: "clinical",
    index: "05",
    name: "Community Health",
    shortName: "Community",
    summary: "Epidemiology, environmental health, disease surveillance, and Kenya primary healthcare.",
    systems: ["Community & Public Health", "Infectious & HIV", "Epidemiology", "Sanitation"],
    icon: "users",
    driveFolderIds: ["1arpE7OhjiABzt2GxHTEzB_lNQx5G7ETq"],
    driveUrl: "https://drive.google.com/drive/folders/1arpE7OhjiABzt2GxHTEzB_lNQx5G7ETq",
    starterQuestions: [
      "Explain epidemiological triad (host, agent, environment) with a diagram.",
      "How do you investigate a suspected malaria outbreak in a county?",
      "Explain herd immunity simply with a clinic example.",
    ],
  },
  {
    id: "clinical-mental-health",
    course: "clinical",
    index: "06",
    name: "Mental Health",
    shortName: "Mental Health",
    summary: "Psychiatric history, Mental Status Examination, mood and psychotic disorders, and crisis care.",
    systems: ["Mental Health", "Nervous System", "MSE", "Counseling"],
    icon: "brain",
    driveFolderIds: ["1NE-WuTJb-hamczqEgsK-MPt8S6j_9j_Y"],
    driveUrl: "https://drive.google.com/drive/folders/1NE-WuTJb-hamczqEgsK-MPt8S6j_9j_Y",
    starterQuestions: [
      "Explain the components of a Mental Status Examination (MSE) simply.",
      "Compare delirium and dementia with a clear clinical example.",
      "What are the first steps when assessing a patient with suicidal ideation?",
    ],
  },
  {
    id: "clinical-protocols",
    course: "clinical",
    index: "07",
    name: "History Taking & Protocols",
    shortName: "Protocols",
    summary: "Clinical history taking templates, Ministry of Health treatment protocols, and bedside guides.",
    systems: ["Fundamentals & Procedures", "History Taking", "Guidelines", "Emergency"],
    icon: "clipboard",
    driveFolderIds: [
      "1TzdHHH7mRhyrhqy7ZcQqJw5F0zmydrsS",
      "1NBXjCpD7IpmZ-U9k_FKUpfHUV0R6IZSV",
      "1yyXziRS6u0tBCPjGClNE6EHnqJCNwTdh",
    ],
    driveUrl: "https://drive.google.com/drive/folders/1NBXjCpD7IpmZ-U9k_FKUpfHUV0R6IZSV",
    starterQuestions: [
      "Walk me through systematic clinical history taking (SOCRATES) with an example.",
      "Explain the sepsis red flags and initial stabilization protocol.",
      "Draw a simple labelled diagram of the basic clinical triage colors.",
    ],
  },
  {
    id: "clinical-hsm-revision",
    course: "clinical",
    index: "08",
    name: "HSM & Revision Papers",
    shortName: "HSM & Papers",
    summary: "Health Systems Management notes, past exam revision papers, and OSCE preparation packs.",
    systems: ["Community & Public Health", "Fundamentals & Procedures", "Past Papers", "Management"],
    icon: "file",
    driveFolderIds: [
      "1EaCHxX8deKmdDwmSw2PD1M4DWw8UrAoF",
      "12pqV-_P1cBc4sCmyhPPaLZGP0hIAu1d-",
    ],
    driveUrl: "https://drive.google.com/drive/folders/12pqV-_P1cBc4sCmyhPPaLZGP0hIAu1d-",
    starterQuestions: [
      "Explain the 6 WHO building blocks of a health system with a diagram.",
      "Give me a 5-step study strategy for KMTC Clinical Medicine finals.",
      "Explain how to answer structured OSCE stations calmly and completely.",
    ],
  },
];

export const ALL_SUBJECTS: StudySubject[] = [
  ...NURSING_SUBJECTS,
  ...CLINICAL_SUBJECTS,
];

export const GENERAL_STARTER_QUESTIONS = [
  "Draw a simple labelled diagram of the heart and explain blood flow.",
  "Explain hypertension simply with a labelled blood vessel diagram.",
  "Draw the 4 stages of normal labor clearly with a Kenyan ward example.",
  "Show me a simple IV drip rate calculation step by step.",
];
