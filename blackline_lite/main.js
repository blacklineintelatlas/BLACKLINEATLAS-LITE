// Configuration
const SECTIONS = [
    {
        id: 'conflictos',
        title: 'Conflictos activos',
        description: 'Resumen de frentes abiertos y puntos calientes.',
        riskLevel: 'alto',
        notes: `• Ucrania-Rusia: Invasión rusa con frente estancado, combates intensos y sin resolución cercana.

• Franja de Gaza: Guerra entre Israel y Hamás con riesgo de arrastre regional.

• Sudán: Guerra civil entre ejército y milicias con crisis humanitaria masiva.

• Taiwán y Mar de China: Aumento de la presión militar china y tensión con EE.UU.

• Sahel/África occidental: Insurgencia yihadista y golpes militares mantienen la región inestable.`
    },
    {
        id: 'ataques',
        title: 'Ataques / escalada',
        description: 'Incidentes, ataques y pasos hacia la escalada.',
        riskLevel: 'alto',
        notes: `• Ucrania: Ataques rusos a infraestructura crítica y ofensivas con drones, con riesgo de incidentes OTAN.

• Gaza/Israel: Bombardeos, incursiones, cohetes y represalias entre Israel, Hamás y aliados.

• Sudán: Avances de milicias sobre ciudades clave y aumento de desplazamientos.

• Asia-Pacífico: Maniobras e incidentes de "zona gris" entre China, Taiwán y potencias aliadas.

• Sahel/RDC: Emboscadas, ataques yihadistas y lucha por minas y minerales estratégicos.`
    },
    {
        id: 'vigilancia',
        title: 'Vigilancia estratégica',
        description: 'Indicadores a medio y largo plazo que no deben perderse de vista.',
        riskLevel: 'moderado',
        notes: `• Competencia EE.UU.-China: Rivalidad estratégica que eleva el riesgo de escaladas en Asia.

• Vulnerabilidad de suministros: Cadenas de energía, alimentos y minerales expuestos a conflictos y clima extremo.

• Normalización de guerras: Los conflictos largos generan fatiga internacional y bloquean soluciones.

• Inestabilidad interna: Protestas, populismos y cambios políticos alteran alianzas y políticas exteriores.`
    }
];

const STORAGE_KEY = 'blacklineLiteState';
const MAP_STORAGE_KEY = 'blacklineLiteMap';
const NEWS_API_KEY = 'cd709f165a59434ab7b485e4a75069ab';

// State Management
let appState = {};
let mapMarkers = [];
let mapInstance = null;
let newsRefreshInterval = null;

function loadState() {
    const stored = localStorage.getItem(STORAGE_KEY);
    let savedState = stored ? JSON.parse(stored) : {};

    // SIEMPRE usamos riskLevel y notes del código (tus actualizaciones)
    // Solo mantenemos el estado "reviewed" del usuario
    SECTIONS.forEach(section => {
        appState[section.id] = {
            riskLevel: section.riskLevel || null,  // ← SIEMPRE del código
            notes: section.notes || '',             // ← SIEMPRE del código
            reviewed: savedState[section.id]?.reviewed || false,  // ← Del localStorage
            lastUpdated: new Date().toLocaleTimeString('es-ES')
        };
    });

    saveState();
}

function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(appState));
}

function updateSectionState(id, updates) {
    if (!appState[id]) appState[id] = {};
    appState[id] = { ...appState[id], ...updates };
    appState[id].lastUpdated = new Date().toLocaleTimeString('es-ES');
    saveState();
    updateCardUI(id);
}

