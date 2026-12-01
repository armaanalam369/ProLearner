/**
 * WiseChoice ApexPrep — Master Data Registry (Version 1.9)
 * Cumulative Dataset: PDF-1 through PDF-10 Integrated (1,000 Questions | 63 Curated Smart Notes)
 */
window.APEX_MANIFEST = {
  appVersion: "v1.9",
  lastUpdated: "2026-12-01",
  targetTotalPdfs: 40,
  targetTotalQuestions: 4000,
  pdfs: [
    {
      pdfId: "PDF_01",
      fileName: "DATA_PDF-1.js",
      title: "PSC Clerkship 2024 Mini Mock Test 01 (History, Geography, English, Maths)",
      isSample: false,
      questionCount: 100,
      noteCount: 8,
      subjects: ["History", "Geography", "English", "Mathematics"],
      integratedDate: "2026-12-01"
    },
    {
      pdfId: "PDF_02",
      fileName: "DATA_PDF-2.js",
      title: "PSC Clerkship 2024 Mini Mock Test 02 (Biology & Indian Polity)",
      isSample: false,
      questionCount: 100,
      noteCount: 6,
      subjects: ["Biology", "Polity"],
      integratedDate: "2026-12-01"
    },
    {
      pdfId: "PDF_03",
      fileName: "DATA_PDF-3.js",
      title: "PSC Clerkship Services 2024 Mini Mock Test 03 (Static GK, Physics Units, Phrasal Verbs)",
      isSample: false,
      questionCount: 100,
      noteCount: 5,
      subjects: ["Static GK", "Physics", "English"],
      integratedDate: "2026-12-01"
    },
    {
      pdfId: "PDF_04",
      fileName: "DATA_PDF-4.js",
      title: "PSC Clerkship Services 2024 Mini Mock Test 04 (Atomic Structure, British Conquest, Economics, English)",
      isSample: false,
      questionCount: 100,
      noteCount: 7,
      subjects: ["Physics", "History", "Economics", "English"],
      integratedDate: "2026-12-01"
    },
    {
      pdfId: "PDF_05",
      fileName: "DATA_PDF-5.js",
      title: "PSC Clerkship 2024 Mini Mock Test 05 (Current Affairs, Physics Kinematics, English Grammar, Profit & Loss)",
      isSample: false,
      questionCount: 100,
      noteCount: 7,
      subjects: ["Current Affairs", "Physics", "English", "Mathematics"],
      integratedDate: "2026-12-01"
    },
    {
      pdfId: "PDF_06",
      fileName: "DATA_PDF-6.js",
      title: "PSC Clerkship Services 2024 Mini Mock Test 06 (Arab Conquest, Delhi Sultanate, Drainage, Climate, Soil, Simple & Compound Sentences)",
      isSample: false,
      questionCount: 100,
      noteCount: 6,
      subjects: ["History", "Geography", "English"],
      integratedDate: "2026-12-01"
    },
    {
      pdfId: "PDF_07",
      fileName: "DATA_PDF-7.js",
      title: "PSC Clerkship Services 2024 Mini Mock Test 07 (Endocrine System, Skeletal System, Borrowed Features, Union & Territory, Fundamental Rights)",
      isSample: false,
      questionCount: 100,
      noteCount: 6,
      subjects: ["Biology", "Polity"],
      integratedDate: "2026-12-01"
    },
    {
      pdfId: "PDF_08",
      fileName: "DATA_PDF-8.js",
      title: "PSC Clerkship Services 2024 Mini Mock Test 08 (National Parks, Dances, Newton's Laws, Work-Power-Energy, Ratio & Proportion)",
      isSample: false,
      questionCount: 100,
      noteCount: 6,
      subjects: ["Static GK", "Physics", "Mathematics"],
      integratedDate: "2026-12-01"
    },
    {
      pdfId: "PDF_09",
      fileName: "DATA_PDF-9.js",
      title: "PSC Clerkship Services 2024 Mini Mock Test 09 (Mahajanapadas, Maurya Empire, Unemployment, Poverty, Conjunctions, Adjectives, Determiners)",
      isSample: false,
      questionCount: 100,
      noteCount: 6,
      subjects: ["History", "Economics", "English"],
      integratedDate: "2026-12-01"
    },
    {
      pdfId: "PDF_10",
      fileName: "DATA_PDF-10.js",
      title: "PSC Clerkship Services 2024 Mini Mock Test 10 (Periodic Table, Oxidation & Reduction, March-April Current Affairs, Average)",
      isSample: false,
      questionCount: 100,
      noteCount: 6,
      subjects: ["Chemistry", "Current Affairs", "Mathematics"],
      integratedDate: "2026-12-01"
    }
  ]
};

window.APEX_DATA_BANK = {
  questions: [],
  notes: [],
  registerPdfData(pdfMeta, questionsArray, notesArray) {
    const existingIds = new Set(this.questions.map(q => q.id));
    const uniqueNewQuestions = questionsArray.filter(q => !existingIds.has(q.id));
    this.questions.push(...uniqueNewQuestions);

    const existingNoteIds = new Set(this.notes.map(n => n.id));
    const uniqueNewNotes = notesArray.filter(n => !existingNoteIds.has(n.id));
    this.notes.push(...uniqueNewNotes);
  }
};