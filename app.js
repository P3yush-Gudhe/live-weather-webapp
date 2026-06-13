// Premium Skyline Weather App Logic
// Uses Nominatim for geocoding and Open-Meteo for weather/AQI (no key)

const DOM = {
	cityName: document.getElementById('cityName'),
	weatherDesc: document.getElementById('weatherDesc'),
	heroTemp: document.getElementById('heroTemp'),
	feelsLike: document.getElementById('feelsLike'),
	tempHigh: document.getElementById('tempHigh'),
	tempLow: document.getElementById('tempLow'),
	weatherIcon: document.getElementById('weatherIcon'),
	sunrise: document.getElementById('sunrise'),
	sunset: document.getElementById('sunset'),
	humidity: document.getElementById('humidity'),
	humidityDesc: document.getElementById('humidityDesc'),
	windSpeed: document.getElementById('windSpeed'),
	windDir: document.getElementById('windDir'),
	pressure: document.getElementById('pressure'),
	pressureDesc: document.getElementById('pressureDesc'),
	forecastCards: document.getElementById('forecastCards'),
	hourlyCards: document.getElementById('hourlyCards'),
	uvIndex: document.getElementById('uvIndex'),
	uvLabel: document.getElementById('uvLabel'),
	moonIcon: document.getElementById('moonIcon'),
	moonLabel: document.getElementById('moonLabel'),
	aqiValue: document.getElementById('aqiValue'),
	aqiLabel: document.getElementById('aqiLabel'),
	aqiGaugeFill: document.getElementById('aqiGaugeFill'),
	aqiStatusText: document.getElementById('aqiStatusText'),
	aqiDescText: document.getElementById('aqiDescText'),
	savedLocations: document.getElementById('savedLocations'),
	cityInput: document.getElementById('cityInput'),
	searchBtn: document.getElementById('searchBtn'),
	locateBtn: document.getElementById('locateBtn'),
	saveLocationBtn: document.getElementById('saveLocationBtn'),
	btnCelsius: document.getElementById('btnCelsius'),
	btnFahrenheit: document.getElementById('btnFahrenheit'),
	loadingOverlay: document.getElementById('loadingOverlay'),
	errorOverlay: document.getElementById('errorOverlay'),
	errorMsg: document.getElementById('errorMsg'),
	retryBtn: document.getElementById('retryBtn'),
	liveClock: document.getElementById('liveClock'),
	liveDate: document.getElementById('liveDate'),
	lastUpdated: document.getElementById('lastUpdated'),
	sidebar: document.getElementById('sidebar'),
	sidebarToggle: document.getElementById('sidebarToggle'),
	weatherContent: document.getElementById('weatherContent'),
	// New UI Elements
	tabHourly: document.getElementById('tabHourly'),
	tabDaily: document.getElementById('tabDaily'),
	contentHourly: document.getElementById('contentHourly'),
	contentDaily: document.getElementById('contentDaily'),
	radarLayerSelect: document.getElementById('radarLayerSelect'),
	radarPlayBtn: document.getElementById('radarPlayBtn'),
	radarTimelineSlider: document.getElementById('radarTimelineSlider'),
	radarTimeLabel: document.getElementById('radarTimeLabel'),
	visibility: document.getElementById('visibility'),
	cloudCover: document.getElementById('cloudCover'),
	rain1h: document.getElementById('rain1h'),
};

let state = {
	unit: 'C',
	current: null, // {lat, lon, name, tempC}
	weatherData: null,
	aqiData: null,
	saved: [],
	mapVisible: true,
	mapLayer: 'heat', // 'heat' | 'satellite' | 'street'
};

function showLoading(show = true) {
	DOM.loadingOverlay.style.display = show ? 'flex' : 'none';
}

function showError(msg) {
	DOM.errorMsg.textContent = msg;
	DOM.errorOverlay.classList.remove('hidden');
	DOM.weatherContent.classList.add('hidden');
}

function hideError() {
	DOM.errorOverlay.classList.add('hidden');
	DOM.weatherContent.classList.remove('hidden');
}

function formatTemp(v) {
	if (v == null) return '—';
	return state.unit === 'C' ? `${Math.round(v)}°C` : `${Math.round(v * 9/5 + 32)}°F`;
}

function updateClock() {
	const now = new Date();
	DOM.liveClock.textContent = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }).toLowerCase();
	DOM.liveDate.textContent = now.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
}

