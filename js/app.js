const SUPABASE_URL = 'https://rxbahesehorscvahxxbk.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_jnhyYFXgG-bJJFLRCq5LrA_ik5EV9I6';

const CARDS_PER_PAGE = 12;

let allCardsData = [];
let filteredCardsData = [];
let currentPage = 1;
let quizQuestions = [];
let currentUser = null;

let memoryFlippedCards = [];
let memoryMatchedPairs = 0;
let memoryMoves = 0;
let memoryLockBoard = false;

function showCustomAlert(message, title = 'PetThinks', icon = '🐾') {
  document.getElementById('customAlertTitle').innerText = title;
  document.getElementById('customAlertMessage').innerText = message;
  document.getElementById('customAlertIcon').innerText = icon;
  document.getElementById('customAlertModal').classList.add('active');
}

function closeCustomAlert(event) {
  if (!event || event.target.id === 'customAlertModal' || event.target.classList.contains('custom-alert-btn')) {
    document.getElementById('customAlertModal').classList.remove('active');
  }
}

async function supabaseRequest(endpoint, method = 'GET', body = null) {
  const options = {
    method,
    headers: {
      'apikey': SUPABASE_ANON_KEY,
      'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
      'Content-Type': 'application/json',
      'Prefer': 'return=representation'
    }
  };
  if (body) options.body = JSON.stringify(body);

  const res = await fetch(`${SUPABASE_URL}/rest/v1/${endpoint}`, options);
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || 'Error en la petición a Supabase');
  }
  return data;
}

document.addEventListener('DOMContentLoaded', async () => {
  const savedUser = localStorage.getItem('petthinks_user');
  if (savedUser) {
    currentUser = JSON.parse(savedUser);
    await syncUserFavoritesFromDB();
    checkUserSession();
  }

  await loadCardsJSONL();
  await loadQuizJSONL();

  const savedTheme = localStorage.getItem('petthinks_theme');
  if (savedTheme === 'dark') {
    document.body.classList.add('dark-theme');
    updateThemeButton(true);
  }
});

