export const CardSkeleton = () => (
  <div className="skeleton-card">
    <div className="skeleton skeleton-title" />
    <div className="skeleton skeleton-text" />
    <div className="skeleton skeleton-text short" />
  </div>
);

export const StatCardSkeleton = () => (
  <div className="skeleton-stat-card">
    <div className="skeleton skeleton-title" />
    <div className="skeleton skeleton-number" />
  </div>
);

export const FormSkeleton = () => (
  <div className="skeleton-form">
    <div className="skeleton skeleton-title" />
    <div className="skeleton skeleton-input" />
    <div className="skeleton skeleton-input" />
    <div className="skeleton skeleton-input" />
    <div className="skeleton skeleton-textarea" />
    <div className="skeleton skeleton-button" />
  </div>
);

export const ArrangementsGridSkeleton = ({ count = 4 }) => (
  <div className="arrangements-grid-skeleton">
    {Array.from({ length: count }).map((_, i) => (
      <CardSkeleton key={i} />
    ))}
  </div>
);