async function geocode(query) {
	const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=1`;
	const res = await fetch(url, {headers:{'User-Agent':'SkylineWeather/1.0'}});
	if (!res.ok) throw new Error('Geocoding failed');
	const data = await res.json();
	if (!data || data.length === 0) throw new Error('Location not found');
	const first = data[0];
	return {lat: parseFloat(first.lat), lon: parseFloat(first.lon), name: first.display_name};
}

async function reverseGeocode(lat, lon) {
	const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&zoom=10`;
	const res = await fetch(url, {headers:{'User-Agent':'SkylineWeather/1.0'}});
	if (!res.ok) throw new Error('Reverse geocoding failed');
	const data = await res.json();
	if (!data || !data.display_name) throw new Error('Address not found');
	const addr = data.address || {};
	const name = addr.city || addr.town || addr.village || addr.municipality || addr.county || addr.state || data.display_name.split(',')[0];
	return name.trim();
}

async function fetchWeather(lat, lon) {
	const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true&hourly=temperature_2m,relativehumidity_2m,cloudcover,windspeed_10m,winddirection_10m,visibility,pressure_msl,rain,weather_code&daily=temperature_2m_max,temperature_2m_min,uv_index_max,sunrise,sunset,weather_code&timezone=auto`;
	const res = await fetch(url);
	if (!res.ok) throw new Error('Weather fetch failed');
	return res.json();
}

async function fetchAirQuality(lat, lon) {
	const url = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=us_aqi`;
	const res = await fetch(url);
	if (!res.ok) return null;
	return res.json();
}

function degToCompass(num) {
	const val = Math.floor((num / 22.5) + 0.5);
	const arr = ["N","NNE","NE","ENE","E","ESE","SE","SSE","S","SSW","SW","WSW","W","WNW","NW","NNW"];
	return arr[(val % 16)];
}

function getWeatherIconAndDesc(code) {
	switch (code) {
		case 0:
			return { icon: 'fa-sun', desc: 'Clear sky' };
		case 1:
			return { icon: 'fa-cloud-sun', desc: 'Mainly clear' };
		case 2:
			return { icon: 'fa-cloud-sun', desc: 'Partly cloudy' };
		case 3:
			return { icon: 'fa-cloud', desc: 'Overcast' };
		case 45:
		case 48:
			return { icon: 'fa-smog', desc: 'Foggy' };
		case 51:
		case 53:
		case 55:
			return { icon: 'fa-cloud-rain', desc: 'Drizzle' };
		case 56:
		case 57:
			return { icon: 'fa-snowflake', desc: 'Freezing drizzle' };
		case 61:
		case 63:
		case 65:
			return { icon: 'fa-cloud-showers-heavy', desc: 'Rain' };
		case 66:
		case 67:
			return { icon: 'fa-snowflake', desc: 'Freezing rain' };
		case 71:
		case 73:
		case 75:
			return { icon: 'fa-snowflake', desc: 'Snow fall' };
		case 77:
			return { icon: 'fa-snowflake', desc: 'Snow grains' };
		case 80:
		case 81:
		case 82:
			return { icon: 'fa-cloud-showers-heavy', desc: 'Rain showers' };
		case 85:
		case 86:
			return { icon: 'fa-snowflake', desc: 'Snow showers' };
		case 95:
			return { icon: 'fa-cloud-bolt', desc: 'Thunderstorm' };
		case 96:
		case 99:
			return { icon: 'fa-cloud-bolt', desc: 'Thunderstorm with hail' };
		default:
			return { icon: 'fa-cloud', desc: 'Cloudy' };
	}
}

function getAqiLabel(aqi) {
	if (aqi == null) return '—';
	if (aqi <= 50) return 'Good';
	if (aqi <= 100) return 'Moderate';
	if (aqi <= 150) return 'Sensitive Unhealthy';
	if (aqi <= 200) return 'Unhealthy';
	if (aqi <= 300) return 'Very Unhealthy';
	return 'Hazardous';
}

