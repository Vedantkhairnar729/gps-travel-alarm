import { useEffect, useState } from 'react';
import MapDestinationPicker from './MapDestinationPicker';

const RADIUS_PRESETS = [250, 500, 1000, 2000, 5000];

const DEFAULT_FORM = {
  destinationName: '',
  destinationLatitude: 12.9716,
  destinationLongitude: 77.5946,
  alertRadiusMeters: 500,
  status: 'ACTIVE',
};

export default function AlarmForm({ initialAlarm, onSubmit, onCancelEdit }) {
  const [form, setForm] = useState(DEFAULT_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const isEditing = Boolean(initialAlarm?.id);

  useEffect(() => {
    if (initialAlarm) {
      setForm({
        destinationName: initialAlarm.destinationName || '',
        destinationLatitude: initialAlarm.destinationLatitude ?? 12.9716,
        destinationLongitude: initialAlarm.destinationLongitude ?? 77.5946,
        alertRadiusMeters: initialAlarm.alertRadiusMeters ?? 500,
        status: initialAlarm.status || 'ACTIVE',
      });
    } else {
      setForm(DEFAULT_FORM);
    }
    setError('');
  }, [initialAlarm]);

  const handleMapSelect = (lat, lng, suggestedName) => {
    setForm((prev) => ({
      ...prev,
      destinationLatitude: lat,
      destinationLongitude: lng,
      destinationName: prev.destinationName.trim() ? prev.destinationName : suggestedName || '',
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const trimmedName = form.destinationName.trim();
    const lat = Number(form.destinationLatitude);
    const lng = Number(form.destinationLongitude);
    const radius = Number(form.alertRadiusMeters);

    if (trimmedName.length < 2) {
      setError('Destination name must be at least 2 characters.');
      return;
    }
    if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
      setError('Latitude must be between -90 and 90.');
      return;
    }
    if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
      setError('Longitude must be between -180 and 180.');
      return;
    }
    if (!Number.isInteger(radius) || radius < 100 || radius > 50000) {
      setError('Alert radius must be an integer between 100 and 50000 meters.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        destinationName: trimmedName,
        destinationLatitude: lat,
        destinationLongitude: lng,
        alertRadiusMeters: radius,
      };
      if (isEditing) {
        payload.status = form.status;
      }
      await onSubmit(payload, initialAlarm?.id);
      if (!isEditing) {
        setForm(DEFAULT_FORM);
      }
    } catch (err) {
      const data = err.response?.data;
      if (data?.fieldErrors) {
        setError(Object.values(data.fieldErrors).join(' '));
      } else {
        setError(data?.message || 'Failed to save travel alarm.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="card">
      <div className="section-header">
        <div>
          <span className="badge">{isEditing ? 'Edit Alarm' : 'New Travel Alarm'}</span>
          <h2 style={{ margin: '0.4rem 0 0.25rem' }}>
            {isEditing ? `Update "${initialAlarm.destinationName}"` : 'Pick Destination & Radius'}
          </h2>
          <p className="subtitle" style={{ marginBottom: 0 }}>
            Select a stop on the OpenStreetMap view or enter coordinates manually.
          </p>
        </div>
        {isEditing && (
          <button type="button" className="btn btn-outline btn-sm" onClick={onCancelEdit}>
            Cancel Edit
          </button>
        )}
      </div>

      {error && <div className="alert-error" style={{ marginTop: '1rem' }}>{error}</div>}

      <div className="alarm-editor-grid">
        <MapDestinationPicker
          latitude={form.destinationLatitude}
          longitude={form.destinationLongitude}
          radiusMeters={form.alertRadiusMeters}
          onLocationChange={handleMapSelect}
        />

        <form onSubmit={handleSubmit} className="alarm-form-fields">
          <div className="form-group">
            <label htmlFor="alarm-destination-name">Destination Name</label>
            <input
              id="alarm-destination-name"
              type="text"
              required
              minLength={2}
              maxLength={200}
              placeholder="e.g., Majestic Bus Station"
              value={form.destinationName}
              onChange={(e) => setForm((prev) => ({ ...prev, destinationName: e.target.value }))}
            />
          </div>

          <div className="form-row-2">
            <div className="form-group">
              <label htmlFor="alarm-latitude">Latitude</label>
              <input
                id="alarm-latitude"
                type="number"
                step="0.000001"
                min={-90}
                max={90}
                required
                value={form.destinationLatitude}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, destinationLatitude: e.target.value }))
                }
              />
            </div>

            <div className="form-group">
              <label htmlFor="alarm-longitude">Longitude</label>
              <input
                id="alarm-longitude"
                type="number"
                step="0.000001"
                min={-180}
                max={180}
                required
                value={form.destinationLongitude}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, destinationLongitude: e.target.value }))
                }
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="alarm-radius">
              Alert Radius: <strong>{form.alertRadiusMeters} m</strong>
            </label>
            <input
              id="alarm-radius"
              type="number"
              min={100}
              max={50000}
              step={50}
              required
              value={form.alertRadiusMeters}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, alertRadiusMeters: Number(e.target.value) }))
              }
            />
            <input
              aria-label="Alert radius slider"
              type="range"
              min={100}
              max={10000}
              step={50}
              value={Math.min(10000, Math.max(100, Number(form.alertRadiusMeters) || 500))}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, alertRadiusMeters: Number(e.target.value) }))
              }
              style={{ marginTop: '0.5rem', padding: 0 }}
            />
            <div className="chip-row">
              {RADIUS_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  className={`chip ${Number(form.alertRadiusMeters) === preset ? 'chip-active' : ''}`}
                  onClick={() => setForm((prev) => ({ ...prev, alertRadiusMeters: preset }))}
                >
                  {preset >= 1000 ? `${preset / 1000} km` : `${preset} m`}
                </button>
              ))}
            </div>
          </div>

          {isEditing && (
            <div className="form-group">
              <label htmlFor="alarm-status">Alarm Status</label>
              <select
                id="alarm-status"
                value={form.status}
                onChange={(e) => setForm((prev) => ({ ...prev, status: e.target.value }))}
              >
                <option value="ACTIVE">ACTIVE</option>
                <option value="INACTIVE">INACTIVE</option>
              </select>
            </div>
          )}

          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting
              ? isEditing
                ? 'Updating Alarm...'
                : 'Creating Alarm...'
              : isEditing
                ? 'Save Alarm Changes'
                : 'Create Travel Alarm'}
          </button>
        </form>
      </div>
    </section>
  );
}
