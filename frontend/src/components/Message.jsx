import React from "react";

export default function Message({ type = "info", children }) {
  if (!children) return null;
  return (
    <p className={`message message--${type}`} role="alert">
      {children}
    </p>
  );
}