function getMoonPhase(date) {
	let year = date.getFullYear();
	let month = date.getMonth() + 1;
	const day = date.getDate();

	if (month < 3) {
		year--;
		month += 12;
	}
	month++;
	let c = 365.25 * year;
	let e = 30.6 * month;
	let jd = c + e + day - 694039.09;
	jd /= 29.5305882;
	let b = Math.floor(jd);
	jd -= b;

	const phase = jd;

	if (phase < 0.0625 || phase >= 0.9375) return { icon: '🌑', label: 'New Moon' };
	if (phase < 0.1875) return { icon: '🌒', label: 'Waxing Crescent' };
	if (phase < 0.3125) return { icon: '🌓', label: 'First Quarter' };
	if (phase < 0.4375) return { icon: '🌔', label: 'Waxing Gibbous' };
	if (phase < 0.5625) return { icon: '🌕', label: 'Full Moon' };
	if (phase < 0.6875) return { icon: '🌖', label: 'Waning Gibbous' };
	if (phase < 0.8125) return { icon: '🌗', label: 'Third Quarter' };
	return { icon: '🌘', label: 'Waning Crescent' };
}

function formatLocalTime(isoString) {
	if (!isoString) return '—';
	const parts = isoString.split('T');
	if (parts.length < 2) return '—';
	const timePart = parts[1];
	const [h, m] = timePart.split(':');
	let hour = parseInt(h, 10);
	const ampm = hour >= 12 ? 'PM' : 'AM';
	hour = hour % 12;
	hour = hour ? hour : 12;
	return `${hour}:${m}:${parts[2] || '00'} ${ampm}`.toLowerCase();
}

function formatLocalHour(isoString) {
	if (!isoString) return '—';
	const parts = isoString.split('T');
	if (parts.length < 2) return '—';
	const timePart = parts[1];
	const [h] = timePart.split(':');
	let hour = parseInt(h, 10);
	const ampm = hour >= 12 ? 'PM' : 'AM';
	hour = hour % 12;
	hour = hour ? hour : 12;
	return `${hour} ${ampm}`;
}

function validateCoords(lat, lon) {
	const latitude = parseFloat(lat);
	const longitude = parseFloat(lon);
	return Number.isFinite(latitude) && Number.isFinite(longitude);
}

// Draw custom SVG Sparkline waveform based on real hourly data trends
function drawSparkline(elementId, dataPoints) {
	const card = document.getElementById(elementId);
	if (!card) return;
	const pathLine = card.querySelector('.sparkline-line');
	const pathBg = card.querySelector('.sparkline-bg');
	if (!pathLine || !pathBg || !dataPoints || dataPoints.length === 0) return;

	const min = Math.min(...dataPoints);
	const max = Math.max(...dataPoints);
	const range = max - min || 1;

	const width = 100;
	const height = 30;
	const margin = 2;
	const points = dataPoints.map((val, idx) => {
		const x = (idx / (dataPoints.length - 1)) * width;
		const y = height - (margin + ((val - min) / range) * (height - 2 * margin));
		return { x, y };
	});

	let lineD = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
	for (let i = 1; i < points.length; i++) {
		lineD += ` L ${points[i].x.toFixed(1)} ${points[i].y.toFixed(1)}`;
	}
	pathLine.setAttribute('d', lineD);

	const bgD = `${lineD} L ${points[points.length - 1].x.toFixed(1)} ${height} L ${points[0].x.toFixed(1)} ${height} Z`;
	pathBg.setAttribute('d', bgD);
}

