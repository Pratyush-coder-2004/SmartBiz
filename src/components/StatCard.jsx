
import React from "react";

export default function StatCard({
  title,
  value,
  subtitle,
  icon,
  color = "blue",
  loading = false
}) {
  return (
    <div className="stat-card">
      <div className="stat-top">
        <div>
          <p>{title}</p>
          <h2>{loading ? "Loading..." : value}</h2>
        </div>

        <div className={`stat-icon ${color}`}>
          {icon}
        </div>
      </div>

      <div className="stat-bottom">
        <span>{subtitle}</span>
      </div>
    </div>
  );
}
