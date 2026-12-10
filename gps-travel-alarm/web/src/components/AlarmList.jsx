export default function AlarmList({
  alarms,
  activeJourneys,
  loading,
  busyAlarmId,
  onStartJourney,
  onEditAlarm,
  onToggleStatus,
  onDeleteAlarm,
}) {
  const activeAlarmIds = new Set(activeJourneys.map((j) => j.alarmId));

  return (
    <section className="card">
      <div className="section-header">
        <div>
          <h2 style={{ margin: 0 }}>Saved Travel Alarms</h2>
          <p className="subtitle" style={{ margin: '0.25rem 0 0' }}>
            Start a journey from any active alarm or manage your saved destinations.
          </p>
        </div>
        <span className="badge">{alarms.length} Total</span>
      </div>

      {loading ? (
        <p className="muted-copy">Loading travel alarms...</p>
      ) : alarms.length === 0 ? (
        <div className="empty-state">
          No travel alarms yet. Use the map above to create your first destination alarm.
        </div>
      ) : (
        <div className="item-list">
          {alarms.map((alarm) => {
            const hasActiveJourney = activeAlarmIds.has(alarm.id);
            const isBusy = busyAlarmId === alarm.id;
            const isActive = alarm.status === 'ACTIVE';

            return (
              <article key={alarm.id} className="item-row">
                <div className="item-main">
                  <div className="item-title-row">
                    <strong>{alarm.destinationName}</strong>
                    <span className={`status-pill status-${alarm.status.toLowerCase()}`}>
                      {alarm.status}
                    </span>
                    {hasActiveJourney && (
                      <span className="status-pill status-approaching">ONGOING JOURNEY</span>
                    )}
                  </div>
                  <div className="item-meta">
                    <span>
                      Coords: {Number(alarm.destinationLatitude).toFixed(4)},{' '}
                      {Number(alarm.destinationLongitude).toFixed(4)}
                    </span>
                    <span>Radius: {alarm.alertRadiusMeters} m</span>
                  </div>
                </div>

                <div className="item-actions">
                  <button
                    type="button"
                    className="btn btn-primary-sm"
                    disabled={!isActive || hasActiveJourney || isBusy}
                    onClick={() => onStartJourney(alarm.id)}
                  >
                    {hasActiveJourney ? 'In Progress' : 'Start Journey'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    disabled={isBusy}
                    onClick={() => onEditAlarm(alarm)}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    disabled={isBusy}
                    onClick={() => onToggleStatus(alarm)}
                  >
                    {isActive ? 'Disable' : 'Enable'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger-sm"
                    disabled={isBusy}
                    onClick={() => onDeleteAlarm(alarm.id)}
                  >
                    Delete
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