function renderWeather(place, data, aqiData) {
	try {
		const cw = data.current_weather || {};
		const daily = data.daily || {};
		const hourly = data.hourly || {};

		// Formatting location title
		const displayName = place.name || '';
		const shortName = displayName.split(',')[0];
		DOM.cityName.textContent = shortName || `${place.lat.toFixed(2)}, ${place.lon.toFixed(2)}`;
		
		const weatherCode = cw.weathercode ?? cw.weather_code ?? 0;
		const weatherDetails = getWeatherIconAndDesc(weatherCode);

		DOM.weatherIcon.className = `fa-solid ${weatherDetails.icon} weather-main-icon`;
		DOM.weatherDesc.textContent = `${weatherDetails.desc} · Cloud ${Math.round(hourly.cloudcover?.[0] ?? 0)}%`;

		DOM.heroTemp.textContent = formatTemp(cw.temperature ?? null);
		DOM.feelsLike.textContent = formatTemp(cw.temperature ?? null);
		DOM.tempHigh.textContent = formatTemp(daily.temperature_2m_max?.[0] ?? null);
		DOM.tempLow.textContent = formatTemp(daily.temperature_2m_min?.[0] ?? null);

		DOM.sunrise.textContent = formatLocalTime(daily.sunrise?.[0]);
		DOM.sunset.textContent = formatLocalTime(daily.sunset?.[0]);

		// Main Stat Cards
		const humidityVal = hourly.relativehumidity_2m?.[0] ?? 0;
		DOM.humidity.textContent = humidityVal + '%';
		let humDesc = 'Comfortable';
		if (humidityVal < 35) humDesc = 'Dry';
		else if (humidityVal > 70) humDesc = 'Humid';
		else if (humidityVal > 55) humDesc = 'Sticky';
		DOM.humidityDesc.textContent = humDesc;

		DOM.windSpeed.textContent = (cw.windspeed ?? '—') + ' m/s';
		DOM.windDir.textContent = cw.winddirection != null ? degToCompass(cw.winddirection) : '—';

		const pressureVal = hourly.pressure_msl?.[0] ?? 1013;
		DOM.pressure.textContent = Math.round(pressureVal) + ' hPa';
		let pressDesc = 'Stable';
		if (pressureVal < 1009) pressDesc = 'Low Pressure';
		else if (pressureVal > 1020) pressDesc = 'High Pressure';
		DOM.pressureDesc.textContent = pressDesc;

		// Render Sparklines (using first 12 hours)
		if (hourly.relativehumidity_2m) drawSparkline('cardHumidity', hourly.relativehumidity_2m.slice(0, 12));
		if (hourly.windspeed_10m) drawSparkline('cardWind', hourly.windspeed_10m.slice(0, 12));
		if (hourly.pressure_msl) drawSparkline('cardPressure', hourly.pressure_msl.slice(0, 12));

		// Detailed Stats Card
		const visibilityM = hourly.visibility?.[0];
		DOM.visibility.textContent = visibilityM != null ? `${(visibilityM / 1000).toFixed(1)} km` : '—';
		DOM.cloudCover.textContent = (hourly.cloudcover?.[0] ?? '—') + '%';
		const rainMm = hourly.rain?.[0];
		DOM.rain1h.textContent = rainMm != null ? `${rainMm.toFixed(1)} mm` : '—';

		// UV Index & Safety Label
		DOM.uvIndex.textContent = daily.uv_index_max?.[0] ?? '—';
		const uv = daily.uv_index_max?.[0] ?? 0;
		let uvText = 'Low';
		if (uv > 2) uvText = 'Moderate';
		if (uv > 5) uvText = 'High';
		if (uv > 7) uvText = 'Very High';
		if (uv > 10) uvText = 'Extreme';
		DOM.uvLabel.textContent = uvText;

		// Air Quality (AQI) Circular ring
		const aqiVal = aqiData?.current?.us_aqi ?? null;
		DOM.aqiValue.textContent = aqiVal ?? '—';
		DOM.aqiLabel.textContent = getAqiLabel(aqiVal);
		
		// Set AQI Gauge progress
		const circumference = 251.2;
		if (aqiVal != null) {
			const aqiProgress = Math.min(1, aqiVal / 300);
			const dashoffset = circumference - (circumference * aqiProgress);
			DOM.aqiGaugeFill.style.strokeDashoffset = dashoffset;
			
			let strokeColor = 'var(--accent-green)';
			let status = 'Good';
			let desc = 'Air quality is satisfactory and poses little or no risk.';
			if (aqiVal > 50) {
				strokeColor = 'var(--accent-warm)';
				status = 'Moderate';
				desc = 'Acceptable quality; moderate health concerns for sensitive groups.';
			}
			if (aqiVal > 100) {
				strokeColor = 'var(--accent-red)';
				status = 'Unhealthy';
				desc = 'Sensitive groups may experience health effects. Limit outdoor exertion.';
			}
			DOM.aqiGaugeFill.style.stroke = strokeColor;
			DOM.aqiStatusText.textContent = status;
			DOM.aqiDescText.textContent = desc;
		} else {
			DOM.aqiGaugeFill.style.strokeDashoffset = circumference;
			DOM.aqiStatusText.textContent = 'No Data';
			DOM.aqiDescText.textContent = 'Air quality metrics are unavailable.';
		}

		// Moon Phase
		const moon = getMoonPhase(new Date());
		DOM.moonIcon.textContent = moon.icon;
		DOM.moonLabel.textContent = moon.label;

		// Forecast cards (next 5 days)
		DOM.forecastCards.innerHTML = '';
		const days = daily.time || [];
		for (let i = 0; i < Math.min(days.length, 5); i++) {
			const d = days[i];
			const max = daily.temperature_2m_max?.[i];
			const min = daily.temperature_2m_min?.[i];
			const code = daily.weather_code?.[i] ?? 0;
			const details = getWeatherIconAndDesc(code);
			const el = document.createElement('div');
			el.className = 'forecast-card';
			el.innerHTML = `
				<div class="forecast-day">${new Date(d).toLocaleDateString(undefined, {weekday:'short'})}</div>
				<i class="fa-solid ${details.icon} forecast-icon" style="color:var(--accent-soft)"></i>
				<div class="forecast-temp-high">${formatTemp(max)}</div>
				<div class="forecast-temp-low">${formatTemp(min)}</div>
				<div class="forecast-desc">${details.desc}</div>
			`;
			DOM.forecastCards.appendChild(el);
		}

		// Hourly (next 12 entries)
		DOM.hourlyCards.innerHTML = '';
		const hours = hourly.time || [];
		for (let i = 0; i < Math.min(12, hours.length); i++) {
			const h = hours[i];
			const t = hourly.temperature_2m?.[i];
			const code = hourly.weather_code?.[i] ?? 0;
			const details = getWeatherIconAndDesc(code);
			const card = document.createElement('div');
			card.className = 'hourly-card';
			card.innerHTML = `
				<div class="hourly-time">${formatLocalHour(h)}</div>
				<i class="fa-solid ${details.icon} hourly-icon" style="color:var(--text-2); margin: 0.15rem 0; font-size: 1.1rem;"></i>
				<div class="hourly-temp">${formatTemp(t)}</div>
			`;
			DOM.hourlyCards.appendChild(card);
		}

		DOM.lastUpdated.textContent = `Updated ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }).toLowerCase()}`;
		hideError();
	} catch (e) {
		showError('Failed to render weather');
		console.error(e);
	}
}

