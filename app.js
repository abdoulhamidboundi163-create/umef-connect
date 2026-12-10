// =========================================================
// CONFIGURATION SUPABASE (À REMPLIR PAR MOUHAMADOU)
// =========================================================
const SUPABASE_URL = "COLLE_TON_URL_SUPABASE_ICI";
const SUPABASE_ANON_KEY = "COLLE_TA_CLE_ANON_ICI";

let supabaseClient = null;
if (SUPABASE_URL.startsWith("http")) {
  supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
}

// Données de secours (les 6 programmes officiels de la FSTA)
let programmesData = [
  { id: "1", code: "LIC_IASA", name: "IA et Stratégies d’Affaires", level: "Licence", duration_years: 3 },
  { id: "2", code: "LIC_IA_APP", name: "IA Appliquée", level: "Licence", duration_years: 3 },
  { id: "3", code: "LIC_SIA", name: "Science Informatique Appliquée", level: "Licence", duration_years: 3 },
  { id: "4", code: "MAS_IADS", name: "IA et Data Science", level: "Master", duration_years: 2 },
  { id: "5", code: "MAS_CYBER", name: "Cybersécurité et SSI", level: "Master", duration_years: 2 },
  { id: "6", code: "MAS_ROBOT", name: "Robotique et Systèmes Intelligents", level: "Master", duration_years: 2 }
];
let programmeSelectionne = programmesData[1];

// Navigation entre écrans
function allerEcran(idEcran) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById(idEcran).classList.add('active');
}

// 1. Connexion OTP
async function envoyerOtp() {
  const email = document.getElementById('input-email').value.trim();
  if (!email) return alert("Entre ton adresse e-mail !");

  if (supabaseClient) {
    const { error } = await supabaseClient.auth.signInWithOtp({ email });
    if (error) {
      document.getElementById('login-msg').innerText = "Erreur : " + error.message;
      return;
    }
  }
  document.getElementById('otp-box').style.display = 'block';
  document.getElementById('login-msg').style.color = '#0A4D2E';
  document.getElementById('login-msg').innerText = "Code envoyé ! (En mode démo sans Supabase, tape 123456)";
}

async function verifierOtp() {
  const email = document.getElementById('input-email').value.trim();
  const token = document.getElementById('input-otp').value.trim();

  if (supabaseClient) {
    const { error } = await supabaseClient.auth.verifyOtp({ email, token, type: 'email' });
    if (error) {
      document.getElementById('login-msg').style.color = '#B71C1C';
      document.getElementById('login-msg').innerText = "Code invalide ou expiré.";
      return;
    }
    const { data } = await supabaseClient.from('programmes').select('*');
    if (data && data.length > 0) programmesData = data;
  }
  afficherProgrammes('Tous');
  allerEcran('screen-home');
}

// 2. Affichage et filtrage des programmes
function afficherProgrammes(filtre) {
  const container = document.getElementById('liste-programmes');
  container.innerHTML = "";
  const liste = filtre === 'Tous' ? programmesData : programmesData.filter(p => p.level === filtre);

  liste.forEach(prog => {
    const div = document.createElement('div');
    div.className = 'prog-card';
    div.innerHTML = `<div class="lvl">${prog.level} (${prog.duration_years} ans)</div><div class="title">${prog.name}</div>`;
    div.onclick = () => ouvrirFiche(prog);
    container.appendChild(div);
  });
}

function filtrerProgrammes(niveau, btn) {
  document.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
  btn.classList.add('active');
  afficherProgrammes(niveau);
}

// 3. Test d'orientation
function calculerOrientation() {
  const niveau = document.getElementById('q1').value;
  const gout = document.getElementById('q2').value;
  let conseille = programmesData.find(p => p.level === niveau && p.code.includes(gout)) || programmesData[1];

  const resBox = document.getElementById('quiz-result');
  resBox.style.display = 'block';
  resBox.innerHTML = `<strong>Filière conseillée (92% de correspondance) :</strong><br>${conseille.name} (${conseille.level})<br><br>
  <button class="btn-primary" onclick='ouvrirFiche(${JSON.stringify(conseille)})'>Postuler à cette filière</button>`;
}

// 4. Fiche et Candidature
function ouvrirFiche(prog) {
  programmeSelectionne = prog;
  document.getElementById('prog-level').innerText = `${prog.level.toUpperCase()} · ${prog.duration_years} ANS`;
  document.getElementById('prog-title').innerText = prog.name;
  allerEcran('screen-apply');
}

async function soumettreDossier() {
  const cv = document.getElementById('file-cv').files[0];
  const diplome = document.getElementById('file-diplome').files[0];
  const cni = document.getElementById('file-cni').files[0];

  if (!cv || !diplome || !cni) {
    document.getElementById('apply-msg').innerText = "Veuillez joindre les 3 pièces (CV, Diplôme, CNI).";
    return;
  }
  if (cv.size > 5242880 || diplome.size > 5242880 || cni.size > 5242880) {
    document.getElementById('apply-msg').innerText = "Erreur : un fichier dépasse la limite de 5 Mo.";
    return;
  }

  let numeroDossier = `${programmeSelectionne.code}-2026-0014`;

  // Si Supabase est connecté, on appelle la vraie fonction RPC submit_application
  if (supabaseClient) {
    const { data: userData } = await supabaseClient.auth.getUser();
    const uid = userData.user.id;
    const docs = [];
    for (const [type, file] of [['CV', cv], ['DIPLOME', diplome], ['CNI', cni]]) {
      const path = `${uid}/${Date.now()}_${type}.pdf`;
      await supabaseClient.storage.from('dossiers_fsta').upload(path, file);
      docs.push({ doc_type: type, storage_path: path, mime_type: file.type, size_bytes: file.size });
    }
    const { data, error } = await supabaseClient.rpc('submit_application', {
      p_programme_id: programmeSelectionne.id,
      p_docs: docs
    });
    if (error) {
      document.getElementById('apply-msg').innerText = "Erreur serveur : " + error.message;
      return;
    }
    numeroDossier = data.dossier_number;
  }

  document.getElementById('num-dossier').innerText = numeroDossier;
  allerEcran('screen-suivi');
}