function goHome() {
  const searchInput = document.getElementById('globalSearch');
  if (searchInput) searchInput.value = '';

  const allBtn = document.getElementById('filterAllBtn');
  filterSpecies('all', allBtn);

  const healthNavBtn = document.querySelector('nav button[data-view="healthView"]');
  switchView('healthView', healthNavBtn);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function toggleMobileMenu() {
  const nav = document.getElementById('mainNav');
  if (nav) nav.classList.toggle('mobile-open');
}

function toggleDarkMode() {
  const isDark = document.body.classList.toggle('dark-theme');
  localStorage.setItem('petthinks_theme', isDark ? 'dark' : 'light');
  updateThemeButton(isDark);
}

function updateThemeButton(isDark) {
  const btn = document.getElementById('themeToggle');
  if (!btn) return;
  btn.innerHTML = isDark
    ? '☀️ <span class="theme-text">Claro</span>'
    : '🌙 <span class="theme-text">Oscuro</span>';
}


async function loadCardsJSONL() {
  allCardsData = [];
  await fetchJSONL('assets/data/perros.jsonl');
  await fetchJSONL('assets/data/gatos.jsonl');
  filteredCardsData = [...allCardsData];
  currentPage = 1;
  renderPaginatedCards();
}

async function fetchJSONL(path) {
  try {
    const res = await fetch(path);
    if (!res.ok) return;
    const text = await res.text();
    text.split('\n').filter(l => l.trim() !== '').forEach(line => {
      try { allCardsData.push(JSON.parse(line)); } catch (e) {}
    });
  } catch (e) {
    console.error('Error al cargar JSONL:', e);
  }
}

function renderPaginatedCards() {
  const container = document.getElementById('cardsGrid');
  const paginationEl = document.getElementById('paginationControls');
  container.innerHTML = '';

  if (filteredCardsData.length === 0) {
    container.innerHTML = '<p style="color: #718096;">No se encontraron fichas informativas.</p>';
    paginationEl.innerHTML = '';
    return;
  }

  const totalPages = Math.ceil(filteredCardsData.length / CARDS_PER_PAGE);
  if (currentPage > totalPages) currentPage = totalPages;

  const startIndex = (currentPage - 1) * CARDS_PER_PAGE;
  const endIndex = startIndex + CARDS_PER_PAGE;
  const pageItems = filteredCardsData.slice(startIndex, endIndex);

  pageItems.forEach(card => {
    const isFav = isCardFavorite(card.id);
    const cardEl = document.createElement('div');
    cardEl.className = 'card';
    cardEl.onclick = () => openDetailModal(card.id);

    const imgSrc = card.imagen_low || card.imagen || 'https://via.placeholder.com/300x160?text=PetThinks';
    cardEl.innerHTML = `
      <button class="btn-fav-card" title="Guardar en favoritos" onclick="toggleFavorite(event, '${card.id}', '${card.raza.replace(/'/g, "\\'")}')">
        ${isFav ? '❤️' : '🤍'}
      </button>
      <img src="${imgSrc}" class="card-img" alt="${card.raza}" loading="lazy">
      <span class="card-badge">${card.especie.toUpperCase()}</span>
      <h3>${card.raza}</h3>
      <p>${card.resumen}</p>
    `;
    container.appendChild(cardEl);
  });

  renderPaginationControls(totalPages);
}

function renderPaginationControls(totalPages) {
  const paginationEl = document.getElementById('paginationControls');
  paginationEl.innerHTML = '';

  if (totalPages <= 1) return;

  const prevBtn = document.createElement('button');
  prevBtn.className = 'page-btn';
  prevBtn.innerText = '« Anterior';
  prevBtn.disabled = currentPage === 1;
  prevBtn.onclick = () => {
    currentPage--;
    renderPaginatedCards();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  paginationEl.appendChild(prevBtn);

  for (let i = 1; i <= totalPages; i++) {
    const pageBtn = document.createElement('button');
    pageBtn.className = `page-btn ${i === currentPage ? 'active' : ''}`;
    pageBtn.innerText = i;
    pageBtn.onclick = () => {
      currentPage = i;
      renderPaginatedCards();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
    paginationEl.appendChild(pageBtn);
  }

  const nextBtn = document.createElement('button');
  nextBtn.className = 'page-btn';
  nextBtn.innerText = 'Siguiente »';
  nextBtn.disabled = currentPage === totalPages;
  nextBtn.onclick = () => {
    currentPage++;
    renderPaginatedCards();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  paginationEl.appendChild(nextBtn);
}

async function syncUserFavoritesFromDB() {
  if (!currentUser) return;
  try {
    const favs = await supabaseRequest(
      `fichasfavoritas?usuario_id=eq.${currentUser.Usuario_ID}&select=articulo_id,titulo_ficha`
    );
    currentUser.favoritos = favs.map(f => ({
      Articulo_ID: f.articulo_id,
      Titulo_Ficha: f.titulo_ficha
    }));
    saveUserLocally();
  } catch (e) {
    console.warn('No se pudieron sincronizar favoritos:', e);
  }
}

function isCardFavorite(cardId) {
  if (!currentUser || !Array.isArray(currentUser.favoritos)) return false;
  return currentUser.favoritos.some(f => f.Articulo_ID === cardId);
}

async function toggleFavorite(event, cardId, tituloFicha) {
  if (event) event.stopPropagation();

  if (!currentUser) {
    showCustomAlert('Inicia sesión o regístrate para guardar tus fichas favoritas.', 'Acceso requerido', '🔒');
    switchView('accountView');
    return;
  }

  if (!Array.isArray(currentUser.favoritos)) currentUser.favoritos = [];

  const idx = currentUser.favoritos.findIndex(f => f.Articulo_ID === cardId);
  if (idx > -1) {
    currentUser.favoritos.splice(idx, 1);
  } else {
    currentUser.favoritos.push({ Articulo_ID: cardId, Titulo_Ficha: tituloFicha });
  }

  saveUserLocally();
  renderPaginatedCards();
  updateProfileFavoritesList();

  try {
    await supabaseRequest('rpc/sp_togglefavorito', 'POST', {
      p_usuario_id: currentUser.Usuario_ID,
      p_articulo_id: cardId,
      p_titulo_ficha: tituloFicha
    });
  } catch (e) {
    console.error('Error al guardar favorito en PostgreSQL:', e);
  }
}

async function openDetailModal(id) {
  const item = allCardsData.find(c => c.id === id);
  if (!item) return;

  supabaseRequest('reportes', 'POST', {
    usuario_id: currentUser ? currentUser.Usuario_ID : null,
    articulo_id: id
  }).catch(() => {});

  const highImgSrc = item.imagen_high || item.imagen_low || item.imagen || 'https://via.placeholder.com/600x250?text=PetThinks+HD';
  const isFav = isCardFavorite(item.id);
  let fuentesHTML = '';
  if (Array.isArray(item.fuentes) && item.fuentes.length > 0) {
    fuentesHTML = `<ul class="sources-list">${item.fuentes.map(f => `<li>${f}</li>`).join('')}</ul>`;
  }

  const modalBody = document.getElementById('modalBody');
  modalBody.innerHTML = `
    <div style="margin-bottom: 1rem;">
      <img src="${highImgSrc}" class="modal-header-img" alt="${item.raza}">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-top:0.8rem; flex-wrap:wrap; gap:0.5rem;">
        <span class="card-badge">${item.especie.toUpperCase()}</span>
        <button class="btn-filter ${isFav ? 'active' : ''}" onclick="toggleFavorite(event, '${item.id}', '${item.raza.replace(/'/g, "\\'")}'); openDetailModal('${item.id}');">
          ${isFav ? '❤️ Guardada en Favoritos' : '🤍 Guardar en Favoritos'}
        </button>
      </div>
      <h2 style="color:var(--primary); margin-top:0.3rem;">${item.raza}</h2>
    </div>
    <div class="modal-section">
      <h4>📌 Información General</h4>
      <p>${item.info_general}</p>
    </div>
    <div class="modal-section">
      <h4>🍖 Alimentación</h4>
      <p>${item.alimentacion}</p>
    </div>
    <div class="modal-section">
      <h4>🛁 Cuidados y Bañado</h4>
      <p>${item.banado}</p>
    </div>
    <div class="modal-section">
      <h4>💉 Esquema de Vacunación</h4>
      <p>${item.vacunas}</p>
    </div>
    <div class="modal-section sources-section">
      <h4>📚 Fuentes / Referencias Médicas</h4>
      ${fuentesHTML}
    </div>
  `;
  document.getElementById('detailModal').classList.add('active');
}

function closeModal(event) {
  if (!event || event.target.id === 'detailModal' || event.target.classList.contains('modal-close')) {
    document.getElementById('detailModal').classList.remove('active');
  }
}

// Cambiar entre Quiz y Memorama
function switchGameMode(mode) {
  const isQuiz = mode === 'quiz';
  document.getElementById('tabQuizBtn').classList.toggle('active', isQuiz);
  document.getElementById('tabMemoryBtn').classList.toggle('active', !isQuiz);

  document.getElementById('quizGamePanel').style.display = isQuiz ? 'block' : 'none';
  document.getElementById('memoryGamePanel').style.display = isQuiz ? 'none' : 'block';

  if (isQuiz) {
    loadRandomQuestion();
  } else {
    initMemoryGame();
  }
}

async function loadQuizJSONL() {
  try {
    const res = await fetch('assets/data/preguntas.jsonl');
    if (!res.ok) return;
    const text = await res.text();
    quizQuestions = text.split('\n').filter(l => l.trim()).map(l => JSON.parse(l));
    loadRandomQuestion();
  } catch (e) {
    console.error('Error al cargar preguntas:', e);
  }
}

function loadRandomQuestion() {
  if (quizQuestions.length === 0) return;

  const feedbackEl = document.getElementById('quizFeedback');
  const badgeEl = document.getElementById('quizSpeciesBadge');
  feedbackEl.innerText = '';

  let availableQuestions = [...quizQuestions];
  const petPref = currentUser && currentUser.Mascota_Preferida
    ? currentUser.Mascota_Preferida.toLowerCase()
    : 'ambos';

  if (petPref === 'perro' || petPref === 'gato') {
    const filteredByPet = quizQuestions.filter(
      q => !q.especie || q.especie.toLowerCase() === petPref || q.especie.toLowerCase() === 'ambos'
    );
    if (filteredByPet.length > 0) availableQuestions = filteredByPet;
    badgeEl.innerText = petPref === 'perro'
      ? '🐶 Preguntas personalizadas para: Perros'
      : '🐱 Preguntas personalizadas para: Gatos';
  } else {
    badgeEl.innerText = '🐶🐱 Preguntas para: Ambos (Perros y Gatos)';
  }

  const q = availableQuestions[Math.floor(Math.random() * availableQuestions.length)];
  document.getElementById('quizQuestion').innerText = q.pregunta;

  const options = [
    { text: q.correcta, isCorrect: true },
    { text: q.incorrecta1, isCorrect: false },
    { text: q.incorrecta2, isCorrect: false },
    { text: q.incorrecta3, isCorrect: false }
  ].filter(o => o.text).sort(() => Math.random() - 0.5);

  const optionsContainer = document.getElementById('quizOptions');
  optionsContainer.innerHTML = '';

  options.forEach(opt => {
    const btn = document.createElement('button');
    btn.className = 'btn-option';
    btn.innerText = opt.text;
    btn.onclick = async () => {
      document.querySelectorAll('.btn-option').forEach(b => b.disabled = true);

      if (opt.isCorrect) {
        btn.classList.add('correct');
        feedbackEl.style.color = '#2f855a';
        feedbackEl.innerText = '✅ ¡Correcto! +10 puntos añadidos a tu perfil.';
        await registerQuizAnswer(q.id, true, 10);
      } else {
        btn.classList.add('wrong');
        feedbackEl.style.color = '#c53030';
        feedbackEl.innerText = `❌ Incorrecto. La respuesta correcta es: "${q.correcta}".`;
        await registerQuizAnswer(q.id, false, 0);
      }
    };
    optionsContainer.appendChild(btn);
  });
}

//Memorama animal
function initMemoryGame() {
  const grid = document.getElementById('memoryGrid');
  if (!grid || allCardsData.length === 0) return;

  memoryFlippedCards = [];
  memoryMatchedPairs = 0;
  memoryMoves = 0;
  memoryLockBoard = false;

  document.getElementById('memoryMoves').innerText = 'Movimientos: 0';
  document.getElementById('memoryPairs').innerText = 'Parejas: 0 / 6';

  let pool = allCardsData.filter(c => c.imagen || c.imagen_low);
  const petPref = currentUser && currentUser.Mascota_Preferida
    ? currentUser.Mascota_Preferida.toLowerCase()
    : 'ambos';

  if (petPref === 'perro' || petPref === 'gato') {
    const filtered = pool.filter(c => c.especie.toLowerCase() === petPref);
    if (filtered.length >= 6) pool = filtered;
  }

  const selected = [...pool].sort(() => Math.random() - 0.5).slice(0, 6);
  const deck = [...selected, ...selected].sort(() => Math.random() - 0.5);

  grid.innerHTML = '';
  deck.forEach(animal => {
    const imgUrl = animal.imagen_low || animal.imagen;
    const card = document.createElement('div');
    card.className = 'memory-card';
    card.dataset.id = animal.id;
    card.innerHTML = `
      <div class="memory-card-inner">
        <div class="memory-front">🐾</div>
        <div class="memory-back">
          <img src="${imgUrl}" alt="${animal.raza}">
          <span>${animal.raza}</span>
        </div>
      </div>
    `;
    card.onclick = () => flipMemoryCard(card);
    grid.appendChild(card);
  });
}

function flipMemoryCard(card) {
  if (memoryLockBoard || card.classList.contains('flipped') || card.classList.contains('matched')) {
    return;
  }

  card.classList.add('flipped');
  memoryFlippedCards.push(card);

  if (memoryFlippedCards.length === 2) {
    memoryMoves++;
    document.getElementById('memoryMoves').innerText = `Movimientos: ${memoryMoves}`;
    checkMemoryMatch();
  }
}

async function checkMemoryMatch() {
  const [card1, card2] = memoryFlippedCards;
  const isMatch = card1.dataset.id === card2.dataset.id;

  if (isMatch) {
    card1.classList.add('matched');
    card2.classList.add('matched');
    memoryFlippedCards = [];
    memoryMatchedPairs++;
    document.getElementById('memoryPairs').innerText = `Parejas: ${memoryMatchedPairs} / 6`;

    if (memoryMatchedPairs === 6) {
      if (currentUser) {
        await registerQuizAnswer(999, true, 20);
        showCustomAlert(
          `¡Completaste el memorama en ${memoryMoves} movimientos! Se sumaron +20 puntos a tu perfil.`,
          '¡Excelente Memoria!',
        );
      } else {
        showCustomAlert(
          `¡Completaste el memorama en ${memoryMoves} movimientos! Inicia sesión para acumular puntos en tu perfil.`,
          '¡Juego Completado!'
        );
      }
    }
  } else {
    memoryLockBoard = true;
    setTimeout(() => {
      card1.classList.remove('flipped');
      card2.classList.remove('flipped');
      memoryFlippedCards = [];
      memoryLockBoard = false;
    }, 850);
  }
}

async function registerQuizAnswer(preguntaId, esCorrecta, puntos) {
  if (!currentUser) return;

  currentUser.Puntuacion_Total = (currentUser.Puntuacion_Total || 0) + puntos;
  currentUser.Nivel_Alcanzado = Math.floor(currentUser.Puntuacion_Total / 50) + 1;

  try {
    const result = await supabaseRequest('rpc/sp_registrarrespuestaquiz', 'POST', {
      p_usuario_id: currentUser.Usuario_ID,
      p_pregunta_id: Number(preguntaId) || 0,
      p_es_correcta: esCorrecta,
      p_puntos: puntos
    });
    if (Array.isArray(result) && result.length > 0) {
      currentUser.Puntuacion_Total = result[0].puntuacion_total;
      currentUser.Nivel_Alcanzado = result[0].nivel_alcanzado;
    }
  } catch (e) {
    console.error('Error al registrar puntaje en PostgreSQL:', e);
  }

  saveUserLocally();
  checkUserSession();
}

function switchView(viewId, btn) {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.getElementById(viewId).classList.add('active');

  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  const profileHeaderBtn = document.getElementById('headerProfileBtn');
  if (profileHeaderBtn) profileHeaderBtn.classList.remove('active');

  if (btn) {
    btn.classList.add('active');
  } else if (viewId === 'accountView' && profileHeaderBtn) {
    profileHeaderBtn.classList.add('active');
  } else {
    const matchingNav = document.querySelector(`.nav-btn[data-view="${viewId}"]`);
    if (matchingNav) matchingNav.classList.add('active');
  }

  const nav = document.getElementById('mainNav');
  if (nav) nav.classList.remove('mobile-open');

  if (viewId === 'accountView') checkUserSession();
  if (viewId === 'gameView') loadRandomQuestion();
}

function showAccountSubView(subView) {
  document.getElementById('loginBox').style.display = subView === 'login' ? 'block' : 'none';
  document.getElementById('registerBox').style.display = subView === 'register' ? 'block' : 'none';
  document.getElementById('profileBox').style.display = subView === 'profile' ? 'block' : 'none';
}

function saveUserLocally() {
  if (currentUser) {
    localStorage.setItem('petthinks_user', JSON.stringify(currentUser));
  } else {
    localStorage.removeItem('petthinks_user');
  }
}

function checkUserSession() {
  const headerAvatar = document.getElementById('headerAvatar');
  const headerText = document.getElementById('headerProfileText');

  if (currentUser) {
    const initials = currentUser.Nombre.substring(0, 2).toUpperCase();
    const firstName = currentUser.Nombre.split(' ')[0];
    const petLabel = currentUser.Mascota_Preferida === 'Perro'
      ? '🐶 Perro'
      : currentUser.Mascota_Preferida === 'Gato'
        ? '🐱 Gato'
        : '🐶🐱 Ambos';

    if (headerAvatar) headerAvatar.innerText = initials;
    if (headerText) headerText.innerText = firstName;

    document.getElementById('profileName').innerText = currentUser.Nombre;
    document.getElementById('profileEmail').innerText = currentUser.Correo;
    document.getElementById('profilePet').innerText = petLabel;
    document.getElementById('profilePoints').innerText = `⭐ ${currentUser.Puntuacion_Total || 0} pts`;
    document.getElementById('profileLevel').innerText = `🏆 Nivel ${currentUser.Nivel_Alcanzado || 1}`;
    document.getElementById('profileAvatar').innerText = initials;
    document.getElementById('changeProfilePet').value = currentUser.Mascota_Preferida || 'Ambos';

    updateProfileFavoritesList();
    showAccountSubView('profile');
  } else {
    if (headerAvatar) headerAvatar.innerText = '👤';
    if (headerText) headerText.innerText = 'Iniciar Sesión';
    showAccountSubView('login');
  }
}

function updateProfileFavoritesList() {
  const list = document.getElementById('savedCardsList');
  if (!list) return;
  list.innerHTML = '';

  if (!currentUser || !Array.isArray(currentUser.favoritos) || currentUser.favoritos.length === 0) {
    list.innerHTML = '<li style="color:#718096;">Aún no has guardado fichas favoritas. Haz clic en el corazón 🤍 de cualquier ficha.</li>';
    return;
  }

  currentUser.favoritos.forEach(fav => {
    const li = document.createElement('li');
    li.innerHTML = `
      <span style="cursor:pointer; color:var(--primary); font-weight:600;" onclick="openDetailModal('${fav.Articulo_ID}')">
        📌 ${fav.Titulo_Ficha}
      </span>
      <button style="background:none; border:none; color:#e53e3e; cursor:pointer; font-weight:bold;" onclick="toggleFavorite(event, '${fav.Articulo_ID}', '${fav.Titulo_Ficha}')">
        Quitar ✕
      </button>
    `;
    list.appendChild(li);
  });
}

async function handleLogin(e) {
  e.preventDefault();
  const correo = document.getElementById('loginEmail').value.trim();
  const contrasena = document.getElementById('loginPassword').value;

  try {
    const rows = await supabaseRequest('rpc/sp_loginusuario', 'POST', {
      p_correo: correo,
      p_contrasena: contrasena
    });

    if (!Array.isArray(rows) || rows.length === 0) {
      showCustomAlert('El correo o la contraseña son incorrectos.', 'Error de acceso', '❌');
      return;
    }

    const u = rows[0];
    currentUser = {
      Usuario_ID: u.usuario_id,
      Nombre: u.nombre,
      Correo: u.correo,
      Mascota_Preferida: u.mascota_preferida,
      Puntuacion_Total: u.puntuacion_total,
      Nivel_Alcanzado: u.nivel_alcanzado,
      favoritos: []
    };

    await syncUserFavoritesFromDB();
    saveUserLocally();
    checkUserSession();
    renderPaginatedCards();
    showCustomAlert(`¡Bienvenido de nuevo, ${currentUser.Nombre}!`, 'Sesión Iniciada', '🐶');
  } catch (err) {
    showCustomAlert('Error al iniciar sesión: ' + err.message, 'Error', '⚠️');
  }
}

async function handleRegister(e) {
  e.preventDefault();
  const nombre = document.getElementById('regName').value.trim();
  const correo = document.getElementById('regEmail').value.trim();
  const mascota = document.getElementById('regPet').value;
  const contrasena = document.getElementById('regPassword').value;

  try {
    const rows = await supabaseRequest('rpc/sp_registrarusuario', 'POST', {
      p_nombre: nombre,
      p_correo: correo,
      p_contrasena: contrasena,
      p_mascota_preferida: mascota
    });

    const u = rows[0];
    currentUser = {
      Usuario_ID: u.usuario_id,
      Nombre: u.nombre,
      Correo: u.correo,
      Mascota_Preferida: u.mascota_preferida,
      Puntuacion_Total: u.puntuacion_total,
      Nivel_Alcanzado: u.nivel_alcanzado,
      favoritos: []
    };

    saveUserLocally();
    checkUserSession();
    renderPaginatedCards();
    showCustomAlert(`¡Cuenta creada con éxito! Bienvenido a PetThinks, ${currentUser.Nombre}.`, 'Registro Exitoso', '🎉');
  } catch (err) {
    showCustomAlert(err.message || 'Error al registrar usuario.', 'Error de Registro', '⚠️');
  }
}

async function updateUserPetPreference(nuevaMascota) {
  if (!currentUser) return;
  currentUser.Mascota_Preferida = nuevaMascota;

  try {
    await supabaseRequest('rpc/sp_actualizarmascota', 'POST', {
      p_usuario_id: currentUser.Usuario_ID,
      p_mascota_preferida: nuevaMascota
    });
  } catch (e) {
    console.error('Error al actualizar mascota:', e);
  }

  saveUserLocally();
  checkUserSession();
  loadRandomQuestion();
  initMemoryGame();
  showCustomAlert(`Preferencia actualizada a: ${nuevaMascota}.`, 'Perfil Actualizado', '✅');
}

function handleLogout() {
  currentUser = null;
  saveUserLocally();
  checkUserSession();
  renderPaginatedCards();
  showCustomAlert('Has cerrado sesión correctamente.', 'Hasta pronto', '👋');
}

function filterSpecies(species, btn) {
  document.querySelectorAll('.filter-group .btn-filter').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');

  currentPage = 1;
  if (species === 'all') {
    filteredCardsData = [...allCardsData];
  } else if (species === 'favoritos') {
    if (!currentUser) {
      showCustomAlert('Inicia sesión para ver tus fichas favoritas.', 'Acceso requerido', '❤️');
      filteredCardsData = [];
    } else {
      const favIds = (currentUser.favoritos || []).map(f => f.Articulo_ID);
      filteredCardsData = allCardsData.filter(c => favIds.includes(c.id));
    }
  } else {
    filteredCardsData = allCardsData.filter(c => c.especie.toLowerCase() === species.toLowerCase());
  }

  renderPaginatedCards();
}

function cleanText(text) {
  if (!text) return '';
  return text.toString().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function searchCards() {
  const rawQuery = document.getElementById('globalSearch').value;
  const cleanedQuery = cleanText(rawQuery).trim();

  if (cleanedQuery === '') {
    const activeFilterBtn = document.querySelector('.filter-group .btn-filter.active');
    const txt = activeFilterBtn ? activeFilterBtn.innerText.toLowerCase() : 'todos';
    if (txt.includes('perro')) filterSpecies('perro', activeFilterBtn);
    else if (txt.includes('gato')) filterSpecies('gato', activeFilterBtn);
    else if (txt.includes('favoritos')) filterSpecies('favoritos', activeFilterBtn);
    else filterSpecies('all', activeFilterBtn);
    return;
  }

  const searchTerms = cleanedQuery.split(/\s+/);
  currentPage = 1;
  filteredCardsData = allCardsData.filter(item => {
    const tagsText = Array.isArray(item.etiquetas) ? item.etiquetas.join(' ') : '';
    const fuentesText = Array.isArray(item.fuentes) ? item.fuentes.join(' ') : (item.fuentes || '');
    const fullContent = cleanText(`
      ${item.raza} ${item.especie} ${item.resumen} ${item.info_general}
      ${item.alimentacion} ${item.banado} ${item.vacunas} ${tagsText} ${fuentesText}
    `);
    return searchTerms.some(term => fullContent.includes(term));
  });

  renderPaginatedCards();
}