async function loadForCoords(lat, lon, name = '') {
	const latitude = parseFloat(lat);
	const longitude = parseFloat(lon);
	if (!validateCoords(latitude, longitude)) {
		showError('Invalid coordinates provided');
		console.error('Refusing to load invalid coordinates:', lat, lon);
		return;
	}

	try {
		showLoading(true);
		const [weatherData, aqiData] = await Promise.all([
			fetchWeather(latitude, longitude),
			fetchAirQuality(latitude, longitude).catch(err => { console.error('AQI fetch failed:', err); return null; })
		]);
		const tempC = weatherData.current_weather?.temperature ?? 20;
		state.current = {lat: latitude, lon: longitude, name, tempC};
		state.weatherData = weatherData;
		state.aqiData = aqiData;

		renderWeather({name, lat: latitude, lon: longitude}, weatherData, aqiData);
		
		// Update inline map only when coordinates are valid
		MapModule.update(latitude, longitude, name, tempC);
		MapModule.invalidate();
		
		renderSaved();
	} catch (e) {
		showError(e.message || 'Failed to load weather');
		console.error(e);
	} finally {
		showLoading(false);
	}
}

function renderSaved() {
	DOM.savedLocations.innerHTML = '';
	state.saved.forEach((s, idx) => {
		const lonVal = s.lon !== undefined ? s.lon : s.lng;
		if (!validateCoords(s.lat, lonVal)) return;
		const li = document.createElement('li');
		const currentLon = state.current?.lon !== undefined ? state.current.lon : state.current?.lng;
		const isActive = state.current && (Math.abs(s.lat - state.current.lat) < 0.01 && Math.abs(lonVal - currentLon) < 0.01);
		li.className = `saved-location-item${isActive ? ' active' : ''}`;
		li.innerHTML = `<span>${s.name}</span><div><button class="del-loc" data-idx="${idx}">✕</button></div>`;
		li.addEventListener('click', (ev) => {
			if ((ev.target).classList.contains('del-loc')) return;
			loadForCoords(s.lat, lonVal, s.name);
		});
		li.querySelector('.del-loc').addEventListener('click', (ev) => {
			ev.stopPropagation();
			state.saved.splice(idx,1);
			localStorage.setItem('skyline.saved', JSON.stringify(state.saved));
			renderSaved();
		});
		DOM.savedLocations.appendChild(li);
	});
}

function initSaved() {
	try {
		const raw = localStorage.getItem('skyline.saved');
		state.saved = raw ? JSON.parse(raw) : [];
		const validSaved = state.saved.filter((s) => {
			const lonVal = s.lon !== undefined ? s.lon : s.lng;
			return validateCoords(s.lat, lonVal);
		});
		if (validSaved.length !== state.saved.length) {
			state.saved = validSaved;
			localStorage.setItem('skyline.saved', JSON.stringify(state.saved));
		}
	} catch(e) { state.saved = []; }
	renderSaved();
}

