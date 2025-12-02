// ========================================
// MILITARY AIR TRAFFIC MODULE (OSINT) - ENHANCED
// Using ADS-B Exchange (primary) + OpenSky (fallback)
// ========================================

// Military callsign patterns (expanded)
const MILITARY_PATTERNS = [
    'RCH', 'REACH', 'HOMER', 'P8', 'P3', 'AF', 'USAF', 'RAF', 'NATO', 'ARMY',
    'NAVY', 'MARINE', 'TIGER', 'EAGLE', 'VIPER', 'SPEED', 'COBRA', 'RAIDER',
    'EVAC', 'MEDIC', 'TANKER', 'AWACS', 'GUARD', 'ANGEL', 'SENTRY',
    'CNV', 'RRR', 'ASCOT', 'SPAR', 'LAGR', 'ENVOY', 'DUKE', 'MAGMA',
    'GRZLY', 'FURY', 'SNAKE', 'HAWK', 'BONE', 'JAKE', 'VENOM', 'CHAOS'
];

// Aircraft type icons (using Unicode characters)
const AIRCRAFT_ICONS = {
    fighter: '🛩️',      // Fighter jets
    transport: '✈️',    // Military transport
    helicopter: '🚁',   // Helicopters
    tanker: '⛽',       // Refueling tankers
    awacs: '📡',        // AWACS/Surveillance
    bomber: '💣',       // Bombers
    default: '✈️'       // Default
};

// Map instance for military flights
let militaryMap = null;
let militaryMarkers = {};
let currentDataSource = 'ADS-B Exchange';

// Initialize military flight map
function initMilitaryMap() {
    if (militaryMap) return;

    militaryMap = L.map('military-map').setView([30, 0], 3);

    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
        subdomains: 'abcd',
        maxZoom: 19
    }).addTo(militaryMap);

    console.log('✈️ Military flight map initialized');
}

// Check if callsign matches military patterns
function isMilitaryAircraft(callsign) {
    if (!callsign) return false;
    const cs = callsign.trim().toUpperCase();
    return MILITARY_PATTERNS.some(pattern => cs.includes(pattern));
}

// Determine aircraft type from callsign
function getAircraftType(callsign, category) {
    if (!callsign) return 'default';

    const cs = callsign.toUpperCase();

    // Tankers
    if (cs.includes('TANKER') || cs.includes('RRR')) return 'tanker';

    // AWACS/Surveillance
    if (cs.includes('AWACS') || cs.includes('SENTRY') || cs.includes('MAGMA')) return 'awacs';

    // Helicopters
    if (category && category.includes('HELI')) return 'helicopter';

    // Fighters
    if (cs.includes('VIPER') || cs.includes('EAGLE') || cs.includes('RAPTOR')) return 'fighter';

    // Bombers
    if (cs.includes('BONE') || cs.includes('BUFF')) return 'bomber';

    // Transport
    if (cs.includes('REACH') || cs.includes('CNV') || cs.includes('SPAR')) return 'transport';

    return 'default';
}

// Fetch from ADS-B Exchange (primary source)
async function fetchADSBExchange() {
    const statusEl = document.getElementById('military-status');

    try {
        // Note: ADS-B Exchange API may require CORS proxy
        const corsProxy = 'https://corsproxy.io/?';
        const apiUrl = 'https://globe.adsbexchange.com/data/aircraft.json';

        const response = await fetch(corsProxy + encodeURIComponent(apiUrl));

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const data = await response.json();

        if (!data || !data.aircraft || data.aircraft.length === 0) {
            throw new Error('No data from ADS-B Exchange');
        }

        // Filter military aircraft
        const militaryFlights = data.aircraft
            .filter(ac => {
                const callsign = ac.flight || ac.r || '';
                return isMilitaryAircraft(callsign);
            })
            .map(ac => ({
                icao24: ac.hex || 'UNKNOWN',
                callsign: (ac.flight || ac.r || 'UNKNOWN').trim(),
                registration: ac.r || 'N/A',
                type: ac.t || 'N/A',
                latitude: ac.lat,
                longitude: ac.lon,
                altitude: ac.alt_baro ? Math.round(ac.alt_baro) : (ac.alt_geom ? Math.round(ac.alt_geom) : 'N/A'),
                velocity: ac.gs ? Math.round(ac.gs) : 'N/A',
                heading: ac.track ? Math.round(ac.track) : 'N/A',
                verticalRate: ac.baro_rate || ac.geom_rate || 0,
                onGround: ac.alt_baro === 'ground',
                squawk: ac.squawk || 'N/A',
                category: ac.category || '',
                source: 'ADS-B Exchange'
            }))
            .filter(flight => flight.latitude && flight.longitude);

        currentDataSource = 'ADS-B Exchange';
        return militaryFlights;

    } catch (error) {
        console.warn('ADS-B Exchange failed, trying OpenSky...', error);
        return null; // Will trigger fallback
    }
}

// Fetch from OpenSky Network (fallback)
async function fetchOpenSky() {
    try {
        const response = await fetch('https://opensky-network.org/api/states/all');

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const data = await response.json();

        if (!data || !data.states || data.states.length === 0) {
            return [];
        }

        const militaryFlights = data.states
            .filter(state => isMilitaryAircraft(state[1]))
            .map(state => ({
                icao24: state[0],
                callsign: (state[1] || 'UNKNOWN').trim(),
                registration: 'N/A',
                type: 'N/A',
                latitude: state[6],
                longitude: state[5],
                altitude: state[7] ? Math.round(state[7] * 3.28084) : 'N/A',
                velocity: state[9] ? Math.round(state[9] * 1.94384) : 'N/A',
                heading: state[10] ? Math.round(state[10]) : 'N/A',
                verticalRate: state[11] || 0,
                onGround: state[8],
                squawk: 'N/A',
                category: '',
                source: 'OpenSky Network'
            }))
            .filter(flight => flight.latitude && flight.longitude);

        currentDataSource = 'OpenSky Network';
        return militaryFlights;

    } catch (error) {
        console.error('OpenSky also failed:', error);
        return [];
    }
}

