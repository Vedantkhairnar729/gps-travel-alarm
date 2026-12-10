import { useEffect, useState } from 'react';
import { Circle, MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

function MapClickHandler({ onSelect }) {
  useMapEvents({
    click(event) {
      onSelect(
        Number(event.latlng.lat.toFixed(6)),
        Number(event.latlng.lng.toFixed(6))
      );
    },
  });
  return null;
}

function MapCenterUpdater({ latitude, longitude }) {
  const map = useMap();
  useEffect(() => {
    if (Number.isFinite(latitude) && Number.isFinite(longitude)) {
      map.setView([latitude, longitude], map.getZoom(), { animate: true });
    }
  }, [latitude, longitude, map]);
  return null;
}

export default function MapDestinationPicker({
  latitude,
  longitude,
  radiusMeters,
  onLocationChange,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');

  const safeLat = Number.isFinite(Number(latitude)) ? Number(latitude) : 12.9716;
  const safeLng = Number.isFinite(Number(longitude)) ? Number(longitude) : 77.5946;
  const safeRadius = Number.isFinite(Number(radiusMeters)) && Number(radiusMeters) >= 100
    ? Number(radiusMeters)
    : 500;

  const handleUseCurrentLocation = () => {
    setSearchError('');
    if (!navigator.geolocation) {
      setSearchError('Geolocation is not supported by your browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        onLocationChange(
          Number(pos.coords.latitude.toFixed(6)),
          Number(pos.coords.longitude.toFixed(6))
        );
      },
      () => {
        setSearchError('Could not retrieve current location. Please allow location access or click on the map.');
      }
    );
  };

  const handleSearch = async (e) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    if (!trimmed) return;
    setSearching(true);
    setSearchError('');
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(trimmed)}`
      );
      if (!response.ok) {
        throw new Error('Search request failed');
      }
      const results = await response.json();
      if (!results.length) {
        setSearchError('No matching place found. Try a broader query or click on the map.');
        return;
      }
      const hit = results[0];
      onLocationChange(
        Number(parseFloat(hit.lat).toFixed(6)),
        Number(parseFloat(hit.lon).toFixed(6)),
        hit.display_name?.split(',')[0]
      );
    } catch {
      setSearchError('Place search is unavailable right now. Click directly on the map to pick coordinates.');
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="map-picker-wrapper">
      <div className="map-toolbar">
        <form onSubmit={handleSearch} className="map-search-form">
          <input
            type="text"
            aria-label="Search destination on map"
            placeholder="Search station, stop, or landmark..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <button type="submit" className="btn btn-outline btn-sm" disabled={searching}>
            {searching ? 'Searching...' : 'Search'}
          </button>
        </form>
        <button
          type="button"
          className="btn btn-outline btn-sm"
          onClick={handleUseCurrentLocation}
        >
          Use My Location
        </button>
      </div>

      {searchError && <p className="map-hint-error">{searchError}</p>}

      <div className="map-frame" data-testid="leaflet-map-container">
        <MapContainer
          center={[safeLat, safeLng]}
          zoom={14}
          scrollWheelZoom
          style={{ height: '100%', width: '100%' }}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <MapClickHandler onSelect={(lat, lng) => onLocationChange(lat, lng)} />
          <MapCenterUpdater latitude={safeLat} longitude={safeLng} />
          <Marker position={[safeLat, safeLng]} />
          <Circle
            center={[safeLat, safeLng]}
            radius={safeRadius}
            pathOptions={{
              color: '#38bdf8',
              fillColor: '#38bdf8',
              fillOpacity: 0.18,
              weight: 2,
            }}
          />
        </MapContainer>
      </div>
      <p className="map-caption">
        Click anywhere on the map to drop the destination pin. The shaded circle shows your{' '}
        <strong>{safeRadius} m</strong> alert radius.
      </p>
    </div>
  );
}