function toggleUnits(unit) {
	if (state.unit === unit) return;
	state.unit = unit;
	DOM.btnCelsius.classList.toggle('active', unit==='C');
	DOM.btnFahrenheit.classList.toggle('active', unit==='F');
	// re-render current view instantly using cached data
	if (state.current && state.weatherData) {
		renderWeather(state.current, state.weatherData, state.aqiData);
		MapModule.update(state.current.lat, state.current.lon, state.current.name, state.current.tempC);
	}
}

// ============ MAP MODULE ============
const MapModule = (() => {
	let map = null;
	let heatLayer = null;
	let marker = null;
	let tileLayer = null;
	let initialized = false;

	const TILE_URLS = {
		street:    'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
		satellite: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
		heat:      'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
	};

	function tempToIntensity(tempC) {
		return Math.max(0, Math.min(1, (tempC + 20) / 65));
	}

	function tempColor(tempC) {
		if (tempC <= 0)  return '#22D3EE'; // Cyan
		if (tempC <= 15) return '#10B981'; // Emerald
		if (tempC <= 25) return '#F59E0B'; // Amber
		if (tempC <= 35) return '#ff8a65';
		return '#EF4444'; // Red
	}

	function buildHeatPoints(lat, lon, centerTempC) {
		const points = [];
		const spread = 2.5;
		const count = 120;
		const latitude = parseFloat(lat);
		const longitude = parseFloat(lon);
		const tempVal = parseFloat(centerTempC) || 20;

		if (isNaN(latitude) || isNaN(longitude)) return [];

		for (let i = 0; i < count; i++) {
			const angle = Math.random() * 2 * Math.PI;
			const dist = Math.pow(Math.random(), 0.6) * spread;
			const pLat = latitude + dist * Math.cos(angle);
			const pLon = longitude + dist * Math.sin(angle);
			const distFactor = dist / spread;
			const tempVariation = (Math.random() - 0.5) * 10;
			const pointTemp = tempVal * (1 - distFactor * 0.3) + tempVariation;
			const intensity = tempToIntensity(pointTemp);
			points.push([pLat, pLon, intensity]);
		}
		points.push([latitude, longitude, tempToIntensity(tempVal)]);
		return points;
	}

	function getMarkerIcon(tempC) {
		const color = tempColor(tempC);
		const svgIcon = `
			<div class="map-pulse-ring" style="border-color: ${color}; position: absolute; left: 18px; top: 46px; z-index: 1;"></div>
			<svg xmlns="http://www.w3.org/2000/svg" width="36" height="48" viewBox="0 0 36 48" style="position: relative; z-index: 2;">
				<defs>
					<filter id="shadow" x="-30%" y="-10%" width="160%" height="160%">
						<feDropShadow dx="0" dy="2" stdDeviation="2" flood-color="rgba(0,0,0,0.5)"/>
					</filter>
				</defs>
				<path d="M18 2 C9.163 2 2 9.163 2 18 C2 30 18 46 18 46 C18 46 34 30 34 18 C34 9.163 26.837 2 18 2 Z"
					fill="${color}" filter="url(#shadow)" opacity="0.92"/>
				<circle cx="18" cy="18" r="8" fill="rgba(0,0,0,0.35)"/>
				<circle cx="18" cy="18" r="5" fill="white" opacity="0.9"/>
			</svg>`;
		return L.divIcon({
			html: svgIcon,
			iconSize: [36, 48],
			iconAnchor: [18, 46],
			popupAnchor: [0, -44],
			className: '',
		});
	}

	function init() {
		if (initialized) return;
		initialized = true;

		map = L.map('mapContainer', {
			zoomControl: true,
			attributionControl: false,
		}).setView([20, 0], 2);

		L.control.attribution({ prefix: false }).addTo(map);

		tileLayer = L.tileLayer(TILE_URLS.heat, {
			maxZoom: 18,
		}).addTo(map);

		// Map click coordinate geocoding
		map.on('click', async (e) => {
			if (!e || !e.latlng) return;
			const { lat, lng } = e.latlng;
			try {
				showLoading(true);
				const name = await reverseGeocode(lat, lng);
				await loadForCoords(lat, lng, name);
			} catch (err) {
				await loadForCoords(lat, lng, `${lat.toFixed(2)}, ${lng.toFixed(2)}`);
			} finally {
				showLoading(false);
			}
		});
	}

	function setLayer(layerName) {
		if (!map) return;
		state.mapLayer = layerName;

		const url = TILE_URLS[layerName] || TILE_URLS.heat;
		if (tileLayer) map.removeLayer(tileLayer);
		tileLayer = L.tileLayer(url, { maxZoom: 18 }).addTo(map);

		if (heatLayer) {
			if (layerName === 'heat') {
				if (!map.hasLayer(heatLayer)) map.addLayer(heatLayer);
			} else {
				if (map.hasLayer(heatLayer)) map.removeLayer(heatLayer);
			}
		}

		// Update dropdown value
		if (DOM.radarLayerSelect && DOM.radarLayerSelect.value !== layerName) {
			DOM.radarLayerSelect.value = layerName;
		}
	}

	function update(lat, lon, name, tempC) {
		if (!initialized) init();

		const latitude = parseFloat(lat);
		const longitude = parseFloat(lon);

		if (isNaN(latitude) || isNaN(longitude)) {
			console.error('Invalid coordinates passed to map updater:', lat, lon);
			return;
		}

		map.flyTo([latitude, longitude], 9, { duration: 1.2, easeLinearity: 0.4 });

		if (marker) map.removeLayer(marker);
		marker = L.marker([latitude, longitude], { icon: getMarkerIcon(tempC) })
			.addTo(map)
			.bindPopup(`
				<div style="text-align:center">
					<strong style="font-size:0.9rem">${(name || '').split(',')[0]}</strong><br>
					<span style="font-size:1.1rem;font-weight:700;color:${tempColor(tempC)}">${Math.round(tempC)}°C</span>
				</div>
			`, { maxWidth: 160 })
			.openPopup();

		if (heatLayer) map.removeLayer(heatLayer);

		const points = buildHeatPoints(latitude, longitude, tempC);
		heatLayer = L.heatLayer(points, {
			radius: 38,
			blur: 22,
			maxZoom: 12,
			gradient: {
				0.0: '#22D3EE',  // ice blue (very cold)
				0.25: '#10B981', // green (cool)
				0.5:  '#F59E0B', // yellow (mild)
				0.75: '#ff8a65', // orange (warm)
				1.0:  '#EF4444', // red (hot)
			},
			max: 1.0,
		});

		if (state.mapLayer === 'heat') map.addLayer(heatLayer);
		setTimeout(() => map && map.invalidateSize(), 150);
	}

	function invalidate() {
		if (map) setTimeout(() => map.invalidateSize(), 200);
	}

	return { init, update, setLayer, invalidate };
})();