function renderCards() {
    const grid = document.getElementById('cards-grid');
    grid.innerHTML = '';

    SECTIONS.forEach(section => {
        const state = appState[section.id] || {};
        const card = document.createElement('div');
        card.className = `card ${state.reviewed ? 'reviewed' : ''}`;
        card.id = `card-${section.id}`;
        card.dataset.risk = state.riskLevel || 'none';

        card.innerHTML = `
            <div class="card-header">
                <div class="card-title-group">
                    <h3 class="card-title">${section.title}</h3>
                    <p class="card-desc">${section.description}</p>
                </div>
                <div class="risk-badge ${state.riskLevel || ''}" id="badge-${section.id}">
                    ${state.riskLevel ? state.riskLevel.toUpperCase() : 'PENDIENTE'}
                </div>
            </div>
            <div class="card-body">
                <div class="notes-display">${state.notes || 'Sin información'}</div>
            </div>
            <div class="card-footer">
                <span class="last-updated" id="time-${section.id}">Última actualización: ${state.lastUpdated || '--:--:--'}</span>
                <button class="review-btn ${state.reviewed ? 'is-reviewed' : ''}" onclick="toggleReview('${section.id}')" id="btn-review-${section.id}">
                    ${state.reviewed ? 'REVISADO ✓' : 'MARCAR REVISADO'}
                </button>
            </div>
        `;
        grid.appendChild(card);
    });
}

function updateCardUI(id) {
    const state = appState[id];
    const card = document.getElementById(`card-${id}`);
    if (!card) return;

    const badge = document.getElementById(`badge-${id}`);
    badge.className = `risk-badge ${state.riskLevel || ''}`;
    badge.innerText = state.riskLevel ? state.riskLevel.toUpperCase() : 'PENDIENTE';

    const buttons = card.querySelectorAll('.risk-btn');
    buttons.forEach(btn => {
        btn.classList.remove('selected-bajo', 'selected-moderado', 'selected-alto');
        if (btn.innerText.toLowerCase() === state.riskLevel) {
            btn.classList.add(`selected-${state.riskLevel}`);
        }
    });

    const timeDisplay = document.getElementById(`time-${id}`);
    timeDisplay.innerText = `Última actualización: ${state.lastUpdated}`;

    const reviewBtn = document.getElementById(`btn-review-${id}`);
    reviewBtn.className = `review-btn ${state.reviewed ? 'is-reviewed' : ''}`;
    reviewBtn.innerText = state.reviewed ? 'REVISADO ✓' : 'MARCAR REVISADO';

    if (state.reviewed) {
        card.classList.add('reviewed');
    } else {
        card.classList.remove('reviewed');
    }

    card.dataset.risk = state.riskLevel || 'none';
}

window.setRisk = function (id, level) {
    updateSectionState(id, { riskLevel: level });
};

window.toggleReview = function (id) {
    const currentState = appState[id] ? appState[id].reviewed : false;
    updateSectionState(id, { reviewed: !currentState });
};

let noteTimeout;
window.handleNoteInput = function (id, textarea) {
    clearTimeout(noteTimeout);
    noteTimeout = setTimeout(() => {
        updateSectionState(id, { notes: textarea.value });
    }, 500);
};

function startClock() {
    const timeEl = document.getElementById('header-timestamp');
    setInterval(() => {
        const now = new Date();
        const dateStr = now.toISOString().split('T')[0];
        const timeStr = now.toLocaleTimeString('es-ES');
        timeEl.innerText = `Actualizado: ${dateStr} ${timeStr}`;
    }, 1000);
}

function initFilters() {
    const buttons = document.querySelectorAll('.filter-btn');
    buttons.forEach(btn => {
        btn.addEventListener('click', () => {
            buttons.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            const filter = btn.dataset.filter;
            filterCards(filter);
        });
    });
}

function filterCards(filter) {
    const cards = document.querySelectorAll('.card');
    cards.forEach(card => {
        if (filter === 'all') {
            card.style.display = 'flex';
        } else {
            const risk = card.dataset.risk;
            card.style.display = (risk === filter) ? 'flex' : 'none';
        }
    });
}

// MAP MODULE
function initMap() {
    mapInstance = L.map('map').setView([20, 0], 2);
    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
        subdomains: 'abcd',
        maxZoom: 19
    }).addTo(mapInstance);

    loadMapState();
    renderMarkers();
    document.getElementById('marker-form').addEventListener('submit', handleMarkerSubmit);
}

