// Courses by year, from the MUST College of Oral and Dental Surgery "Courses Study Plan & Scientific Content"
// (scanned PDF, pages 2 to 7). Codes and credit hours as the plan prints them.
// Course row: [id, name, code, [credit hours in the first semester, in the second]]; null = not taught that semester.
// id = data/<id>.json when the course has content. cr = the plan's printed credit total per semester.
window.YEARS = [
  {n: 1, sem: ["101", "102"], cr: [16, 15], courses: [
    ["hdent", "Human Dentition", "HDENT 101 · 102", [3, 3]],
    ["gchem", "General Chemistry", "GCHEM 101", [2, null]], ["phys", "Physics", "PHYS 101", [2, null]],
    ["biol", "Cell Biology and Genetics", "BIOL 101", [2, null]],
    ["ganat", "General Anatomy", "GANAT 102", [null, 2]], ["gphys1", "General Physiology", "GPHYS 102", [null, 1]],
    ["bichem", "Biochemistry", "BICHEM 102", [null, 2]], ["hist", "General Histology", "HIST 102", [null, 2]],
    ["uarab", "Arabic Language", "UARAB 101", [2, null]], ["ucomp", "Computer Science Skills", "UCOMP 101", [2, null]],
    ["uengl", "English Language Skills", "UENGL 101", [null, 2]],
    ["elec1", "Elective courses", "Electives", [3, 3]]]},
  {n: 2, sem: ["201", "202"], cr: [18, 15], courses: [
    ["anat", "Head and Neck Anatomy", "ANAT 201", [3, null]], ["oralbio", "Oral Biology", "OBIOL 201 · 202", [3, 3]],
    ["dmat", "Dental Biomaterials", "DMAT 201 · 202", [2, 3]], ["patho", "General Pathology", "GPATH 201 · 202", [2, 2]],
    ["physio", "General Physiology", "GPHYS 201", [2, null]], ["micro", "General Microbiology", "MICBIO 202", [null, 3]],
    ["infec", "Infection Control", "INFEC 202", [null, 2]], ["pharm", "Pharmacology", "PHARM 202", [null, 2]],
    ["ureq", "Elective University Requirements (three courses)", "University electives", [6, null]]]},
  {n: 3, sem: ["301", "302"], cr: [18, 18], courses: [
    ["opath", "Oral and Maxillofacial Pathology", "OPATH 301 · 302", [3, 3]],
    ["removable", "Technology of Removable Prosthodontics", "RPROTH 301 · 302", [3, 3]],
    ["fixed", "Technology of Fixed Prosthodontics", "FPROTH 301 · 302", [3, 3]],
    ["operative", "Technology of Operative Dentistry", "OPDENT 301 · 302", [3, 3]],
    ["gsurg", "General Surgery (302: with ENT and Ophthalmology)", "GSURG 301 · 302", [2, 2]],
    ["gmed", "General Medicine (302: with Dermatology)", "DGMED 301 · 302", [2, 2]],
    ["apharm", "Applied Pharmacology", "APHARM 301", [2, null]],
    ["orad", "Oral and Maxillofacial Radiology", "ORAD 302", [null, 2]]]},
  {n: 4, sem: ["401", "402"], cr: [18, 18], courses: [
    ["omed", "Oral Medicine", "OMED 401 · 402", [1, 1]], ["ortho", "Orthodontics", "ORTHO 401 · 402", [2, 2]],
    ["removable4", "Removable Prosthodontics", "RPROTH 401 · 402", [2, 2]],
    ["fixed4", "Fixed Prosthodontics", "FPROTH 401 · 402", [2, 2]],
    ["operative4", "Operative Dentistry", "OPDENT 401 · 402", [2, 2]],
    ["endo", "Technology of Endodontics", "ENDO 401 · 402", [2, 2]],
    ["orad4", "Oral and Maxillofacial Radiology", "ORAD 401", [2, null]],
    ["odiag", "Oral Diagnosis", "ODIAG 401 · 402", [2, 2]],
    ["osurg", "Oral and Maxillofacial Surgery", "OSURG 401 · 402", [3, 3]],
    ["codent", "Community Dentistry", "CODENT 402", [null, 2]]]},
  {n: 5, sem: ["501", "502"], cr: [21, 23], courses: [
    ["omed5", "Oral Medicine", "OMED 501 · 502", [2, 2]], ["perio", "Periodontics", "PERIO 501 · 502", [3, 3]],
    ["pedo", "Pediatric Dentistry", "PEDO 501 · 502", [2, 2]],
    ["osurg5", "Oral and Maxillofacial Surgery", "OSURG 501 · 502", [3, 3]],
    ["removable5", "Removable Prosthodontics", "RPROTH 501 · 502", [3, 3]], ["fixed5", "Fixed Prosthodontics", "FPROTH 501 · 502", [3, 3]],
    ["operative5", "Operative Dentistry", "OPDENT 501 · 502", [3, 3]], ["endo5", "Endodontics", "ENDO 501 · 502", [2, 2]],
    ["imp", "Basics of Implantology", "IMP 502", [null, 2]]]}
];
// Rows that are not study courses in this hub (no question bank is planned for them).
window.NO_BANK = {elec1: 1, ureq: 1};
// The plan's two elective lists (pages 7, 9, 10 and 20), with the course goal the plan prints.
// [name, code, credit hours, goal, Arabic name]
window.ELECTIVES = [
  ["Introduction to Medical and Dental Laser Applications I", "LAZ 1E", 2, "Basic laser knowledge as a new modality in the dental and medical fields, then more advanced laser knowledge (the plan also lists Clinical Applications of Laser in Dental Practice II under this code). 1 theory hour and 2 practical hours.", "مقدمة على تطبيقات الليزر في المجالات الطبية وطب الأسنان"],
  ["Dental Photography", "DPH 1E", 2, "The fundamentals of dental photography as a gate to digital dentistry. 1 theory hour and 2 practical hours.", "تصوير الأسنان"],
  ["Medical Ethics", "METH 1E", 1, "Principles of medical ethics, the code of ethics and code of conduct, patient-centred and physician-centred interviewing skills, and research ethics. 1 theory hour.", "أخلاقيات وقواعد المهنة"],
  ["Entrepreneurship and Project Management", "EPMAG 1E", 1, "How to identify a specific commercial project to start, focus on it, provide and organise the resources it needs, and take risks in order to make a profit. 1 theory hour.", "ريادة الأعمال وإدارة المشاريع"],
  ["First Aid and Emergency", "FIRS 301E", 3, "Principles of first aid and action at an emergency: the human body, basic life support (CPR and AED), bleeding and shock, wounds, dressings and bandages, burns, injuries, poisoning, bites and stings, heat illnesses and drowning, with their signs, symptoms and precautions. 2 theory hours and 2 practical hours.", "إسعافات أولية"],
  ["Activity", "ACT E", 2, "Sports activities. The plan prints no course goal for it. 1 theory hour and 2 practical hours.", "الأنشطة الرياضية"],
  ["Quality Control and Clinic Management", "QUACC 1E", 1, "Clinic management as a set of techniques whose goal is quality, people-centred, effective and safe patient care that is also efficient, timely and fair. 1 theory hour.", "مراقبة الجودة وإدارة العيادة"]
];
window.UNI_ELECTIVES = [
  ["Modern Arts", "UMART 101", 0, "The arts of the Renaissance and of modern times and their pioneers, the historical, social and cultural conditions behind each style, and the schools of modernity and post-modernism."],
  ["Communication and Presentation Skills", "UCOMM 101", 0, "Communication skills for good and successful communication with yourself and the people around you, and the knowledge about communication that helps private and professional life."],
  ["Psychology", "UHUMN 101", 0, "The concept of psychology, its beginnings and theories and its main sections, with a focus on memory, intelligence and its tests, learning, motivation and emotion, and how personality is built."],
  ["Scientific and Critical Thinking", "UHUMN 102", 0, "The skills of scientific and critical thinking for solving scientific and everyday problems, by applying the scientific methods the course presents."],
  ["Etiquette and Protocol", "UPRO 101", 0, "Etiquette and protocol: rules of conduct, greetings, handshakes, introductions and visits, and the protocol of conferences, parties and banquets."],
  ["Business Management", "UBA 101", 0, "The main administrative functions: leadership, planning, decision-making, organisation and supervision, and why management matters to companies, managers and individuals."],
  ["Labor Market", "ULM 101", 0, "How the labour market performs and develops, how employers and workers respond to wages, prices and profits, and the skills needed to enter and compete in it."],
  ["Body Language and Communication", "UBL 101", 0, "Oral, written and non-verbal communication (body language), how to read each kind, and the obstacles to communication and how to overcome them."],
  ["Professional Ethics", "UPES 101", 0, "Professional ethics and why they matter: rights, duties and responsibilities towards work, colleagues, superiors and society, with real cases such as abuse of authority and conflict of interests."],
  ["Ancient Egyptian Art", "UEGY 101", 0, "The main features of ancient Egyptian art in the Old Kingdom (architecture, sculpture and more) and the factors that shaped it."],
  ["Electronic Crimes", "UCC 101", 0, "The nature and forms of electronic and information crimes, how to confront and protect against them, electronic security, and the legal framework and rights of a person exposed to them."],
  ["Website Design", "UWEB 101", 0, "The basic tools for building a website: choosing a design for the service it offers, the elements every site needs, and writing HTML and HTML 5 with their tags."],
  ["First Aid", "UFA 101", 0, "The foundations of first aid: giving first aid to an injured person, prevention and care, and judging how serious an injury is."],
  ["Contemporary National and International Issues", "UCNI 101", 0, "The main contemporary challenges that face Egyptian and international society (political, economic and social, and how they overlap) and how society confronts them."]
];
// One colour and a two letter mark per live course.
window.COURSE_STYLE = {
  micro:     {c: "#1B7A58", k: "Mi"},
  patho:     {c: "#A3273A", k: "Pa"},
  physio:    {c: "#3A4FB0", k: "Ph"},
  oralbio:   {c: "#9A6A0E", k: "Ob"},
  fixed:     {c: "#1F7A8C", k: "Fp"},
  removable: {c: "#A83E74", k: "Rp"},
  operative: {c: "#B8531A", k: "Op"},
  hdent:     {c: "#2E6FA8", k: "Hd"},
  gchem:     {c: "#7A4FB0", k: "Ch"},
  phys:      {c: "#3B6E8F", k: "Py"},
  biol:      {c: "#4E8A2E", k: "Bi"},
  ganat:     {c: "#8C3B2E", k: "An"},
  gphys1:    {c: "#4A5BC4", k: "Gp"},
  bichem:    {c: "#B0472E", k: "Bc"},
  hist:      {c: "#A2457E", k: "Hi"},
  ucomp:     {c: "#4B5866", k: "Cs"},
  uengl:     {c: "#2F7D7A", k: "En"},
  uarab:     {c: "#6B5B2E", k: "Ar"},
  anat:      {c: "#7E2F45", k: "Hn"},
  dmat:      {c: "#5E7A1E", k: "Dm"},
  infec:     {c: "#1E6E8C", k: "Ic"},
  pharm:     {c: "#8C5A1E", k: "Pm"},
  opath:     {c: "#9C2F5A", k: "Mp"},
  gmed:      {c: "#2E5E9C", k: "Md"},
  gsurg:     {c: "#6E3A8C", k: "Sg"},
  apharm:    {c: "#A0662A", k: "Ap"},
  orad:      {c: "#3F4E6B", k: "Rd"},
  ortho:     {c: "#1F7A6C", k: "Or"},
  orad4:     {c: "#4A4F8C", k: "Rd"},
  removable4: {c: "#8A4B6E", k: "Rp"},
  osurg:     {c: "#A23B2E", k: "Os"},
  operative4: {c: "#2C6E63", k: "Op"}
};
// No exam countdown on the public hub: it serves every year. Add [course id, ISO date, time] rows to bring it back.
window.FINALS = [];