// Timeline playback simulation
let playInterval = null;
let isPlaying = false;

function togglePlayRadar() {
	const playBtn = DOM.radarPlayBtn;
	if (!playBtn) return;
	
	if (isPlaying) {
		clearInterval(playInterval);
		playBtn.innerHTML = '<i class="fa-solid fa-play"></i>';
		isPlaying = false;
	} else {
		playBtn.innerHTML = '<i class="fa-solid fa-pause"></i>';
		isPlaying = true;
		playInterval = setInterval(() => {
			let val = parseInt(DOM.radarTimelineSlider.value, 10);
			val = (val + 5) % 100;
			DOM.radarTimelineSlider.value = val;
			updateRadarTimeLabel(val);
		}, 350);
	}
}

function updateRadarTimeLabel(sliderValue) {
	const now = new Date();
	const minutesAgo = Math.round((100 - sliderValue) * 1.2); // 120 minutes max ago
	const frameTime = new Date(now.getTime() - minutesAgo * 60 * 1000);
	DOM.radarTimeLabel.textContent = frameTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }).toLowerCase();
}

function wireMap() {
	// Initialize map radar
	MapModule.init();

	if (DOM.radarLayerSelect) {
		DOM.radarLayerSelect.addEventListener('change', (e) => {
			MapModule.setLayer(e.target.value);
		});
	}

	if (DOM.radarPlayBtn) {
		DOM.radarPlayBtn.addEventListener('click', togglePlayRadar);
	}

	if (DOM.radarTimelineSlider) {
		DOM.radarTimelineSlider.addEventListener('input', (e) => {
			updateRadarTimeLabel(e.target.value);
		});
	}
}