function loadMapState() {
    const stored = localStorage.getItem(MAP_STORAGE_KEY);
    if (stored) {
        mapMarkers = JSON.parse(stored);
    } else {
        mapMarkers = [
            { id: '1', title: 'Zona de Exclusión', lat: 51.505, lng: -0.09, risk: 'moderado' },
            { id: '2', title: 'Puesto de Mando', lat: 40.4168, lng: -3.7038, risk: 'bajo' },
            { id: '3', title: 'Foco Activo', lat: 48.8566, lng: 2.3522, risk: 'alto' }
        ];
        saveMapState();
    }
}

function saveMapState() {
    localStorage.setItem(MAP_STORAGE_KEY, JSON.stringify(mapMarkers));
}

function handleMarkerSubmit(e) {
    e.preventDefault();
    const title = document.getElementById('marker-title').value;
    const lat = parseFloat(document.getElementById('marker-lat').value);
    const lng = parseFloat(document.getElementById('marker-lng').value);
    const risk = document.getElementById('marker-risk').value;

    if (!title || isNaN(lat) || isNaN(lng)) return;

    const newMarker = {
        id: Date.now().toString(),
        title, lat, lng, risk
    };

    mapMarkers.push(newMarker);
    saveMapState();
    addMarkerToMap(newMarker);
    e.target.reset();
}

function renderMarkers() {
    mapMarkers.forEach(marker => addMarkerToMap(marker));
}

function addMarkerToMap(markerData) {
    let color = '#1C7C3A';
    if (markerData.risk === 'moderado') color = '#C9A227';
    if (markerData.risk === 'alto') color = '#C3102E';

    const circle = L.circleMarker([markerData.lat, markerData.lng], {
        color: color,
        fillColor: color,
        fillOpacity: 0.5,
        radius: 8
    }).addTo(mapInstance);

    circle.bindPopup(`
        <strong style="color:black">${markerData.title}</strong><br>
        <span style="color:black">Riesgo: ${markerData.risk.toUpperCase()}</span>
    `);
}

// NEWS MODULE
const LOCATION_KEYWORDS = [
    'Ukraine', 'Ucrania', 'Russia', 'Rusia', 'China', 'Taiwan', 'Taiwán',
    'Israel', 'Gaza', 'Iran', 'Irán', 'Syria', 'Siria', 'Yemen',
    'North Korea', 'Corea del Norte', 'South Korea', 'Corea del Sur',
    'Afghanistan', 'Afganistán', 'Iraq', 'Irak', 'Pakistan', 'Pakistán',
    'India', 'Japan', 'Japón', 'Poland', 'Polonia', 'Germany', 'Alemania',
    'France', 'Francia', 'UK', 'Reino Unido', 'USA', 'Estados Unidos',
    'Turkey', 'Turquía', 'Saudi Arabia', 'Arabia Saudí', 'Egypt', 'Egipto'
];

function initNews() {
    document.getElementById('news-form').addEventListener('submit', handleNewsSubmit);

    // Auto-fetch inicial
    fetchAndDisplayNews('', 'us');

    // Auto-refresh cada hora (3600000 ms)
    newsRefreshInterval = setInterval(() => {
        console.log('🔄 Auto-refresh de noticias...');
        fetchAndDisplayNews('', 'us');
    }, 3600000);
}

async function fetchAndDisplayNews(query, country) {
    try {
        const articles = await fetchNews(query, country);
        renderNews(articles);
        await processNewsLocations(articles);
    } catch (err) {
        console.error('Fetch failed:', err);
        document.getElementById('news-results').innerHTML = `
            <p class="news-hint" style="color: #C3102E;">
                ⚠️ ERROR: ${err.message}<br>
                <small>Verifica tu API Key o la conexión.</small>
            </p>`;
    }
}

