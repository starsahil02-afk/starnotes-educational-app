/* ============================================================
   Preview catalogue — shown only when the backend is not yet
   connected, so the interface can be reviewed end to end.
   Real content is always managed by the administrator.
   ============================================================ */

const S = (id, name, icon, isExtra = false, description = "") => ({
  id, name, icon, is_extra: isExtra, description, sort_order: 0,
});

export const DEMO_SUBJECTS = [
  S("demo-phy", "Engineering Physics", "atom", false, "Mechanics, optics, oscillations, electromagnetism and modern physics — unit-wise handwritten notes."),
  S("demo-math", "Engineering Mathematics-I", "sigma", false, "Differential calculus, matrices, sequences and series, multivariable calculus."),
  S("demo-ai", "Introduction to AI", "cpu", false, "Foundations of artificial intelligence, agents, search, knowledge representation and learning."),
  S("demo-cfet", "CFET", "leaf", false, "Communication skills, fundamentals of entrepreneurship and technical presentation."),
  S("demo-uhv", "UHV (Universal Human Values)", "heart", false, "Human values, harmony in self, family, society and nature."),
  S("demo-beee", "BEEE (Basic Electrical & Electronics Engineering)", "bolt", false, "DC circuits, AC fundamentals, transformers, machines and basic electronics."),
  S("demo-c", "C Programming", "code", true, "Extra subject — from your first program to pointers, structures and file handling."),
];

const U = (id, subject_id, unit_number, title) => ({ id, subject_id, unit_number, title });

export const DEMO_UNITS = [
  U("u-phy-1", "demo-phy", 1, "Oscillations & Waves"),
  U("u-phy-2", "demo-phy", 2, "Optics & Interference"),
  U("u-phy-3", "demo-phy", 3, "Electromagnetism"),
  U("u-math-1", "demo-math", 1, "Matrices & Determinants"),
  U("u-math-2", "demo-math", 2, "Differential Calculus"),
  U("u-math-3", "demo-math", 3, "Sequences & Series"),
  U("u-ai-1", "demo-ai", 1, "Foundations of AI"),
  U("u-ai-2", "demo-ai", 2, "Search & Problem Solving"),
  U("u-ai-3", "demo-ai", 3, "Knowledge & Learning"),
  U("u-cfet-1", "demo-cfet", 1, "Communication Skills"),
  U("u-cfet-2", "demo-cfet", 2, "Entrepreneurship Fundamentals"),
  U("u-uhv-1", "demo-uhv", 1, "Introduction to Values"),
  U("u-uhv-2", "demo-uhv", 2, "Harmony in Self & Society"),
  U("u-beee-1", "demo-beee", 1, "DC Circuits"),
  U("u-beee-2", "demo-beee", 2, "AC Fundamentals"),
  U("u-beee-3", "demo-beee", 3, "Transformers & Machines"),
  U("u-c-1", "demo-c", 1, "Basics of C"),
  U("u-c-2", "demo-c", 2, "Control Flow & Functions"),
  U("u-c-3", "demo-c", 3, "Pointers & Structures"),
];

const C = (id, unit_id, subject_id, n, title, description, topics) => ({
  id, unit_id, subject_id, chapter_number: n, title, description, topics, is_published: true,
});