function wireUI() {
	DOM.searchBtn.addEventListener('click', async () => {
		const q = DOM.cityInput.value.trim();
		if (!q) return;
		try {
			showLoading(true);
			const p = await geocode(q);
			await loadForCoords(p.lat, p.lon, q);
		} catch (e) {
			showError(e.message || 'Search failed');
		} finally { showLoading(false); }
	});

	DOM.cityInput.addEventListener('keydown', (e) => {
		if (e.key === 'Enter') DOM.searchBtn.click();
	});

	DOM.locateBtn.addEventListener('click', () => {
		if (!navigator.geolocation) { showError('Geolocation not supported'); return; }
		showLoading(true);
		navigator.geolocation.getCurrentPosition(async (pos) => {
			const {latitude, longitude} = pos.coords;
			await loadForCoords(latitude, longitude, 'My Location');
			showLoading(false);
		}, (err) => {
			showError('Permission denied or unavailable');
			showLoading(false);
		});
	});

	DOM.saveLocationBtn.addEventListener('click', () => {
		if (!state.current) return;
		const name = (state.current.name || '').split(',')[0] || `${state.current.lat.toFixed(2)}, ${state.current.lon.toFixed(2)}`;
		const exists = state.saved.some(s => s.name === name || (Math.abs(s.lat - state.current.lat) < 0.01 && Math.abs((s.lon !== undefined ? s.lon : s.lng) - state.current.lon) < 0.01));
		if (exists) return;

		const entry = {name, lat: state.current.lat, lon: state.current.lon};
		state.saved.unshift(entry);
		localStorage.setItem('skyline.saved', JSON.stringify(state.saved));
		renderSaved();
	});

	DOM.btnCelsius.addEventListener('click', () => toggleUnits('C'));
	DOM.btnFahrenheit.addEventListener('click', () => toggleUnits('F'));

	DOM.retryBtn.addEventListener('click', () => {
		hideError();
		if (state.current) loadForCoords(state.current.lat, state.current.lon, state.current.name);
	});

	DOM.sidebarToggle.addEventListener('click', () => {
		DOM.sidebar.classList.toggle('collapsed');
	});

	// Mobile hamburger toggling
	const mobileMenuBtn = document.getElementById('mobileMenuBtn');
	if (mobileMenuBtn) {
		mobileMenuBtn.addEventListener('click', () => {
			DOM.sidebar.classList.add('mobile-open');
		});
	}

	// Make click on workspace close sidebar on mobile
	DOM.weatherContent.addEventListener('click', () => {
		if (DOM.sidebar.classList.contains('mobile-open')) {
			DOM.sidebar.classList.remove('mobile-open');
		}
	});

	// Sidebar close when sidebarToggle clicked on mobile
	DOM.sidebarToggle.addEventListener('click', () => {
		if (window.innerWidth <= 600) {
			DOM.sidebar.classList.remove('mobile-open');
		}
	});

	// Forecast Tab controls
	if (DOM.tabHourly && DOM.tabDaily) {
		DOM.tabHourly.addEventListener('click', () => {
			DOM.tabHourly.classList.add('active');
			DOM.tabDaily.classList.remove('active');
			DOM.contentHourly.classList.add('active');
			DOM.contentDaily.classList.remove('active');
		});
		DOM.tabDaily.addEventListener('click', () => {
			DOM.tabDaily.classList.add('active');
			DOM.tabHourly.classList.remove('active');
			DOM.contentDaily.classList.add('active');
			DOM.contentHourly.classList.remove('active');
		});
	}

	// Refresh Btn logic
	const refreshBtn = document.getElementById('refreshBtn');
	if (refreshBtn) {
		refreshBtn.addEventListener('click', () => {
			if (state.current) {
				refreshBtn.classList.add('spinning');
				loadForCoords(state.current.lat, state.current.lon, state.current.name).finally(() => {
					setTimeout(() => refreshBtn.classList.remove('spinning'), 600);
				});
			}
		});
	}
}

function init() {
	updateClock();
	setInterval(updateClock, 1000);
	initSaved();
	wireUI();
	wireMap();
	updateRadarTimeLabel(70);
	
	const last = state.saved[0];
	if (last) {
		const lonVal = last.lon !== undefined ? last.lon : last.lng;
		loadForCoords(last.lat, lonVal, last.name);
	}
	else loadForCoords(40.7128, -74.0060, 'New York');
}

document.addEventListener('DOMContentLoaded', init);