async function handleNewsSubmit(e) {
    e.preventDefault();
    const query = document.getElementById('news-query').value.trim();
    const country = document.getElementById('news-country').value.trim();
    const resultsContainer = document.getElementById('news-results');

    if (!query && !country) {
        resultsContainer.innerHTML = '<p class="news-hint" style="color:red">Introduce una palabra clave o un código de país.</p>';
        return;
    }

    resultsContainer.innerHTML = '<p class="news-hint">🔍 Buscando inteligencia...</p>';

    try {
        const articles = await fetchNews(query, country);
        renderNews(articles);
        await processNewsLocations(articles);
    } catch (error) {
        console.error(error);
        resultsContainer.innerHTML = `<p class="news-hint" style="color: #C3102E;">Error: ${error.message}</p>`;
    }
}

async function fetchNews(query, country) {
    const url = new URL('https://newsapi.org/v2/top-headlines');
    url.searchParams.set('pageSize', '10');

    if (country) {
        url.searchParams.set('country', country.toLowerCase());
    }

    if (query) {
        url.searchParams.set('q', query);
    } else {
        url.searchParams.set('category', 'general');
    }

    url.searchParams.set('apiKey', NEWS_API_KEY);
    const proxyUrl = 'https://corsproxy.io/?' + encodeURIComponent(url.toString());

    const response = await fetch(proxyUrl);

    if (!response.ok) {
        throw new Error('HTTP ' + response.status + ': ' + response.statusText);
    }

    const data = await response.json();

    if (data.status === 'error') {
        throw new Error(data.message || 'API error');
    }

    return data.articles || [];
}

function renderNews(articles) {
    const container = document.getElementById('news-results');
    container.innerHTML = '';

    if (!articles || articles.length === 0) {
        container.innerHTML = '<p class="news-hint">📭 Sin resultados operativos.</p>';
        return;
    }

    articles.forEach(article => {
        if (article.title === '[Removed]') return;

        const date = new Date(article.publishedAt).toLocaleString('es-ES', {
            day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'
        });

        const item = document.createElement('div');
        item.className = 'news-item';
        item.innerHTML = `
            <a href="${article.url}" target="_blank" rel="noopener noreferrer" class="news-title">
                ${article.title}
            </a>
            <div class="news-meta">
                <span>${article.source.name}</span>
                <span>${date}</span>
            </div>
            ${article.description ? `<p class="news-desc">${article.description}</p>` : ''}
        `;
        container.appendChild(item);
    });
}

async function processNewsLocations(articles) {
    if (!articles || articles.length === 0) return;

    const locationsFound = new Set();

    articles.slice(0, 5).forEach(article => {
        const text = `${article.title} ${article.description || ''}`;

        LOCATION_KEYWORDS.forEach(keyword => {
            if (text.includes(keyword) && !locationsFound.has(keyword)) {
                locationsFound.add(keyword);
            }
        });
    });

    for (const location of locationsFound) {
        await geocodeAndAddMarker(location);
        await sleep(1000);
    }
}

async function geocodeAndAddMarker(locationName) {
    try {
        const url = 'https://nominatim.openstreetmap.org/search?q=' + encodeURIComponent(locationName) + '&format=json&limit=1';

        const response = await fetch(url, {
            headers: {
                'User-Agent': 'BlacklineAtlas/1.0'
            }
        });

        if (!response.ok) return;

        const data = await response.json();

        if (data && data.length > 0) {
            const lat = parseFloat(data[0].lat);
            const lon = parseFloat(data[0].lon);

            const exists = mapMarkers.some(m =>
                Math.abs(m.lat - lat) < 0.1 &&
                Math.abs(m.lng - lon) < 0.1
            );

            if (!exists) {
                const newMarker = {
                    id: 'news-' + Date.now() + '-' + locationName,
                    title: '📰 ' + locationName,
                    lat: lat,
                    lng: lon,
                    risk: 'moderado'
                };

                mapMarkers.push(newMarker);
                saveMapState();
                addMarkerToMap(newMarker);

                console.log('✅ Marcador añadido: ' + locationName);
            }
        }
    } catch (error) {
        console.error('Error geocodificando ' + locationName + ':', error);
    }
}

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

// INITIALIZATION
document.addEventListener('DOMContentLoaded', () => {
    loadState();
    renderCards();
    startClock();
    initFilters();
    initMap();
    initNews();
});
