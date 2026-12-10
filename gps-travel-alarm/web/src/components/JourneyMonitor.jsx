function formatTimestamp(isoString) {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString();
}

export default function JourneyMonitor({
  activeJourneys,
  historyPage,
  notifications,
  loading,
  busyJourneyId,
  onPauseJourney,
  onResumeJourney,
  onStopJourney,
  onDismissNotifications,
  onHistoryPageChange,
}) {
  const historyItems = historyPage?.content || [];
  const currentPage = historyPage?.number ?? 0;
  const totalPages = historyPage?.totalPages ?? 0;

  return (
    <div className="journey-stack">
      <section className="card">
        <div className="section-header">
          <div>
            <h2 style={{ margin: 0 }}>Ongoing Journeys</h2>
            <p className="subtitle" style={{ margin: '0.25rem 0 0' }}>
              Monitor live journey states (`ACTIVE`, `APPROACHING`, `PAUSED`, `TRIGGERED`) and control tracking.
            </p>
          </div>
          <span className="badge">{activeJourneys.length} Active</span>
        </div>

        {loading ? (
          <p className="muted-copy">Loading active journeys...</p>
        ) : activeJourneys.length === 0 ? (
          <div className="empty-state">
            No ongoing journeys right now. Start a journey from your Saved Travel Alarms.
          </div>
        ) : (
          <div className="item-list">
            {activeJourneys.map((journey) => {
              const status = journey.journeyStatus;
              const isBusy = busyJourneyId === journey.id;
              const canPause = status === 'ACTIVE' || status === 'APPROACHING';
              const canResume = status === 'PAUSED';
              const isTriggered = status === 'TRIGGERED';

              return (
                <article key={journey.id} className="item-row">
                  <div className="item-main">
                    <div className="item-title-row">
                      <strong>{journey.destinationName}</strong>
                      <span className={`status-pill status-${status.toLowerCase()}`}>
                        {status}
                      </span>
                    </div>
                    <div className="item-meta">
                      <span>Radius: {journey.alertRadiusMeters} m</span>
                      <span>Started: {formatTimestamp(journey.startedAt)}</span>
                      {journey.triggeredAt && (
                        <span>Triggered: {formatTimestamp(journey.triggeredAt)}</span>
                      )}
                    </div>
                  </div>

                  <div className="item-actions">
                    {canPause && (
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        disabled={isBusy}
                        onClick={() => onPauseJourney(journey.id)}
                      >
                        Pause
                      </button>
                    )}
                    {canResume && (
                      <button
                        type="button"
                        className="btn btn-primary-sm"
                        disabled={isBusy}
                        onClick={() => onResumeJourney(journey.id)}
                      >
                        Resume
                      </button>
                    )}
                    <button
                      type="button"
                      className={isTriggered ? 'btn btn-primary-sm' : 'btn btn-danger-sm'}
                      disabled={isBusy}
                      onClick={() => onStopJourney(journey.id, isTriggered)}
                    >
                      {isTriggered ? 'Dismiss & Complete' : 'Cancel Journey'}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="card">
        <div className="section-header">
          <div>
            <h2 style={{ margin: 0 }}>Proximity Notifications</h2>
            <p className="subtitle" style={{ margin: '0.25rem 0 0' }}>
              Triggered arrival alerts and dismissal history.
            </p>
          </div>
          <span className="badge">{notifications.length} Events</span>
        </div>

        {notifications.length === 0 ? (
          <div className="empty-state">No proximity alarm notifications recorded yet.</div>
        ) : (
          <div className="item-list">
            {notifications.map((item) => (
              <article key={item.id} className="item-row">
                <div className="item-main">
                  <div className="item-title-row">
                    <strong>{item.message}</strong>
                    <span className={`status-pill status-${item.status.toLowerCase()}`}>
                      {item.status}
                    </span>
                  </div>
                  <div className="item-meta">
                    <span>Type: {item.type}</span>
                    <span>Triggered: {formatTimestamp(item.triggeredAt)}</span>
                    {item.dismissedAt && (
                      <span>Dismissed: {formatTimestamp(item.dismissedAt)}</span>
                    )}
                  </div>
                </div>
                {item.status !== 'DISMISSED' && (
                  <div className="item-actions">
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      disabled={busyJourneyId === item.journeyId}
                      onClick={() => onDismissNotifications(item.journeyId)}
                    >
                      Dismiss Alert
                    </button>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="card">
        <div className="section-header">
          <div>
            <h2 style={{ margin: 0 }}>Journey History</h2>
            <p className="subtitle" style={{ margin: '0.25rem 0 0' }}>
              Completed, cancelled, and failed journeys.
            </p>
          </div>
          <span className="badge">{historyPage?.totalElements ?? 0} Past</span>
        </div>

        {historyItems.length === 0 ? (
          <div className="empty-state">No completed or cancelled journeys yet.</div>
        ) : (
          <>
            <div className="item-list">
              {historyItems.map((journey) => (
                <article key={journey.id} className="item-row">
                  <div className="item-main">
                    <div className="item-title-row">
                      <strong>{journey.destinationName}</strong>
                      <span className={`status-pill status-${journey.journeyStatus.toLowerCase()}`}>
                        {journey.journeyStatus}
                      </span>
                    </div>
                    <div className="item-meta">
                      <span>Radius: {journey.alertRadiusMeters} m</span>
                      <span>Started: {formatTimestamp(journey.startedAt)}</span>
                      <span>Ended: {formatTimestamp(journey.endedAt)}</span>
                    </div>
                  </div>
                </article>
              ))}
            </div>

            {totalPages > 1 && (
              <div className="pagination-row">
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  disabled={currentPage <= 0}
                  onClick={() => onHistoryPageChange(currentPage - 1)}
                >
                  Previous
                </button>
                <span className="muted-copy">
                  Page {currentPage + 1} of {totalPages}
                </span>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  disabled={currentPage + 1 >= totalPages}
                  onClick={() => onHistoryPageChange(currentPage + 1)}
                >
                  Next
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