export const DEMO_CHAPTERS = [
  C("c-phy-1", "u-phy-1", "demo-phy", 1, "Simple Harmonic Motion", "Equation of SHM, energy, damped and forced oscillations.", ["SHM", "Energy", "Damping"]),
  C("c-phy-2", "u-phy-1", "demo-phy", 2, "Superposition of Waves", "Beats, stationary waves and resonance.", ["Beats", "Stationary waves"]),
  C("c-phy-3", "u-phy-2", "demo-phy", 3, "Interference & Diffraction", "Young's double slit, Newton's rings, single slit diffraction.", ["Interference", "Diffraction"]),
  C("c-phy-4", "u-phy-2", "demo-phy", 4, "Polarisation of Light", "Brewster's law, Malus law, double refraction.", ["Polarisation"]),
  C("c-phy-5", "u-phy-3", "demo-phy", 5, "Maxwell's Equations", "Displacement current and electromagnetic wave equations.", ["Maxwell", "EM waves"]),
  C("c-math-1", "u-math-1", "demo-math", 1, "Rank of a Matrix", "Echelon form, consistency of linear systems.", ["Rank", "Echelon"]),
  C("c-math-2", "u-math-1", "demo-math", 2, "Eigenvalues & Eigenvectors", "Cayley–Hamilton theorem and diagonalisation.", ["Eigenvalues", "Cayley-Hamilton"]),
  C("c-math-3", "u-math-2", "demo-math", 3, "Successive Differentiation", "Leibnitz theorem, expansion of functions.", ["Leibnitz", "Taylor"]),
  C("c-math-4", "u-math-2", "demo-math", 4, "Partial Differentiation", "Euler's theorem, maxima and minima.", ["Partial derivatives"]),
  C("c-math-5", "u-math-3", "demo-math", 5, "Convergence of Series", "Comparison, ratio, root and integral tests.", ["Convergence"]),
  C("c-ai-1", "u-ai-1", "demo-ai", 1, "What is Artificial Intelligence", "History, definitions, AI vs ML vs DL.", ["AI", "ML"]),
  C("c-ai-2", "u-ai-1", "demo-ai", 2, "Intelligent Agents", "Agent types, environments, PEAS model.", ["Agents", "PEAS"]),
  C("c-ai-3", "u-ai-2", "demo-ai", 3, "Uninformed Search", "BFS, DFS, uniform cost search and complexity.", ["BFS", "DFS"]),
  C("c-ai-4", "u-ai-2", "demo-ai", 4, "Informed Search & A*", "Heuristics, greedy best first, A* algorithm.", ["A*", "Heuristics"]),
  C("c-ai-5", "u-ai-3", "demo-ai", 5, "Knowledge Representation", "Propositional and predicate logic, inference.", ["Logic", "Inference"]),
  C("c-cfet-1", "u-cfet-1", "demo-cfet", 1, "Effective Communication", "Process, barriers and 7 C's of communication.", ["7 C's", "Barriers"]),
  C("c-cfet-2", "u-cfet-1", "demo-cfet", 2, "Technical Report Writing", "Structure, referencing and presentation skills.", ["Report writing"]),
  C("c-cfet-3", "u-cfet-2", "demo-cfet", 3, "Startup & Innovation Basics", "Idea validation, business models, funding.", ["Startup", "Business model"]),
  C("c-uhv-1", "u-uhv-1", "demo-uhv", 1, "Need for Value Education", "Self exploration, natural acceptance.", ["Self exploration"]),
  C("c-uhv-2", "u-uhv-2", "demo-uhv", 2, "Harmony in the Self", "Body, self, happiness and its continuity.", ["Harmony", "Self"]),
  C("c-uhv-3", "u-uhv-2", "demo-uhv", 3, "Harmony in Society & Nature", "Family, trust, co-existence, eco balance.", ["Society", "Nature"]),
  C("c-beee-1", "u-beee-1", "demo-beee", 1, "Ohm's Law & Kirchhoff's Laws", "Series-parallel networks, mesh and nodal analysis.", ["KVL", "KCL"]),
  C("c-beee-2", "u-beee-1", "demo-beee", 2, "Network Theorems", "Thevenin, Norton, superposition and maximum power.", ["Thevenin"]),
  C("c-beee-3", "u-beee-2", "demo-beee", 3, "Single Phase AC Circuits", "Phasors, impedance, power factor and resonance.", ["Phasors", "RLC"]),
  C("c-beee-4", "u-beee-3", "demo-beee", 4, "Transformers", "Construction, EMF equation and losses.", ["Transformer"]),
  C("c-beee-5", "u-beee-3", "demo-beee", 5, "DC Machines & Diodes", "Motor principle, half and full wave rectifiers.", ["DC motor", "Rectifier"]),
  C("c-c-1", "u-c-1", "demo-c", 1, "History & Structure of a C Program", "Compiler, tokens, first program, comments.", ["Compiler", "Tokens"]),
  C("c-c-2", "u-c-1", "demo-c", 2, "Data Types & Operators", "Primitive types, type conversion, operator precedence.", ["Data types", "Operators"]),
  C("c-c-3", "u-c-2", "demo-c", 3, "Control Statements", "if-else, switch, loops and jump statements.", ["Loops", "Switch"]),
  C("c-c-4", "u-c-2", "demo-c", 4, "Functions & Recursion", "Call by value, scope, storage classes.", ["Functions", "Recursion"]),
  C("c-c-5", "u-c-3", "demo-c", 5, "Arrays & Strings", "1D/2D arrays, string handling functions.", ["Arrays", "Strings"]),
  C("c-c-6", "u-c-3", "demo-c", 6, "Pointers, Structures & Files", "Pointer arithmetic, structs, file I/O.", ["Pointers", "File I/O"]),
];

export const DEMO_NOTES = DEMO_CHAPTERS.slice(0, 8).map((ch, i) => ({
  id: "n-" + ch.id,
  chapter_id: ch.id,
  title: ch.title + " — Full Notes",
  storage_path: "",
  page_count: 12 + i * 3,
  file_size: (1.4 + i * 0.35) * 1024 * 1024,
  uploaded_at: new Date(Date.now() - (i + 1) * 86400000 * 2).toISOString(),
  download_count: 240 - i * 17,
  is_published: true,
  chapters: {
    id: ch.id,
    title: ch.title,
    subject_id: ch.subject_id,
    subjects: { name: DEMO_SUBJECTS.find((s) => s.id === ch.subject_id)?.name || "" },
  },
}));