// Main fetch function with fallback
async function fetchMilitaryFlights() {
    const statusEl = document.getElementById('military-status');
    statusEl.innerHTML = '<span style="color: #C9A227;">🔄 Consultando fuentes OSINT...</span>';

    // Try ADS-B Exchange first
    let flights = await fetchADSBExchange();

    // Fallback to OpenSky if needed
    if (!flights || flights.length === 0) {
        flights = await fetchOpenSky();
    }

    if (!flights || flights.length === 0) {
        statusEl.innerHTML = '<span style="color: #888;">📭 No se detectaron aeronaves militares</span>';
        return [];
    }

    const source = flights[0]?.source || 'Unknown';
    statusEl.innerHTML = `<span style="color: #4ade80;">✅ ${flights.length} aeronave(s) detectada(s) | Fuente: ${source}</span>`;

    return flights;
}

// Render military flights on map
function renderMilitaryFlights(flights) {
    if (!militaryMap) return;

    // Clear existing markers
    Object.values(militaryMarkers).forEach(marker => {
        militaryMap.removeLayer(marker);
    });
    militaryMarkers = {};

    // Add new markers
    flights.forEach(flight => {
        if (!flight.latitude || !flight.longitude) return;

        const aircraftType = getAircraftType(flight.callsign, flight.category);
        const iconEmoji = AIRCRAFT_ICONS[aircraftType] || AIRCRAFT_ICONS.default;

        // Create custom icon
        const icon = L.divIcon({
            className: 'military-aircraft-icon',
            html: `<div style="font-size: 24px; text-align: center; transform: rotate(${flight.heading}deg);">${iconEmoji}</div>`,
            iconSize: [30, 30],
            iconAnchor: [15, 15]
        });

        const marker = L.marker([flight.latitude, flight.longitude], { icon })
            .addTo(militaryMap);

        // Enhanced popup content
        const adsb_link = `https://globe.adsbexchange.com/?icao=${flight.icao24}`;
        const vRate = flight.verticalRate > 0 ? '⬆️' : (flight.verticalRate < 0 ? '⬇️' : '➡️');

        const popupContent = `
            <div style="color: black; font-family: 'Inter', sans-serif; min-width: 250px;">
                <div style="background: #C3102E; color: white; padding: 8px; margin: -10px -10px 10px -10px; border-radius: 4px 4px 0 0;">
                    <strong style="font-size: 1.2em;">${flight.callsign}</strong>
                </div>
                <table style="width: 100%; font-size: 0.9em;">
                    <tr><td><strong>ICAO24:</strong></td><td>${flight.icao24}</td></tr>
                    <tr><td><strong>Registro:</strong></td><td>${flight.registration}</td></tr>
                    <tr><td><strong>Tipo:</strong></td><td>${flight.type}</td></tr>
                    <tr><td><strong>Squawk:</strong></td><td>${flight.squawk}</td></tr>
                    <tr><td colspan="2"><hr style="margin: 5px 0; border-color: #ddd;"></td></tr>
                    <tr><td><strong>Altitud:</strong></td><td>${flight.altitude} ft ${vRate}</td></tr>
                    <tr><td><strong>Velocidad:</strong></td><td>${flight.velocity} kt</td></tr>
                    <tr><td><strong>Rumbo:</strong></td><td>${flight.heading}°</td></tr>
                    <tr><td><strong>Posición:</strong></td><td>${flight.latitude.toFixed(4)}, ${flight.longitude.toFixed(4)}</td></tr>
                    <tr><td><strong>Estado:</strong></td><td>${flight.onGround ? '🛬 En tierra' : '✈️ En vuelo'}</td></tr>
                    <tr><td colspan="2"><hr style="margin: 5px 0; border-color: #ddd;"></td></tr>
                    <tr><td><strong>Fuente:</strong></td><td style="font-size: 0.8em;">${flight.source}</td></tr>
                </table>
                <a href="${adsb_link}" target="_blank" style="display: block; margin-top: 10px; padding: 6px; background: #C3102E; color: white; text-align: center; text-decoration: none; border-radius: 4px; font-weight: bold;">
                    📡 Ver en ADS-B Exchange →
                </a>
            </div>
        `;

        marker.bindPopup(popupContent, { maxWidth: 300 });
        militaryMarkers[flight.icao24] = marker;
    });

    // Fit bounds if there are flights
    if (flights.length > 0) {
        const bounds = flights
            .filter(f => f.latitude && f.longitude)
            .map(f => [f.latitude, f.longitude]);

        if (bounds.length > 0) {
            militaryMap.fitBounds(bounds, { padding: [50, 50], maxZoom: 8 });
        }
    }
}

// Refresh military flights
async function refreshMilitaryFlights() {
    const flights = await fetchMilitaryFlights();
    renderMilitaryFlights(flights);
}

// Initialize on DOM load
document.addEventListener('DOMContentLoaded', () => {
    setTimeout(() => {
        initMilitaryMap();
        refreshMilitaryFlights();
    }, 500);

    const refreshBtn = document.getElementById('refresh-military-btn');
    if (refreshBtn) {
        refreshBtn.addEventListener('click', refreshMilitaryFlights);
    }
});