// How each course has been examined, as class groups reported it for Fall 2026 (students' and class reps' word unless a doctor wrote it).
// Shown on the Exam tab. Formats change between terms: the lecturer's announcement is what counts.
window.EXAM_FORMAT = {
  patho: "Final: multiple choice, plus two written questions of 5 marks each (a comparison table to complete, then enumerate or complete). The oral is held with the final. Practical: pictures of slides and specimens.",
  anat: "Final: multiple choice (single best answer, matching and cases), plus written questions on topics the department names beforehand.",
  physio: "Final: multiple choice, plus written questions. This term the written part comes from the Pituitary lecture and from the regulation part of Blood pressure. Students expect the oral as a true or false sheet in the same sitting.",
  oralbio: "Practical: 25 marks, multiple choice on pictures (pictures from outside the slides are possible). The final has a written part and an oral.",
  micro: "Practical: multiple choice on pictures, out of 25. Final: multiple choice and written.",
  dmat: "Coursework quizzes, a practical station exam (OSPE) and a final with a written part.",
  fixed: "Course total 150: final 90 (theory 50, practical 25, oral 15) and coursework 60 (two quizzes of 15, attendance and practical work 20, assignment 10).",
  removable: "Theory final with a practical exam; an oral was used for excuse exams.",
  uarab: "Students report true or false and multiple choice, with many questions taken from the lectures' own examples."
};
